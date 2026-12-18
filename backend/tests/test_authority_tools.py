"""Tests for freshness tiers, peak patterns, CSV/GeoJSON privacy, and audit logging."""

from __future__ import annotations

import csv
import io
import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import database  # noqa: E402
from driver_logic import (  # noqa: E402
    IST,
    compute_freshness_tier,
    compute_peak_pattern,
)
import main  # noqa: E402
import seed  # noqa: E402

ADMIN_HEADERS = {"X-Admin-Token": main.DEFAULT_ADMIN_TOKEN}


def _ist(year: int, month: int, day: int, hour: int, minute: int = 0) -> datetime:
    return datetime(year, month, day, hour, minute, tzinfo=IST).astimezone(timezone.utc)


@pytest.fixture()
def test_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    temp_db = tmp_path / "test_parkease.db"
    temp_uploads = tmp_path / "uploads"
    temp_uploads.mkdir()
    monkeypatch.setattr(database, "DB_PATH", temp_db)
    monkeypatch.setattr(main, "UPLOADS_DIR", temp_uploads)
    seed.seed_database(force=True)
    return TestClient(main.app)


# ---------------------------------------------------------------------------
# Freshness tiers
# ---------------------------------------------------------------------------
def test_freshness_field_checked_this_week():
    now = _ist(2026, 12, 19, 12, 0)
    res = compute_freshness_tier(now - timedelta(days=3), "Field check by team", now)
    assert res["freshness_tier"] == "field_checked_this_week"
    assert res["freshness_label"] == "Field-checked this week"


def test_freshness_community_report_this_week_is_checked_this_month():
    now = _ist(2026, 12, 19, 12, 0)
    res = compute_freshness_tier(now - timedelta(days=2), "Community report", now)
    assert res["freshness_tier"] == "checked_this_month"
    assert res["freshness_label"] == "Checked this month"


def test_freshness_field_check_two_weeks_ago_is_checked_this_month():
    now = _ist(2026, 12, 19, 12, 0)
    res = compute_freshness_tier(now - timedelta(days=14), "Field check by team", now)
    assert res["freshness_tier"] == "checked_this_month"
    assert res["freshness_label"] == "Checked this month"


def test_freshness_older_than_month_needs_recheck():
    now = _ist(2026, 12, 19, 12, 0)
    res = compute_freshness_tier(now - timedelta(days=35), "Field check by team", now)
    assert res["freshness_tier"] == "older_recheck_needed"
    assert res["freshness_label"] == "Older, re-check needed"


# ---------------------------------------------------------------------------
# Peak pattern
# ---------------------------------------------------------------------------
def test_peak_pattern_below_five_reports():
    stamps = [_ist(2026, 12, 18, 11, i * 10) for i in range(4)]
    res = compute_peak_pattern(stamps)
    assert res["peak_pattern_count"] == 4
    assert res["peak_pattern_label"] == "Not enough reports yet"


def test_peak_pattern_clusters_around_11am_to_2pm():
    stamps = [
        _ist(2026, 12, 15, 11, 10),
        _ist(2026, 12, 16, 11, 45),
        _ist(2026, 12, 17, 12, 20),
        _ist(2026, 12, 18, 13, 15),
        _ist(2026, 12, 19, 13, 40),
    ]
    res = compute_peak_pattern(stamps)
    assert res["peak_pattern_count"] == 5
    assert res["peak_pattern_label"] == (
        "Reports cluster around 11 am to 2 pm (based on 5 reports)"
    )


# ---------------------------------------------------------------------------
# CSV / GeoJSON Open Data Privacy
# ---------------------------------------------------------------------------
def _make_jpeg_bytes(width: int = 1600, height: int = 1200) -> bytes:
    img = Image.new("RGB", (width, height), color=(31, 77, 54))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=85)
    return buf.getvalue()


def test_csv_and_geojson_exclude_personal_and_device_ids(test_client: TestClient):
    # First perform a field check with checker initials & a photo, plus a report with a secret device_id
    secret_device = "anon-secret-device-99999"
    r_rep = test_client.post(
        "/api/reports",
        json={"spot_id": 2, "type": "full", "device_id": secret_device},
    )
    assert r_rep.status_code == 201

    r_fc = test_client.post(
        "/api/admin/field-check",
        headers=ADMIN_HEADERS,
        data={
            "spot_id": "1",
            "name": "Checked Lane Alpha",
            "lat": "21.1429",
            "lng": "79.0632",
            "locality": "Dharampeth",
            "permission_status": "public_no_permit",
            "allowed_vehicles": "2W/4W",
            "capacity_estimate": "8",
            "rules": "Parallel parking along wall",
            "price_text": "Free",
            "price_verified": "true",
            "spot_status": "reported_open",
            "access_confirmed": "true",
            "rules_read_on_site": "true",
            "checker_initials": "AK",
        },
        files={"photo": ("site.jpg", _make_jpeg_bytes(), "image/jpeg")},
    )
    assert r_fc.status_code == 201
    fc_body = r_fc.json()
    assert fc_body["is_demo"] is False
    assert fc_body["photo_url"].startswith("/uploads/")

    # Check CSV privacy & validity
    csv_res = test_client.get("/api/export/spots.csv")
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    csv_text = csv_res.text
    assert secret_device not in csv_text
    assert "demo-device-001" not in csv_text
    assert "checker_initials" not in csv_text
    assert "device_id" not in csv_text

    parsed_rows = list(csv.DictReader(io.StringIO(csv_text)))
    assert len(parsed_rows) == 10
    assert "device_id" not in parsed_rows[0]
    assert "checker_initials" not in parsed_rows[0]
    # Spot 1 was field-checked -> is_demo False
    assert parsed_rows[0]["name"] == "Checked Lane Alpha"
    assert parsed_rows[0]["is_demo"] == "False"
    # Unverified price spots must never leak raw price
    unverified_rows = [r for r in parsed_rows if r["price_verified"] == "False"]
    assert len(unverified_rows) > 0
    assert all(r["price_text"] == "Not confirmed" for r in unverified_rows)

    # Check GeoJSON privacy & validity
    geo_res = test_client.get("/api/export/spots.geojson")
    assert geo_res.status_code == 200
    assert "application/geo+json" in geo_res.headers["content-type"]
    geo_text = geo_res.text
    assert secret_device not in geo_text
    assert "demo-device-001" not in geo_text
    assert "checker_initials" not in geo_text
    assert "device_id" not in geo_text

    geo = json.loads(geo_text)
    assert geo["type"] == "FeatureCollection"
    assert len(geo["features"]) == 10
    for feat in geo["features"]:
        assert feat["geometry"]["type"] == "Point"
        assert len(feat["geometry"]["coordinates"]) == 2
        assert "device_id" not in feat["properties"]
        assert "checker_initials" not in feat["properties"]


# ---------------------------------------------------------------------------
# Admin token, Audit log, QR PNG, and Demand map
# ---------------------------------------------------------------------------
def test_admin_endpoints_require_token(test_client: TestClient):
    assert test_client.get("/api/admin/reports").status_code == 401
    assert test_client.get("/api/admin/stats").status_code == 401
    assert test_client.get("/api/admin/demand").status_code == 401
    assert test_client.get("/api/admin/audit-log").status_code == 401
    assert (
        test_client.get(
            "/api/admin/audit-log", headers={"X-Admin-Token": "wrong-token"}
        ).status_code
        == 401
    )


def test_audit_log_records_approvals_rejections_and_field_checks(
    test_client: TestClient,
):
    # Find two pending reports
    reps = test_client.get("/api/admin/reports", headers=ADMIN_HEADERS).json()["reports"]
    pending = [r for r in reps if r["review_status"] == "pending"]
    assert len(pending) >= 2

    # Approve first pending report
    r_app = test_client.patch(
        f"/api/admin/reports/{pending[0]['id']}",
        headers=ADMIN_HEADERS,
        json={"action": "approve"},
    )
    assert r_app.status_code == 200

    # Reject second pending report
    r_rej = test_client.patch(
        f"/api/admin/reports/{pending[1]['id']}",
        headers=ADMIN_HEADERS,
        json={"action": "reject"},
    )
    assert r_rej.status_code == 200

    # Create a new field-checked spot (and verify full names are rejected)
    bad_initials = test_client.post(
        "/api/admin/field-check",
        headers=ADMIN_HEADERS,
        data={
            "name": "Bad Initials Lane",
            "lat": "21.1425",
            "lng": "79.0622",
            "permission_status": "public_no_permit",
            "allowed_vehicles": "2W",
            "capacity_estimate": "5",
            "rules": "2W only",
            "checker_initials": "Amit Kulkarni",
        },
    )
    assert bad_initials.status_code == 400

    good_create = test_client.post(
        "/api/admin/field-check",
        headers=ADMIN_HEADERS,
        data={
            "name": "New Field Checked Lane",
            "lat": "21.1425",
            "lng": "79.0622",
            "permission_status": "public_no_permit",
            "allowed_vehicles": "2W",
            "capacity_estimate": "5",
            "rules": "2W only",
            "checker_initials": "RP",
            "access_confirmed": "true",
            "rules_read_on_site": "true",
        },
    )
    assert good_create.status_code == 201
    assert good_create.json()["is_demo"] is False

    # Inspect audit log
    log_res = test_client.get("/api/admin/audit-log", headers=ADMIN_HEADERS)
    assert log_res.status_code == 200
    entries = log_res.json()["entries"]
    actions = [e["action"] for e in entries]
    assert "report_approved" in actions
    assert "report_rejected" in actions
    assert "field_check_create" in actions
    for entry in entries:
        assert entry["target"]
        assert entry["created_at"].endswith("Z")


def test_qr_png_and_demand_map_rounding(test_client: TestClient):
    qr_res = test_client.get("/api/spots/1/qr.png")
    assert qr_res.status_code == 200
    assert qr_res.headers["content-type"] == "image/png"
    assert qr_res.content[:8] == b"\x89PNG\r\n\x1a\n"

    # Trigger an unmet search with high-precision coordinates; verify 3-decimal rounding
    s_res = test_client.get(
        "/api/spots?q=NonexistentPlaza&lat=21.142876&lng=79.062914"
    )
    assert s_res.status_code == 200
    assert s_res.json()["count"] == 0

    demand = test_client.get("/api/admin/demand", headers=ADMIN_HEADERS).json()
    queries = [u["query"] for u in demand["top_unmet_searches"]]
    assert "NonexistentPlaza" in queries
    assert any(
        p["lat"] == 21.143 and p["lng"] == 79.063 for p in demand["heatmap_points"]
    )


def test_shared_occupancy_visible_to_everyone_and_releases_cleanly(
    test_client: TestClient,
):
    # Initially Spot 1 is reported_open and not occupied
    before = test_client.get("/api/spots/1").json()["spot"]
    assert before["status"] == "reported_open"
    assert before["is_occupied"] is False

    # Driver A occupies Spot 1
    occ = test_client.post(
        "/api/spots/1/occupy", json={"device_id": "driver-a-anon"}
    )
    assert occ.status_code == 200
    assert occ.json()["is_occupied"] is True

    # Everyone viewing /api/spots/1, /api/spots, and open-data CSV sees persisted status=reported_full
    during_detail = test_client.get("/api/spots/1").json()["spot"]
    assert during_detail["is_occupied"] is True
    assert during_detail["status"] == "reported_full"
    assert during_detail["active_parked_count"] == 1
    assert "Occupied" in during_detail["occupancy_label"]

    csv_during = list(csv.DictReader(io.StringIO(test_client.get("/api/export/spots.csv").text)))
    assert csv_during[0]["status"] == "reported_full"
    assert csv_during[0]["status_label"] == "Reported full"

    during_list = test_client.get("/api/spots").json()["spots"]
    spot1_in_list = next(s for s in during_list if s["id"] == 1)
    assert spot1_in_list["is_occupied"] is True
    assert spot1_in_list["status"] == "reported_full"

    # Occupied Spot 1 also ranks lower in recommendations
    recs = test_client.get(
        "/api/recommendations?lat=21.1422&lng=79.0626&vehicle=4W"
    ).json()["recommendations"]
    assert recs[0]["id"] != 1

    # Driver A leaves Spot 1 -> releases occupancy and updates parking_spot.status back to reported_open
    rel = test_client.post(
        "/api/spots/1/release", json={"device_id": "driver-a-anon"}
    )
    assert rel.status_code == 200
    assert rel.json()["is_occupied"] is False
    assert rel.json()["status"] == "reported_open"

    after = test_client.get("/api/spots/1").json()["spot"]
    assert after["is_occupied"] is False
    assert after["status"] == "reported_open"

    csv_after = list(csv.DictReader(io.StringIO(test_client.get("/api/export/spots.csv").text)))
    assert csv_after[0]["status"] == "reported_open"
