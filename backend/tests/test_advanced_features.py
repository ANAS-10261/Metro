"""Tests for stay-length filtering, arrival-time rule evaluation, NL parse fallback,
tag/notice display windows, smart alternates, partner mode, scout badges, and relief counter."""

from __future__ import annotations

import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi.testclient import TestClient
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import database  # noqa: E402
from driver_logic import (  # noqa: E402
    IST,
    active_notices_for_spot,
    allows_stay_length,
    compute_scout_badge,
    format_tag_attribution,
)
import main  # noqa: E402
import nl_search  # noqa: E402
import seed  # noqa: E402

ADMIN_HEADERS = {"X-Admin-Token": main.DEFAULT_ADMIN_TOKEN}


def _ist_iso(year: int, month: int, day: int, hour: int, minute: int = 0) -> str:
    return (
        datetime(year, month, day, hour, minute, tzinfo=IST)
        .astimezone(timezone.utc)
        .isoformat()
        .replace("+00:00", "Z")
    )


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    temp_db = tmp_path / "test_advanced.db"
    temp_uploads = tmp_path / "uploads"
    temp_uploads.mkdir()
    monkeypatch.setattr(database, "DB_PATH", temp_db)
    monkeypatch.setattr(main, "UPLOADS_DIR", temp_uploads)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    seed.seed_database(force=True)
    return TestClient(main.app)


# ---------------------------------------------------------------------------
# 1. Stay-length filtering
# ---------------------------------------------------------------------------
def test_allows_stay_length_helper():
    assert allows_stay_length(None, 240) is True
    assert allows_stay_length(120, None) is True
    assert allows_stay_length(120, 60) is True
    assert allows_stay_length(120, 120) is True
    assert allows_stay_length(60, 120) is False
    assert allows_stay_length(120, 240) is False


def test_stay_length_filtering_on_spots_and_recommendations(client: TestClient):
    all_spots = client.get("/api/spots").json()["spots"]
    stay_240 = client.get("/api/spots?stay_minutes=240").json()["spots"]

    assert len(stay_240) < len(all_spots)
    for spot in stay_240:
        assert spot["max_stay_minutes"] is None or spot["max_stay_minutes"] >= 240

    # Spot 3 & Spot 6 have max_stay_minutes=60 -> excluded when staying 2 hours (120 min)
    stay_120_ids = {s["id"] for s in client.get("/api/spots?stay_minutes=120").json()["spots"]}
    assert 3 not in stay_120_ids
    assert 6 not in stay_120_ids
    assert 1 in stay_120_ids

    recs = client.get(
        "/api/recommendations?vehicle=4W&stay_minutes=240"
    ).json()["recommendations"]
    for spot in recs:
        assert spot["max_stay_minutes"] is None or spot["max_stay_minutes"] >= 240


# ---------------------------------------------------------------------------
# 2. Arrival-time rule evaluation
# ---------------------------------------------------------------------------
def test_arrival_time_evaluates_rules_for_planned_time(client: TestClient):
    # Spot 2 has Mon-Sat 08:00-10:00 IST no_parking rule
    wed_0830 = _ist_iso(2026, 12, 16, 8, 30)
    wed_0740 = _ist_iso(2026, 12, 16, 7, 40)
    sun_0900 = _ist_iso(2026, 12, 20, 9, 0)

    s2_restricted = client.get(f"/api/spots/2?at={wed_0830}").json()["spot"]
    assert s2_restricted["rule_state"] == "restricted_now"
    assert s2_restricted["alternate_spot"] is not None

    s2_soon = client.get(f"/api/spots/2?at={wed_0740}").json()["spot"]
    assert s2_soon["rule_state"] == "restriction_starts_in_20_min"

    s2_sun = client.get(f"/api/spots/2?at={sun_0900}").json()["spot"]
    assert s2_sun["rule_state"] == "no_restriction_listed"

    # Spot 10 has Sunday 06:00-12:00 IST cleaning rule
    s10_sun = client.get(f"/api/spots/10?at={sun_0900}").json()["spot"]
    assert s10_sun["rule_state"] == "restricted_now"


# ---------------------------------------------------------------------------
# 3. Natural-language search parse fallback (English, Marathi, Hindi)
# ---------------------------------------------------------------------------
def test_parse_fallback_english_marathi_hindi(client: TestClient):
    r_en = client.post(
        "/api/search/parse",
        json={"query": "free car parking near market for 2 hours at 6 pm within 300m"},
    )
    assert r_en.status_code == 200
    body_en = r_en.json()
    assert body_en["parser_mode"] == "keyword_fallback"
    f_en = body_en["filters"]
    assert f_en["vehicle"] == "4W"
    assert f_en["price"] == "free"
    assert f_en["landmark"] == "market-square"
    assert f_en["stay_minutes"] == 120
    assert f_en["arrival_time"] == "18:00"
    assert f_en["max_distance"] == 300

    # Marathi query
    r_mr = client.post(
        "/api/search/parse",
        json={"query": "बाजार जवळ दुचाकीसाठी मोफत पार्किंग 1 तास संध्याकाळी 5"},
    )
    assert r_mr.status_code == 200
    f_mr = r_mr.json()["filters"]
    assert f_mr["vehicle"] == "2W"
    assert f_mr["price"] == "free"
    assert f_mr["landmark"] == "market-square"
    assert f_mr["stay_minutes"] == 60
    assert f_mr["arrival_time"] == "17:00"

    # Hindi query
    r_hi = client.post(
        "/api/search/parse",
        json={"query": "दवाखाना पास कार मुफ्त पार्किंग आधा घंटा"},
    )
    assert r_hi.status_code == 200
    f_hi = r_hi.json()["filters"]
    assert f_hi["vehicle"] == "4W"
    assert f_hi["price"] == "free"
    assert f_hi["landmark"] == "clinic-row"
    assert f_hi["stay_minutes"] == 30


def test_parse_falls_back_when_llm_fails(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
):
    monkeypatch.setenv("GEMINI_API_KEY", "fake-key-that-fails")
    monkeypatch.setattr(nl_search, "_call_llm_parse", lambda _q: None)
    res = client.post("/api/search/parse", json={"query": "bike near park free"})
    assert res.status_code == 200
    assert res.json()["parser_mode"] == "keyword_fallback"
    assert res.json()["filters"]["vehicle"] == "2W"
    assert res.json()["filters"]["landmark"] == "park-gate"
    assert res.json()["filters"]["price"] == "free"


# ---------------------------------------------------------------------------
# 4. Tags, Rule history, and Notice display windows
# ---------------------------------------------------------------------------
def test_notice_display_windows():
    now = datetime(2026, 12, 19, 10, 0, tzinfo=timezone.utc)
    notices = [
        {
            "id": 1,
            "title": "Active for spot 1",
            "body": "Work on corner",
            "affected_spot_ids": [1],
            "starts_at": now - timedelta(hours=2),
            "ends_at": now + timedelta(hours=2),
        },
        {
            "id": 2,
            "title": "Expired",
            "body": "Finished",
            "affected_spot_ids": [1],
            "starts_at": now - timedelta(days=2),
            "ends_at": now - timedelta(days=1),
        },
        {
            "id": 3,
            "title": "Future",
            "body": "Tomorrow",
            "affected_spot_ids": [],
            "starts_at": now + timedelta(hours=5),
            "ends_at": now + timedelta(days=1),
        },
        {
            "id": 4,
            "title": "Area-wide active",
            "body": "All lanes",
            "affected_spot_ids": [],
            "starts_at": now - timedelta(minutes=30),
            "ends_at": now + timedelta(hours=1),
        },
    ]

    spot1_active = active_notices_for_spot(notices, 1, now)
    assert [n["id"] for n in spot1_active] == [1, 4]

    spot2_active = active_notices_for_spot(notices, 2, now)
    assert [n["id"] for n in spot2_active] == [4]


def test_tag_report_review_flow_and_change_log(client: TestClient):
    # Format check
    now = datetime(2026, 12, 19, 10, 0, tzinfo=timezone.utc)
    assert (
        format_tag_attribution("Field check by team", now - timedelta(days=3), now)
        == "Reported by field check, 3 days ago"
    )

    # Submit an "add_tag" report -> queued, NOT added automatically
    r_sub = client.post(
        "/api/reports",
        json={
            "spot_id": 2,
            "type": "add_tag",
            "proposed_tag": "well_lit",
            "device_id": "tag-test-dev",
        },
    )
    assert r_sub.status_code == 201
    report_id = r_sub.json()["report"]["id"]

    before_tags = [t["tag"] for t in client.get("/api/spots/2").json()["spot"]["tags"]]
    assert "well_lit" not in before_tags

    # Admin approves -> tag added & change_log recorded
    r_app = client.patch(
        f"/api/admin/reports/{report_id}",
        headers=ADMIN_HEADERS,
        json={"action": "approve"},
    )
    assert r_app.status_code == 200

    spot2 = client.get("/api/spots/2").json()["spot"]
    assert "well_lit" in [t["tag"] for t in spot2["tags"]]
    assert any(
        ch["field"] == "tag" and ch["via_report_id"] == report_id
        for ch in spot2["change_log"]
    )


def test_partner_mode_scout_badge_and_relief_counter(client: TestClient):
    # Partner check-in: still_accurate sets source="Local contact"
    p_info = client.get("/api/partner/partner-lane-1")
    assert p_info.status_code == 200
    assert p_info.json()["spot"]["id"] == 1

    p_ok = client.post(
        "/api/partner/partner-lane-1/checkin",
        json={"kind": "still_accurate", "note": "Clear this morning"},
    )
    assert p_ok.status_code == 200
    assert p_ok.json()["source"] == "Local contact"
    assert client.get("/api/spots/1").json()["spot"]["source"] == "Local contact"

    # Partner "changed" goes to review queue (pending)
    p_chg = client.post(
        "/api/partner/partner-lane-1/checkin",
        json={"kind": "changed", "note": "New no-parking cone"},
    )
    assert p_chg.status_code == 200
    assert p_chg.json()["review_status"] == "pending"

    # Lane Scout badge on approved suggestion
    assert compute_scout_badge(0) is None
    assert compute_scout_badge(1)["title"] == "Lane Scout"
    s_res = client.post(
        "/api/suggestions",
        json={
            "landmark": "Near corner tea stall",
            "vehicle_type": "2W",
            "rules": "2W bay",
            "device_id": "scout-dev-01",
        },
    )
    assert s_res.status_code == 201
    sug_id = s_res.json()["suggestion"]["id"]
    client.patch(
        f"/api/admin/suggestions/{sug_id}",
        headers=ADMIN_HEADERS,
        json={"action": "approve"},
    )
    mine = client.get("/api/reports/mine?device_id=scout-dev-01").json()
    assert mine["approved_suggestions_count"] == 1
    assert mine["scout_badge"]["title"] == "Lane Scout"

    # Relief counter
    assert client.get("/api/metrics/relief-today").json()["directions_opened_today"] == 0
    assert client.post("/api/metrics/direction-tap", json={"spot_id": 1}).status_code == 201
    relief = client.get("/api/metrics/relief-today").json()
    assert relief["directions_opened_today"] == 1
    assert relief["label"] == "Directions opened today (taps, not confirmed parkings)"
