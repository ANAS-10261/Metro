from __future__ import annotations

from contextlib import asynccontextmanager
import csv
from datetime import datetime, timedelta, timezone
import hmac
import io
import json
import math
import os
from pathlib import Path
import re
from typing import Any, Literal

from fastapi import (
    Depends,
    FastAPI,
    File,
    Form,
    Header,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, Field
import qrcode

from database import (
    DEFAULT_STOP_LAT,
    DEFAULT_STOP_LNG,
    DEFAULT_STOP_NAME,
    get_connection,
    walking_distance_metres,
)
from driver_logic import (
    ALLOWED_TAGS,
    IST,
    active_notices_for_spot,
    allows_stay_length,
    compute_confidence,
    compute_freshness_tier,
    compute_peak_pattern,
    compute_rule_state,
    compute_scout_badge,
    format_tag_attribution,
    parse_utc_iso,
)
from nl_search import parse_natural_search
from seed import seed_database

STATUS_LABELS = {
    "reported_open": "Reported open",
    "reported_full": "Reported full",
    "unconfirmed": "Status unconfirmed",
}

REPORT_TYPE_LABELS = {
    "full": "The lane is full",
    "access_blocked": "Access is blocked",
    "rule_changed": "A rule changed",
    "details_incorrect": "Details are incorrect",
    "open": "It's open now",
    "add_tag": "Add a tag",
}

RATE_LIMIT_WINDOW = timedelta(minutes=10)
FRESHNESS_HALF_LIFE_HOURS = 48.0
PERMISSION_SCORES = {
    "public_no_permit": 1.0,
    "private_permission_unconfirmed": 0.4,
}
REPORTED_FULL_MULTIPLIER = 0.45
RESTRICTED_NOW_MULTIPLIER = 0.4
SIGNAL_LOOKBACK_DAYS = 14
UPLOADS_DIR = Path(__file__).resolve().parent / "uploads"
MAX_PHOTO_BYTES = 1_048_576  # 1 MB
MAX_PHOTO_DIMENSION = 1024
INITIALS_RE = re.compile(r"^[A-Za-z]{1,4}$")
DEFAULT_ADMIN_TOKEN = "demo-nagpur-admin"
DEFAULT_FRONTEND_URL = "http://127.0.0.1:5173"


def get_admin_token() -> str:
    return os.environ.get("PARKEASE_ADMIN_TOKEN", DEFAULT_ADMIN_TOKEN)


def require_admin_token(
    x_admin_token: str | None = Header(default=None, alias="X-Admin-Token"),
) -> str:
    expected = get_admin_token()
    if not x_admin_token or not hmac.compare_digest(x_admin_token.strip(), expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Valid admin token required in X-Admin-Token header.",
        )
    return x_admin_token.strip()


def _log_audit(
    conn: Any,
    action: str,
    target: str,
    details: str = "",
) -> None:
    conn.execute(
        """
        INSERT INTO audit_log (action, target, details, created_at)
        VALUES (?, ?, ?, ?)
        """,
        (action, target, details, _now_iso()),
    )

# Demo destination list (approximate demo positions, not surveyed points)
DEMO_LANDMARKS = [
    {"id": "main-road-stop", "name": "Dharampeth main road stop", "name_mr": "धरमपेठ मुख्य रस्ता", "lat": 21.1422, "lng": 79.0626},
    {"id": "market-square", "name": "Market square (demo)", "name_mr": "बाजार चौक", "lat": 21.1405, "lng": 79.0640},
    {"id": "park-gate", "name": "Small park gate (demo)", "name_mr": "उद्यान प्रवेशद्वार", "lat": 21.1444, "lng": 79.0630},
    {"id": "community-hall", "name": "Community hall (demo)", "name_mr": "समाज भवन", "lat": 21.1438, "lng": 79.0652},
    {"id": "clinic-row", "name": "Clinic row (demo)", "name_mr": "दवाखाना रांग", "lat": 21.1410, "lng": 79.0605},
]


class CreateReportRequest(BaseModel):
    spot_id: int = Field(..., ge=1)
    type: Literal[
        "full",
        "access_blocked",
        "rule_changed",
        "details_incorrect",
        "open",
        "add_tag",
    ]
    device_id: str = Field(..., min_length=4, max_length=128)
    proposed_tag: Literal[
        "guard_present",
        "well_lit",
        "narrow_lane",
        "shaded",
        "near_clinic_or_atm",
    ] | None = None
    note: str | None = Field(default=None, max_length=300)


class ParseSearchRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=300)


class CreateNoticeRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=160)
    body: str = Field(..., min_length=3, max_length=600)
    affected_spot_ids: list[int] = Field(default_factory=list)
    starts_at: str
    ends_at: str


class PartnerCheckinRequest(BaseModel):
    kind: Literal["still_accurate", "changed"]
    note: str = Field(default="", max_length=300)


class DirectionTapRequest(BaseModel):
    spot_id: int = Field(..., ge=1)


class ReviewReportRequest(BaseModel):
    action: Literal["approve", "reject"]


class CreateSuggestionRequest(BaseModel):
    landmark: str = Field(..., min_length=3, max_length=200)
    vehicle_type: Literal["2W", "4W", "2W/4W"]
    rules: str = Field(default="", max_length=500)
    photo_name: str | None = Field(default=None, max_length=160)
    device_id: str = Field(..., min_length=4, max_length=128)


MY_REPORT_STATUS_LABELS = {
    "pending": "In review",
    "approved": "Reviewed",
    "rejected": "Not accepted",
}


class CreateConfirmationRequest(BaseModel):
    spot_id: int = Field(..., ge=1)
    kind: Literal["still_accurate", "changed"]
    device_id: str = Field(..., min_length=4, max_length=128)


class CreateOutcomeRequest(BaseModel):
    spot_id: int = Field(..., ge=1)
    outcome: Literal["parked", "lane_full", "not_found"]
    device_id: str = Field(..., min_length=4, max_length=128)


class OccupancyActionRequest(BaseModel):
    device_id: str = Field(..., min_length=4, max_length=128)


def _now_iso() -> str:
    return (
        datetime.now(timezone.utc)
        .replace(microsecond=0)
        .isoformat()
        .replace("+00:00", "Z")
    )


def _resolve_eval_time(at: str | None, now_utc: datetime) -> datetime:
    """Resolve optional arrival time (ISO timestamp or HH:MM Nagpur IST)."""
    if not at or not at.strip():
        return now_utc
    raw = at.strip()
    m_hhmm = re.match(r"^([01]?\d|2[0-3]):([0-5]\d)$", raw)
    if m_hhmm:
        now_ist = now_utc.astimezone(IST)
        target_ist = now_ist.replace(
            hour=int(m_hhmm.group(1)),
            minute=int(m_hhmm.group(2)),
            second=0,
            microsecond=0,
        )
        return target_ist.astimezone(timezone.utc)
    try:
        return parse_utc_iso(raw)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid 'at' arrival time format. Use ISO timestamp or HH:MM.",
        ) from exc


def _record_change(
    conn: Any,
    spot_id: int,
    field: str,
    old_value: Any,
    new_value: Any,
    via_report_id: int | None = None,
) -> None:
    old_str = "" if old_value is None else str(old_value)
    new_str = "" if new_value is None else str(new_value)
    if old_str == new_str:
        return
    conn.execute(
        """
        INSERT INTO spot_change_log (spot_id, field, old_value, new_value, changed_at, via_report_id)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (spot_id, field, old_str, new_str, _now_iso(), via_report_id),
    )


def _load_driver_signals(conn: Any, now_utc: datetime) -> dict[str, dict[int, list]]:
    """Load time rules, recent confirmations and recent non-rejected reports by spot."""
    since = (now_utc - timedelta(days=SIGNAL_LOOKBACK_DAYS)).isoformat().replace("+00:00", "Z")
    rules: dict[int, list] = {}
    for r in conn.execute("SELECT * FROM spot_rule ORDER BY start_time").fetchall():
        rules.setdefault(int(r["spot_id"]), []).append(
            {
                "id": int(r["id"]),
                "days": str(r["days"]),
                "start_time": str(r["start_time"]),
                "end_time": str(r["end_time"]),
                "kind": str(r["kind"]),
                "text": str(r["text"]),
            }
        )
    confirmations: dict[int, list] = {}
    for c in conn.execute(
        "SELECT spot_id, kind, device_id, created_at FROM confirmation WHERE created_at >= ?",
        (since,),
    ).fetchall():
        confirmations.setdefault(int(c["spot_id"]), []).append(
            {
                "kind": str(c["kind"]),
                "device_id": str(c["device_id"]),
                "created_at": parse_utc_iso(str(c["created_at"])),
            }
        )
    reports: dict[int, list] = {}
    for rp in conn.execute(
        "SELECT spot_id, type, created_at FROM report "
        "WHERE review_status != 'rejected' AND created_at >= ?",
        (since,),
    ).fetchall():
        reports.setdefault(int(rp["spot_id"]), []).append(
            {"type": str(rp["type"]), "created_at": parse_utc_iso(str(rp["created_at"]))}
        )
    all_report_times: dict[int, list[datetime]] = {}
    for rp in conn.execute(
        "SELECT spot_id, created_at FROM report WHERE review_status != 'rejected'"
    ).fetchall():
        all_report_times.setdefault(int(rp["spot_id"]), []).append(
            parse_utc_iso(str(rp["created_at"]))
        )
    active_occupancy: dict[int, list[str]] = {}
    for ap in conn.execute(
        "SELECT spot_id, parked_at FROM active_parking WHERE released_at IS NULL ORDER BY parked_at DESC"
    ).fetchall():
        active_occupancy.setdefault(int(ap["spot_id"]), []).append(str(ap["parked_at"]))
    tags: dict[int, list[dict[str, Any]]] = {}
    for tg in conn.execute(
        "SELECT id, spot_id, tag, source, created_at FROM spot_tag ORDER BY created_at DESC"
    ).fetchall():
        created_dt = parse_utc_iso(str(tg["created_at"]))
        tag_key = str(tg["tag"])
        tags.setdefault(int(tg["spot_id"]), []).append(
            {
                "id": int(tg["id"]),
                "tag": tag_key,
                "label": ALLOWED_TAGS.get(tag_key, tag_key),
                "source": str(tg["source"]),
                "created_at": str(tg["created_at"]),
                "attribution": format_tag_attribution(
                    str(tg["source"]), created_dt, now_utc
                ),
            }
        )
    notices: list[dict[str, Any]] = []
    for n in conn.execute(
        "SELECT id, title, body, affected_spot_ids, starts_at, ends_at FROM notice ORDER BY starts_at DESC"
    ).fetchall():
        try:
            affected = json.loads(str(n["affected_spot_ids"]))
            if not isinstance(affected, list):
                affected = []
        except json.JSONDecodeError:
            affected = []
        notices.append(
            {
                "id": int(n["id"]),
                "title": str(n["title"]),
                "body": str(n["body"]),
                "affected_spot_ids": [int(x) for x in affected if str(x).isdigit()],
                "starts_at": str(n["starts_at"]),
                "ends_at": str(n["ends_at"]),
            }
        )
    return {
        "rules": rules,
        "confirmations": confirmations,
        "reports": reports,
        "all_report_times": all_report_times,
        "active_occupancy": active_occupancy,
        "tags": tags,
        "notices": notices,
    }


def _enrich_spot(
    item: dict[str, Any],
    signals: dict[str, Any],
    now_utc: datetime,
    include_rules: bool = False,
    eval_utc: datetime | None = None,
) -> dict[str, Any]:
    target_utc = eval_utc or now_utc
    spot_id = int(item["id"])
    spot_rules = signals["rules"].get(spot_id, [])
    active_parked_times = signals.get("active_occupancy", {}).get(spot_id, [])
    active_parked_count = len(active_parked_times)

    # If a driver is actively parked here, reflect occupancy to everyone immediately
    if active_parked_count > 0:
        item["status"] = "reported_full"
        item["status_label"] = STATUS_LABELS["reported_full"]
        item["is_occupied"] = True
        item["active_parked_count"] = active_parked_count
        item["occupied_since"] = active_parked_times[0]
        item["occupancy_label"] = (
            "Occupied (1 driver parked)"
            if active_parked_count == 1
            else f"Occupied ({active_parked_count} drivers parked)"
        )
    elif item["status"] == "reported_full":
        item["is_occupied"] = True
        item["active_parked_count"] = 0
        item["occupied_since"] = None
        item["occupancy_label"] = "Occupied (reported full)"
    else:
        item["is_occupied"] = False
        item["active_parked_count"] = 0
        item["occupied_since"] = None
        item["occupancy_label"] = None

    checked_dt = parse_utc_iso(str(item["last_checked_at"]))
    item.update(compute_rule_state(spot_rules, target_utc))
    item.update(
        compute_confidence(
            last_checked_at=checked_dt,
            confirmations=signals["confirmations"].get(spot_id, []),
            reports=signals["reports"].get(spot_id, []),
            now_utc=now_utc,
        )
    )
    item.update(
        compute_freshness_tier(
            last_checked_at=checked_dt,
            source=str(item["source"]),
            now_utc=now_utc,
        )
    )
    item.update(
        compute_peak_pattern(signals["all_report_times"].get(spot_id, []))
    )
    item["tags"] = signals.get("tags", {}).get(spot_id, [])
    item["active_notices"] = active_notices_for_spot(
        signals.get("notices", []), spot_id, target_utc
    )
    if include_rules:
        item["time_rules"] = spot_rules
    return item


@asynccontextmanager
async def lifespan(_app: FastAPI):
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    seed_database(force=False)
    yield


UPLOADS_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(
    title="ParkEase Nagpur API",
    description="Dharampeth, Nagpur side-lane parking prototype API (demo data).",
    version="0.3.0",
    lifespan=lifespan,
)

app.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def read_root() -> dict[str, str | bool]:
    return {
        "app": "ParkEase Nagpur",
        "pilot_area": "Dharampeth, Nagpur",
        "message": "Hello from ParkEase Nagpur API.",
        "demo_data": True,
    }


@app.get("/health")
def health_check() -> dict[str, str | bool]:
    return {
        "status": "ok",
        "service": "parkease-nagpur-backend",
        "demo_data": True,
    }


@app.get("/api/spots")
def list_spots(
    q: str | None = Query(
        default=None,
        description="Search text matching spot name, locality, rules, or source.",
    ),
    vehicle: str | None = Query(
        default=None,
        description="Filter by vehicle type: 2W or 4W.",
    ),
    max_distance: int | None = Query(
        default=None,
        ge=1,
        description="Maximum walking distance in metres from lat/lng.",
    ),
    lat: float = Query(
        default=DEFAULT_STOP_LAT,
        description="Origin latitude for walking distance calculation.",
    ),
    lng: float = Query(
        default=DEFAULT_STOP_LNG,
        description="Origin longitude for walking distance calculation.",
    ),
    free_only: bool = Query(
        default=False,
        description="Only include spots confirmed as Free.",
    ),
    public_lane: bool = Query(
        default=False,
        description="Only include spots with permission_status=public_no_permit.",
    ),
    log_search: bool = Query(
        default=False,
        description="Log anonymous search event for demand analytics (rounded coordinates only).",
    ),
    at: str | None = Query(
        default=None,
        description="Planned arrival time (ISO timestamp or HH:MM Nagpur IST).",
    ),
    stay_minutes: int | None = Query(
        default=None,
        ge=15,
        le=720,
        description="Planned stay length in minutes (excludes lanes with shorter posted limits).",
    ),
) -> dict[str, Any]:
    now_utc = datetime.now(timezone.utc)
    eval_utc = _resolve_eval_time(at, now_utc)
    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM parking_spot").fetchall()
        signals = _load_driver_signals(conn, now_utc)

    search_term = q.strip().lower() if q else ""
    vehicle_filter = vehicle.strip().upper() if vehicle else ""

    results: list[dict[str, Any]] = []
    for row in rows:
        # Text search filter
        if search_term:
            haystack = " ".join(
                [
                    str(row["name"]),
                    str(row["locality"]),
                    str(row["rules"]),
                    str(row["source"]),
                ]
            ).lower()
            if search_term not in haystack:
                continue

        # Vehicle filter (2W matches 2W and 2W/4W; 4W matches 4W and 2W/4W)
        if vehicle_filter in ("2W", "4W"):
            allowed = str(row["allowed_vehicles"]).upper()
            if vehicle_filter not in allowed.split("/"):
                continue

        price_verified = bool(row["price_verified"])
        raw_price = str(row["price_text"])
        display_price = raw_price if price_verified else "Not confirmed"

        if free_only and not (price_verified and raw_price.strip().lower() == "free"):
            continue

        if public_lane and row["permission_status"] != "public_no_permit":
            continue

        max_stay = (
            int(row["max_stay_minutes"])
            if row["max_stay_minutes"] is not None
            else None
        )
        if not allows_stay_length(max_stay, stay_minutes):
            continue

        distance_m = walking_distance_metres(
            lat, lng, float(row["lat"]), float(row["lng"])
        )
        if max_distance is not None and distance_m > max_distance:
            continue

        status_key = str(row["status"])
        results.append(
            {
                "id": int(row["id"]),
                "name": str(row["name"]),
                "lat": float(row["lat"]),
                "lng": float(row["lng"]),
                "locality": str(row["locality"]),
                "permission_status": str(row["permission_status"]),
                "allowed_vehicles": str(row["allowed_vehicles"]),
                "capacity_estimate": int(row["capacity_estimate"]),
                "rules": str(row["rules"]),
                "price_text": display_price,
                "price_verified": price_verified,
                "status": status_key,
                "status_label": STATUS_LABELS.get(status_key, "Status unconfirmed"),
                "source": str(row["source"]),
                "last_checked_at": str(row["last_checked_at"]),
                "is_demo": bool(row["is_demo"]),
                "needs_manual_check": bool(row["needs_manual_check"]),
                "photo_url": row["photo_url"],
                "access_confirmed": bool(row["access_confirmed"]),
                "rules_read_on_site": bool(row["rules_read_on_site"]),
                "max_stay_minutes": max_stay,
                "entry_hint": row["entry_hint"],
                "entry_photo_url": row["entry_photo_url"],
                "partner_token": row["partner_token"],
                "walking_distance_m": distance_m,
                "walking_time_min": max(1, int(round(distance_m / 75.0))),
            }
        )
        _enrich_spot(results[-1], signals, now_utc, eval_utc=eval_utc)

    results.sort(key=lambda item: item["walking_distance_m"])

    # Log anonymous demand search event (3-decimal rounded lat/lng, no personal info)
    if search_term or log_search:
        with get_connection() as conn:
            conn.execute(
                """
                INSERT INTO search_event (query, result_count, lat_rounded, lng_rounded, created_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    (q or "").strip()[:120],
                    len(results),
                    round(lat, 3),
                    round(lng, 3),
                    _now_iso(),
                ),
            )
            conn.commit()

    return {
        "origin": {
            "name": DEFAULT_STOP_NAME,
            "lat": lat,
            "lng": lng,
        },
        "demo_data": True,
        "count": len(results),
        "spots": results,
    }


@app.get("/api/spots/{spot_id}")
def get_spot(
    spot_id: int,
    lat: float = Query(
        default=DEFAULT_STOP_LAT,
        description="Origin latitude for walking distance calculation.",
    ),
    lng: float = Query(
        default=DEFAULT_STOP_LNG,
        description="Origin longitude for walking distance calculation.",
    ),
    at: str | None = Query(
        default=None,
        description="Planned arrival time (ISO timestamp or HH:MM Nagpur IST).",
    ),
    stay_minutes: int | None = Query(
        default=None,
        ge=15,
        le=720,
        description="Planned stay length in minutes.",
    ),
) -> dict[str, Any]:
    now_utc = datetime.now(timezone.utc)
    eval_utc = _resolve_eval_time(at, now_utc)
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM parking_spot WHERE id = ?", (spot_id,)
        ).fetchone()
        all_rows = conn.execute("SELECT * FROM parking_spot").fetchall()
        signals = _load_driver_signals(conn, now_utc)
        change_rows = conn.execute(
            """
            SELECT id, field, old_value, new_value, changed_at, via_report_id
            FROM spot_change_log
            WHERE spot_id = ?
            ORDER BY changed_at DESC, id DESC
            LIMIT 20
            """,
            (spot_id,),
        ).fetchall()

    if row is None:
        raise HTTPException(status_code=404, detail="Parking spot not found")

    price_verified = bool(row["price_verified"])
    raw_price = str(row["price_text"])
    display_price = raw_price if price_verified else "Not confirmed"
    distance_m = walking_distance_metres(
        lat, lng, float(row["lat"]), float(row["lng"])
    )
    status_key = str(row["status"])
    max_stay = (
        int(row["max_stay_minutes"])
        if row["max_stay_minutes"] is not None
        else None
    )

    spot_item: dict[str, Any] = {
        "id": int(row["id"]),
        "name": str(row["name"]),
        "lat": float(row["lat"]),
        "lng": float(row["lng"]),
        "locality": str(row["locality"]),
        "permission_status": str(row["permission_status"]),
        "allowed_vehicles": str(row["allowed_vehicles"]),
        "capacity_estimate": int(row["capacity_estimate"]),
        "rules": str(row["rules"]),
        "price_text": display_price,
        "price_verified": price_verified,
        "status": status_key,
        "status_label": STATUS_LABELS.get(status_key, "Status unconfirmed"),
        "source": str(row["source"]),
        "last_checked_at": str(row["last_checked_at"]),
        "is_demo": bool(row["is_demo"]),
        "needs_manual_check": bool(row["needs_manual_check"]),
        "photo_url": row["photo_url"],
        "access_confirmed": bool(row["access_confirmed"]),
        "rules_read_on_site": bool(row["rules_read_on_site"]),
        "max_stay_minutes": max_stay,
        "entry_hint": row["entry_hint"],
        "entry_photo_url": row["entry_photo_url"],
        "partner_token": row["partner_token"],
        "walking_distance_m": distance_m,
        "walking_time_min": max(1, int(round(distance_m / 75.0))),
    }
    _enrich_spot(spot_item, signals, now_utc, include_rules=True, eval_utc=eval_utc)
    spot_item["change_log"] = [
        {
            "id": int(ch["id"]),
            "field": str(ch["field"]),
            "old_value": str(ch["old_value"]),
            "new_value": str(ch["new_value"]),
            "changed_at": str(ch["changed_at"]),
            "via_report_id": int(ch["via_report_id"])
            if ch["via_report_id"] is not None
            else None,
        }
        for ch in change_rows
    ]

    # Smart alternate when this lane is reported_full or restricted_now
    alternate_spot: dict[str, Any] | None = None
    if (
        spot_item["status"] == "reported_full"
        or spot_item["rule_state_kind"] == "restricted_now"
    ):
        spot_vehicles = set(str(row["allowed_vehicles"]).upper().split("/"))
        candidates: list[tuple[float, int, dict[str, Any]]] = []
        for other in all_rows:
            oid = int(other["id"])
            if oid == spot_id:
                continue
            perm = str(other["permission_status"])
            if perm not in PERMISSION_SCORES:
                continue
            other_max_stay = (
                int(other["max_stay_minutes"])
                if other["max_stay_minutes"] is not None
                else None
            )
            if not allows_stay_length(other_max_stay, stay_minutes):
                continue
            other_vehicles = set(str(other["allowed_vehicles"]).upper().split("/"))
            if not (spot_vehicles & other_vehicles):
                continue
            active_cnt = len(signals.get("active_occupancy", {}).get(oid, []))
            o_status = "reported_full" if active_cnt > 0 else str(other["status"])
            if o_status == "reported_full":
                continue
            o_rule = compute_rule_state(signals["rules"].get(oid, []), eval_utc)
            if o_rule["rule_state_kind"] == "restricted_now":
                continue
            o_dist = walking_distance_metres(
                lat, lng, float(other["lat"]), float(other["lng"])
            )
            dist_score = 1.0 / (1.0 + o_dist / 300.0)
            age_hr = max(
                0.0,
                (now_utc - parse_utc_iso(str(other["last_checked_at"]))).total_seconds()
                / 3600.0,
            )
            fresh_score = math.pow(0.5, age_hr / FRESHNESS_HALF_LIFE_HOURS)
            score = (
                0.45 * dist_score
                + 0.30 * PERMISSION_SCORES[perm]
                + 0.25 * fresh_score
            )
            candidates.append(
                (
                    score,
                    o_dist,
                    {
                        "id": oid,
                        "name": str(other["name"]),
                        "walking_distance_m": o_dist,
                        "walking_time_min": max(1, int(round(o_dist / 75.0))),
                        "status": o_status,
                        "status_label": STATUS_LABELS.get(
                            o_status, "Status unconfirmed"
                        ),
                        "rule_state": o_rule["rule_state"],
                        "rule_state_kind": o_rule["rule_state_kind"],
                        "is_demo": bool(other["is_demo"]),
                        "why_recommended": _build_why_recommended(
                            permission_status=perm,
                            distance_m=o_dist,
                            last_checked_iso=str(other["last_checked_at"]),
                            status_key=o_status,
                            now_utc=now_utc,
                        ),
                    },
                )
            )
        if candidates:
            candidates.sort(key=lambda c: (-c[0], c[1]))
            alternate_spot = candidates[0][2]

    spot_item["alternate_spot"] = alternate_spot

    return {
        "origin": {
            "name": DEFAULT_STOP_NAME,
            "lat": lat,
            "lng": lng,
        },
        "demo_data": True,
        "spot": spot_item,
    }


def _parse_utc_iso(ts: str) -> datetime:
    normalized = ts.replace("Z", "+00:00")
    dt = datetime.fromisoformat(normalized)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _format_relative_age(last_checked_iso: str, now_utc: datetime) -> str:
    checked_dt = _parse_utc_iso(last_checked_iso)
    diff_sec = max(0, int((now_utc - checked_dt).total_seconds()))
    diff_min = diff_sec // 60
    if diff_min < 1:
        return "just now"
    if diff_min < 60:
        return f"{diff_min} min ago"
    diff_hr = diff_min // 60
    if diff_hr < 24:
        return "1 hr ago" if diff_hr == 1 else f"{diff_hr} hr ago"
    diff_days = diff_hr // 24
    return "1 day ago" if diff_days == 1 else f"{diff_days} days ago"


def _build_why_recommended(
    permission_status: str,
    distance_m: int,
    last_checked_iso: str,
    status_key: str,
    now_utc: datetime,
) -> str:
    if permission_status == "public_no_permit":
        perm_phrase = "Public lane"
    else:
        perm_phrase = "Private lane (permission unconfirmed)"

    age_phrase = _format_relative_age(last_checked_iso, now_utc)
    base = f"{perm_phrase}, {distance_m} m away, checked {age_phrase}"
    if status_key == "reported_full":
        return f"{base} (last reported full)"
    return base


@app.get("/api/recommendations")
def get_recommendations(
    lat: float = Query(
        default=DEFAULT_STOP_LAT,
        description="Origin latitude for recommendation distance scoring.",
    ),
    lng: float = Query(
        default=DEFAULT_STOP_LNG,
        description="Origin longitude for recommendation distance scoring.",
    ),
    vehicle: str = Query(
        default="4W",
        description="Selected vehicle type: 2W or 4W.",
    ),
    at: str | None = Query(
        default=None,
        description="Planned arrival time (ISO timestamp or HH:MM Nagpur IST).",
    ),
    stay_minutes: int | None = Query(
        default=None,
        ge=15,
        le=720,
        description="Planned stay length in minutes.",
    ),
) -> dict[str, Any]:
    vehicle_key = vehicle.strip().upper()
    if vehicle_key not in ("2W", "4W"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vehicle must be '2W' or '4W'.",
        )

    now_utc = datetime.now(timezone.utc)
    eval_utc = _resolve_eval_time(at, now_utc)

    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM parking_spot").fetchall()
        signals = _load_driver_signals(conn, now_utc)

    scored_spots: list[dict[str, Any]] = []
    for row in rows:
        permission_status = str(row["permission_status"])
        # Exclude restricted lanes from recommendations
        if permission_status not in PERMISSION_SCORES:
            continue

        # Exclude spots that don't allow the selected vehicle
        allowed_raw = str(row["allowed_vehicles"]).upper()
        allowed_parts = allowed_raw.split("/")
        if vehicle_key not in allowed_parts:
            continue

        # Exclude lanes whose posted time limit is shorter than requested stay
        max_stay = (
            int(row["max_stay_minutes"])
            if row["max_stay_minutes"] is not None
            else None
        )
        if not allows_stay_length(max_stay, stay_minutes):
            continue

        distance_m = walking_distance_metres(
            lat, lng, float(row["lat"]), float(row["lng"])
        )
        # Smooth distance score in (0, 1]
        distance_score = 1.0 / (1.0 + (distance_m / 300.0))

        permission_score = PERMISSION_SCORES[permission_status]

        # Dedicated fit scores 1.0; shared 2W/4W fit scores 0.85
        vehicle_fit = 1.0 if allowed_raw == vehicle_key else 0.85

        # Exponential decay on age since last_checked_at (half-life = 48 hours / 2 days)
        checked_dt = _parse_utc_iso(str(row["last_checked_at"]))
        age_hours = max(0.0, (now_utc - checked_dt).total_seconds() / 3600.0)
        freshness_score = math.pow(0.5, age_hours / FRESHNESS_HALF_LIFE_HOURS)

        base_score = (
            0.35 * distance_score
            + 0.25 * permission_score
            + 0.20 * vehicle_fit
            + 0.20 * freshness_score
        )

        status_key = str(row["status"])
        spot_active_count = len(signals.get("active_occupancy", {}).get(int(row["id"]), []))
        effective_status = "reported_full" if spot_active_count > 0 else status_key
        # reported_full / occupied spots rank lower but are not hidden
        final_score = (
            base_score * REPORTED_FULL_MULTIPLIER
            if effective_status == "reported_full"
            else base_score
        )

        price_verified = bool(row["price_verified"])
        raw_price = str(row["price_text"])
        display_price = raw_price if price_verified else "Not confirmed"

        rule_info = compute_rule_state(
            signals["rules"].get(int(row["id"]), []), eval_utc
        )
        # restricted_now spots rank lower but are not hidden
        if rule_info["rule_state_kind"] == "restricted_now":
            final_score *= RESTRICTED_NOW_MULTIPLIER

        why_line = _build_why_recommended(
            permission_status=permission_status,
            distance_m=distance_m,
            last_checked_iso=str(row["last_checked_at"]),
            status_key=effective_status,
            now_utc=now_utc,
        )
        if rule_info["rule_state_kind"] == "restricted_now":
            why_line += " · time restriction listed right now"
        elif rule_info["rule_state_kind"] == "restriction_soon":
            why_line += f" · restriction starts in {rule_info['rule_minutes_until']} min"

        scored_spots.append(
            {
                "id": int(row["id"]),
                "name": str(row["name"]),
                "lat": float(row["lat"]),
                "lng": float(row["lng"]),
                "locality": str(row["locality"]),
                "permission_status": permission_status,
                "allowed_vehicles": str(row["allowed_vehicles"]),
                "capacity_estimate": int(row["capacity_estimate"]),
                "rules": str(row["rules"]),
                "price_text": display_price,
                "price_verified": price_verified,
                "status": status_key,
                "status_label": STATUS_LABELS.get(status_key, "Status unconfirmed"),
                "source": str(row["source"]),
                "last_checked_at": str(row["last_checked_at"]),
                "is_demo": bool(row["is_demo"]),
                "needs_manual_check": bool(row["needs_manual_check"]),
                "max_stay_minutes": max_stay,
                "entry_hint": row["entry_hint"],
                "entry_photo_url": row["entry_photo_url"],
                "partner_token": row["partner_token"],
                "walking_distance_m": distance_m,
                "walking_time_min": max(1, int(round(distance_m / 75.0))),
                "score": round(final_score, 4),
                "why_recommended": why_line,
            }
        )
        _enrich_spot(scored_spots[-1], signals, now_utc, eval_utc=eval_utc)

    scored_spots.sort(
        key=lambda item: (-float(item["score"]), int(item["walking_distance_m"]))
    )
    top_three = scored_spots[:3]

    return {
        "origin": {
            "name": DEFAULT_STOP_NAME,
            "lat": lat,
            "lng": lng,
        },
        "vehicle": vehicle_key,
        "demo_data": True,
        "count": len(top_three),
        "recommendations": top_three,
    }


@app.post("/api/reports", status_code=status.HTTP_201_CREATED)
def create_report(payload: CreateReportRequest) -> dict[str, Any]:
    device_id = payload.device_id.strip()
    if len(device_id) < 4:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A valid anonymous device ID is required.",
        )

    if payload.type == "add_tag" and not payload.proposed_tag:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please choose a tag to propose.",
        )

    now_utc = datetime.now(timezone.utc).replace(microsecond=0)

    with get_connection() as conn:
        spot_row = conn.execute(
            "SELECT id, name FROM parking_spot WHERE id = ?",
            (payload.spot_id,),
        ).fetchone()
        if spot_row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Parking spot not found.",
            )

        # Rate limit: 1 report per device_id per spot_id per 10 minutes
        recent_row = conn.execute(
            """
            SELECT created_at FROM report
            WHERE spot_id = ? AND device_id = ?
            ORDER BY created_at DESC
            LIMIT 1
            """,
            (payload.spot_id, device_id),
        ).fetchone()

        if recent_row is not None:
            last_time = _parse_utc_iso(str(recent_row["created_at"]))
            elapsed = now_utc - last_time
            if elapsed < RATE_LIMIT_WINDOW:
                remaining_sec = int((RATE_LIMIT_WINDOW - elapsed).total_seconds())
                wait_min = max(1, (remaining_sec + 59) // 60)
                minute_word = "minute" if wait_min == 1 else "minutes"
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=(
                        f"Please wait 10 minutes before reporting this lane again "
                        f"(about {wait_min} {minute_word} remaining)."
                    ),
                )

        created_at_iso = now_utc.isoformat().replace("+00:00", "Z")
        clean_note = payload.note.strip() if payload.note else None
        cursor = conn.execute(
            """
            INSERT INTO report (spot_id, type, device_id, created_at, review_status, proposed_tag, note)
            VALUES (?, ?, ?, ?, 'pending', ?, ?)
            """,
            (
                payload.spot_id,
                payload.type,
                device_id,
                created_at_iso,
                payload.proposed_tag,
                clean_note,
            ),
        )
        conn.commit()
        report_id = int(cursor.lastrowid)

    # Note: parking_spot is intentionally NOT modified here.
    # Reports stay in 'pending' until manually reviewed.
    type_label = (
        f"Add tag: {ALLOWED_TAGS.get(payload.proposed_tag, payload.proposed_tag)}"
        if payload.type == "add_tag" and payload.proposed_tag
        else REPORT_TYPE_LABELS[payload.type]
    )
    return {
        "demo_data": True,
        "message": (
            "Your report is queued for review. "
            "This parking listing stays unchanged until it is reviewed."
        ),
        "report": {
            "id": report_id,
            "spot_id": int(spot_row["id"]),
            "spot_name": str(spot_row["name"]),
            "type": payload.type,
            "type_label": type_label,
            "proposed_tag": payload.proposed_tag,
            "note": clean_note,
            "device_id": device_id,
            "created_at": created_at_iso,
            "review_status": "pending",
        },
    }


@app.get("/api/admin/reports", dependencies=[Depends(require_admin_token)])
def list_admin_reports(
    review_status: Literal["pending", "approved", "rejected", "all"] = Query(
        default="all",
        description="Filter reports by review_status (default: all).",
    ),
) -> dict[str, Any]:
    with get_connection() as conn:
        base_sql = """
            SELECT
                r.id,
                r.spot_id,
                r.type,
                r.device_id,
                r.created_at,
                r.review_status,
                r.proposed_tag,
                r.note,
                s.name AS spot_name,
                s.status AS spot_status,
                s.needs_manual_check AS spot_needs_manual_check
            FROM report r
            JOIN parking_spot s ON s.id = r.spot_id
        """
        params: tuple[Any, ...] = ()
        if review_status != "all":
            base_sql += " WHERE r.review_status = ?"
            params = (review_status,)

        base_sql += """
            ORDER BY
                CASE WHEN r.review_status = 'pending' THEN 0 ELSE 1 END ASC,
                r.created_at DESC,
                r.id DESC
        """
        rows = conn.execute(base_sql, params).fetchall()

    reports = [
        {
            "id": int(row["id"]),
            "spot_id": int(row["spot_id"]),
            "spot_name": str(row["spot_name"]),
            "spot_status": str(row["spot_status"]),
            "spot_status_label": STATUS_LABELS.get(
                str(row["spot_status"]), "Status unconfirmed"
            ),
            "spot_needs_manual_check": bool(row["spot_needs_manual_check"]),
            "type": str(row["type"]),
            "type_label": (
                f"Add tag: {ALLOWED_TAGS.get(str(row['proposed_tag']), str(row['proposed_tag']))}"
                if str(row["type"]) == "add_tag" and row["proposed_tag"]
                else REPORT_TYPE_LABELS.get(str(row["type"]), str(row["type"]))
            ),
            "proposed_tag": row["proposed_tag"],
            "note": row["note"],
            "device_id": str(row["device_id"]),
            "created_at": str(row["created_at"]),
            "review_status": str(row["review_status"]),
        }
        for row in rows
    ]

    pending_count = sum(1 for item in reports if item["review_status"] == "pending")

    return {
        "demo_data": True,
        "count": len(reports),
        "pending_count": pending_count,
        "reports": reports,
    }


@app.patch("/api/admin/reports/{report_id}", dependencies=[Depends(require_admin_token)])
def review_admin_report(
    report_id: int, payload: ReviewReportRequest
) -> dict[str, Any]:
    now_utc = datetime.now(timezone.utc).replace(microsecond=0)
    now_iso = now_utc.isoformat().replace("+00:00", "Z")

    with get_connection() as conn:
        row = conn.execute(
            """
            SELECT
                r.id,
                r.spot_id,
                r.type,
                r.device_id,
                r.created_at,
                r.review_status,
                r.proposed_tag,
                r.note,
                s.name AS spot_name,
                s.status AS spot_status,
                s.needs_manual_check AS spot_needs_manual_check
            FROM report r
            JOIN parking_spot s ON s.id = r.spot_id
            WHERE r.id = ?
            """,
            (report_id,),
        ).fetchone()

        if row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Report not found.",
            )

        if str(row["review_status"]) != "pending":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Report #{report_id} has already been {row['review_status']}.",
            )

        new_review_status = "approved" if payload.action == "approve" else "rejected"
        conn.execute(
            "UPDATE report SET review_status = ? WHERE id = ?",
            (new_review_status, report_id),
        )

        spot_id = int(row["spot_id"])
        report_type = str(row["type"])
        spot_name = str(row["spot_name"])
        new_spot_status = str(row["spot_status"])
        flagged_manual_check = bool(row["spot_needs_manual_check"])
        status_changed = False

        if payload.action == "approve":
            old_spot_status = str(row["spot_status"])
            if report_type == "full":
                new_spot_status = "reported_full"
                status_changed = True
                conn.execute(
                    """
                    UPDATE parking_spot
                    SET status = ?, last_checked_at = ?
                    WHERE id = ?
                    """,
                    (new_spot_status, now_iso, spot_id),
                )
                _record_change(
                    conn, spot_id, "status", old_spot_status, new_spot_status, report_id
                )
                outcome_message = (
                    f"Approved report #{report_id}. {spot_name} is now marked "
                    f"'Reported full' and its last-checked time was updated."
                )
            elif report_type == "open":
                new_spot_status = "reported_open"
                status_changed = True
                conn.execute(
                    """
                    UPDATE parking_spot
                    SET status = ?, last_checked_at = ?
                    WHERE id = ?
                    """,
                    (new_spot_status, now_iso, spot_id),
                )
                _record_change(
                    conn, spot_id, "status", old_spot_status, new_spot_status, report_id
                )
                outcome_message = (
                    f"Approved report #{report_id}. {spot_name} is now marked "
                    f"'Reported open' and its last-checked time was updated."
                )
            elif report_type == "add_tag" and row["proposed_tag"]:
                tag_key = str(row["proposed_tag"])
                tag_label = ALLOWED_TAGS.get(tag_key, tag_key)
                conn.execute(
                    """
                    INSERT INTO spot_tag (spot_id, tag, source, created_at)
                    VALUES (?, ?, 'Community report', ?)
                    """,
                    (spot_id, tag_key, now_iso),
                )
                _record_change(conn, spot_id, "tag", "", tag_label, report_id)
                outcome_message = (
                    f"Approved report #{report_id}. Added tag '{tag_label}' to {spot_name}."
                )
            else:
                flagged_manual_check = True
                conn.execute(
                    """
                    UPDATE parking_spot
                    SET needs_manual_check = 1
                    WHERE id = ?
                    """,
                    (spot_id,),
                )
                outcome_message = (
                    f"Approved report #{report_id}. Marked reviewed and flagged "
                    f"{spot_name} for a manual details check (status unchanged)."
                )
        else:
            outcome_message = (
                f"Rejected report #{report_id}. No changes were made to {spot_name}."
            )

        _log_audit(
            conn,
            action="report_approved" if payload.action == "approve" else "report_rejected",
            target=f"report:#{report_id} -> spot:#{spot_id} ({spot_name})",
            details=f"type={report_type}; status_changed={status_changed}; flagged_manual_check={flagged_manual_check}",
        )

        conn.commit()

    return {
        "demo_data": True,
        "message": outcome_message,
        "report": {
            "id": report_id,
            "spot_id": spot_id,
            "spot_name": spot_name,
            "spot_status": new_spot_status,
            "spot_status_label": STATUS_LABELS.get(
                new_spot_status, "Status unconfirmed"
            ),
            "spot_needs_manual_check": flagged_manual_check,
            "type": report_type,
            "type_label": REPORT_TYPE_LABELS.get(report_type, report_type),
            "device_id": str(row["device_id"]),
            "created_at": str(row["created_at"]),
            "review_status": new_review_status,
        },
        "spot_updated": {
            "status_changed": status_changed,
            "flagged_for_manual_check": flagged_manual_check,
            "new_spot_status": new_spot_status,
        },
    }


@app.get("/api/admin/stats", dependencies=[Depends(require_admin_token)])
def get_admin_stats() -> dict[str, Any]:
    now_utc = datetime.now(timezone.utc)
    three_days = timedelta(days=3)

    with get_connection() as conn:
        spots = conn.execute(
            "SELECT capacity_estimate, last_checked_at, needs_manual_check FROM parking_spot"
        ).fetchall()
        pending_reports = int(
            conn.execute(
                "SELECT COUNT(*) FROM report WHERE review_status = 'pending'"
            ).fetchone()[0]
        )

    total_spots = len(spots)
    total_estimated_capacity = sum(int(row["capacity_estimate"]) for row in spots)
    stale_spots_over_3_days = sum(
        1
        for row in spots
        if (now_utc - _parse_utc_iso(str(row["last_checked_at"]))) > three_days
    )
    manual_check_flagged = sum(1 for row in spots if bool(row["needs_manual_check"]))

    return {
        "demo_data": True,
        "total_spots": total_spots,
        "total_estimated_capacity": total_estimated_capacity,
        "pending_reports": pending_reports,
        "stale_spots_over_3_days": stale_spots_over_3_days,
        "manual_check_flagged_spots": manual_check_flagged,
    }


@app.get("/api/reports/mine")
def get_my_reports(
    device_id: str = Query(
        ...,
        min_length=4,
        max_length=128,
        description="Anonymous browser device ID.",
    ),
) -> dict[str, Any]:
    clean_device = device_id.strip()
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT
                r.id,
                r.spot_id,
                r.type,
                r.proposed_tag,
                r.note,
                r.created_at,
                r.review_status,
                s.name AS spot_name
            FROM report r
            JOIN parking_spot s ON s.id = r.spot_id
            WHERE r.device_id = ?
            ORDER BY r.created_at DESC, r.id DESC
            """,
            (clean_device,),
        ).fetchall()
        sug_rows = conn.execute(
            """
            SELECT id, landmark, vehicle_type, created_at, review_status
            FROM lane_suggestion
            WHERE device_id = ?
            ORDER BY created_at DESC, id DESC
            """,
            (clean_device,),
        ).fetchall()

    items = [
        {
            "id": int(row["id"]),
            "spot_id": int(row["spot_id"]),
            "spot_name": str(row["spot_name"]),
            "type": str(row["type"]),
            "type_label": (
                f"Add tag: {ALLOWED_TAGS.get(str(row['proposed_tag']), str(row['proposed_tag']))}"
                if str(row["type"]) == "add_tag" and row["proposed_tag"]
                else REPORT_TYPE_LABELS.get(str(row["type"]), str(row["type"]))
            ),
            "created_at": str(row["created_at"]),
            "review_status": str(row["review_status"]),
            "review_status_label": MY_REPORT_STATUS_LABELS.get(
                str(row["review_status"]), "In review"
            ),
        }
        for row in rows
    ]

    suggestions = [
        {
            "id": int(sr["id"]),
            "landmark": str(sr["landmark"]),
            "vehicle_type": str(sr["vehicle_type"]),
            "created_at": str(sr["created_at"]),
            "review_status": str(sr["review_status"]),
            "review_status_label": MY_REPORT_STATUS_LABELS.get(
                str(sr["review_status"]), "In review"
            ),
        }
        for sr in sug_rows
    ]
    approved_suggestions = sum(
        1 for s in suggestions if s["review_status"] == "approved"
    )

    return {
        "demo_data": True,
        "count": len(items),
        "reports": items,
        "suggestions": suggestions,
        "approved_suggestions_count": approved_suggestions,
        "scout_badge": compute_scout_badge(approved_suggestions),
    }


@app.post("/api/suggestions", status_code=status.HTTP_201_CREATED)
def create_lane_suggestion(payload: CreateSuggestionRequest) -> dict[str, Any]:
    landmark = payload.landmark.strip()
    rules = payload.rules.strip()
    device_id = payload.device_id.strip()
    photo_name = payload.photo_name.strip() if payload.photo_name else None

    if len(landmark) < 3:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a short lane landmark (at least 3 characters).",
        )

    now_iso = (
        datetime.now(timezone.utc)
        .replace(microsecond=0)
        .isoformat()
        .replace("+00:00", "Z")
    )

    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO lane_suggestion (
                landmark, vehicle_type, rules, photo_name, device_id, created_at, review_status
            ) VALUES (?, ?, ?, ?, ?, ?, 'pending')
            """,
            (
                landmark,
                payload.vehicle_type,
                rules,
                photo_name,
                device_id,
                now_iso,
            ),
        )
        conn.commit()
        suggestion_id = int(cursor.lastrowid)

    # Suggestions never publish a spot automatically
    return {
        "demo_data": True,
        "message": "Your lane suggestion is queued for review. Goes to review, never published automatically.",
        "suggestion": {
            "id": suggestion_id,
            "landmark": landmark,
            "vehicle_type": payload.vehicle_type,
            "rules": rules,
            "photo_name": photo_name,
            "created_at": now_iso,
            "review_status": "pending",
        },
    }


# ---------------------------------------------------------------------------
# Driver features: landmarks, confirmations, outcomes
# ---------------------------------------------------------------------------
@app.get("/api/landmarks")
def list_landmarks() -> dict[str, Any]:
    return {
        "demo_data": True,
        "note": "Demo destination list with approximate positions.",
        "landmarks": DEMO_LANDMARKS,
    }


def _rate_limited(conn: Any, table: str, spot_id: int, device_id: str, now_utc: datetime) -> int | None:
    """Return remaining minutes if this device acted on this spot within 10 minutes."""
    row = conn.execute(
        f"SELECT created_at FROM {table} WHERE spot_id = ? AND device_id = ? "
        "ORDER BY created_at DESC LIMIT 1",
        (spot_id, device_id),
    ).fetchone()
    if row is None:
        return None
    elapsed = now_utc - parse_utc_iso(str(row["created_at"]))
    if elapsed < RATE_LIMIT_WINDOW:
        remaining = int((RATE_LIMIT_WINDOW - elapsed).total_seconds())
        return max(1, (remaining + 59) // 60)
    return None


@app.post("/api/confirmations", status_code=status.HTTP_201_CREATED)
def create_confirmation(payload: CreateConfirmationRequest) -> dict[str, Any]:
    device_id = payload.device_id.strip()
    now_utc = datetime.now(timezone.utc)

    with get_connection() as conn:
        spot_row = conn.execute(
            "SELECT id, name FROM parking_spot WHERE id = ?", (payload.spot_id,)
        ).fetchone()
        if spot_row is None:
            raise HTTPException(status_code=404, detail="Parking spot not found.")

        wait_min = _rate_limited(conn, "confirmation", payload.spot_id, device_id, now_utc)
        if wait_min is not None:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=(
                    "Please wait 10 minutes before confirming this lane again "
                    f"(about {wait_min} min remaining)."
                ),
            )

        created_at = _now_iso()
        cursor = conn.execute(
            "INSERT INTO confirmation (spot_id, device_id, kind, created_at) VALUES (?, ?, ?, ?)",
            (payload.spot_id, device_id, payload.kind, created_at),
        )
        conn.commit()
        signals = _load_driver_signals(conn, now_utc)
        spot_last_checked = conn.execute(
            "SELECT last_checked_at FROM parking_spot WHERE id = ?", (payload.spot_id,)
        ).fetchone()["last_checked_at"]

    confidence = compute_confidence(
        last_checked_at=parse_utc_iso(str(spot_last_checked)),
        confirmations=signals["confirmations"].get(payload.spot_id, []),
        reports=signals["reports"].get(payload.spot_id, []),
        now_utc=now_utc,
    )

    # Confirmations never change the spot's status; they only feed the confidence label.
    return {
        "demo_data": True,
        "message": (
            "Thanks — your confirmation was recorded."
            if payload.kind == "still_accurate"
            else "Thanks — please tell us what changed in the report form."
        ),
        "confirmation": {
            "id": int(cursor.lastrowid),
            "spot_id": payload.spot_id,
            "kind": payload.kind,
            "created_at": created_at,
        },
        **confidence,
    }


@app.post("/api/outcomes", status_code=status.HTTP_201_CREATED)
def create_outcome(payload: CreateOutcomeRequest) -> dict[str, Any]:
    device_id = payload.device_id.strip()
    with get_connection() as conn:
        spot_row = conn.execute(
            "SELECT id FROM parking_spot WHERE id = ?", (payload.spot_id,)
        ).fetchone()
        if spot_row is None:
            raise HTTPException(status_code=404, detail="Parking spot not found.")
        created_at = _now_iso()
        cursor = conn.execute(
            "INSERT INTO outcome (spot_id, outcome, device_id, created_at) VALUES (?, ?, ?, ?)",
            (payload.spot_id, payload.outcome, device_id, created_at),
        )
        conn.commit()

    return {
        "demo_data": True,
        "message": "Thanks — this helps us measure whether recommendations work.",
        "outcome": {
            "id": int(cursor.lastrowid),
            "spot_id": payload.spot_id,
            "outcome": payload.outcome,
            "created_at": created_at,
        },
    }


# ---------------------------------------------------------------------------
# Team & authority tools: field-check, QR, open data, demand map, audit log
# ---------------------------------------------------------------------------
@app.get("/api/admin/verify-token", dependencies=[Depends(require_admin_token)])
def verify_admin_token() -> dict[str, Any]:
    return {"ok": True, "demo_data": True}


def _save_resized_photo(raw_bytes: bytes, spot_label: str) -> str:
    if len(raw_bytes) > MAX_PHOTO_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Photo exceeds the 1 MB maximum file size.",
        )
    try:
        img = Image.open(io.BytesIO(raw_bytes))
        img.load()
    except (UnidentifiedImageError, OSError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is not a valid image.",
        )

    if img.mode not in ("RGB", "L"):
        img = img.convert("RGB")
    elif img.mode == "L":
        img = img.convert("RGB")

    img.thumbnail((MAX_PHOTO_DIMENSION, MAX_PHOTO_DIMENSION))
    ts = int(datetime.now(timezone.utc).timestamp())
    filename = f"spot_{spot_label}_{ts}.jpg"
    dest = UPLOADS_DIR / filename
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    # Saving fresh JPEG also strips EXIF metadata
    img.save(dest, format="JPEG", quality=82, optimize=True)
    return f"/uploads/{filename}"


@app.post(
    "/api/admin/field-check",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin_token)],
)
async def submit_field_check(
    spot_id: int | None = Form(default=None),
    name: str = Form(..., min_length=3, max_length=160),
    lat: float = Form(...),
    lng: float = Form(...),
    locality: str = Form(default="Dharampeth"),
    permission_status: Literal[
        "public_no_permit", "private_permission_unconfirmed", "restricted"
    ] = Form(...),
    allowed_vehicles: Literal["2W", "4W", "2W/4W"] = Form(...),
    capacity_estimate: int = Form(..., ge=1, le=500),
    rules: str = Form(..., min_length=2, max_length=600),
    price_text: str = Form(default="Not confirmed", max_length=80),
    price_verified: bool = Form(default=False),
    spot_status: Literal["reported_open", "reported_full", "unconfirmed"] = Form(
        default="reported_open"
    ),
    access_confirmed: bool = Form(default=False),
    rules_read_on_site: bool = Form(default=False),
    checker_initials: str = Form(...),
    max_stay_minutes: int | None = Form(default=None),
    entry_hint: str | None = Form(default=None),
    photo: UploadFile | None = File(default=None),
    entry_photo: UploadFile | None = File(default=None),
) -> dict[str, Any]:
    clean_initials = checker_initials.strip().upper()
    if not INITIALS_RE.match(clean_initials):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Use checker initials only (1–4 letters, no spaces or full names).",
        )

    photo_url: str | None = None
    if photo is not None and photo.filename:
        raw_bytes = await photo.read(MAX_PHOTO_BYTES + 1)
        photo_url = _save_resized_photo(
            raw_bytes, str(spot_id) if spot_id else "new"
        )

    entry_photo_url: str | None = None
    if entry_photo is not None and entry_photo.filename:
        raw_entry = await entry_photo.read(MAX_PHOTO_BYTES + 1)
        entry_photo_url = _save_resized_photo(
            raw_entry, f"entry_{spot_id}" if spot_id else "entry_new"
        )

    now_iso = _now_iso()
    clean_name = name.strip()
    clean_locality = locality.strip() or "Dharampeth"
    clean_rules = rules.strip()
    clean_price = price_text.strip() if price_verified and price_text.strip() else "Not confirmed"
    clean_entry_hint = entry_hint.strip() if entry_hint and entry_hint.strip() else None

    with get_connection() as conn:
        if spot_id is not None:
            existing = conn.execute(
                "SELECT * FROM parking_spot WHERE id = ?", (spot_id,)
            ).fetchone()
            if existing is None:
                raise HTTPException(status_code=404, detail="Parking spot not found.")

            final_photo_url = photo_url or existing["photo_url"]
            final_entry_photo = entry_photo_url or existing["entry_photo_url"]
            final_entry_hint = (
                clean_entry_hint
                if clean_entry_hint is not None
                else existing["entry_hint"]
            )
            final_max_stay = (
                max_stay_minutes
                if max_stay_minutes is not None
                else existing["max_stay_minutes"]
            )
            conn.execute(
                """
                UPDATE parking_spot
                SET name = ?,
                    lat = ?,
                    lng = ?,
                    locality = ?,
                    permission_status = ?,
                    allowed_vehicles = ?,
                    capacity_estimate = ?,
                    rules = ?,
                    price_text = ?,
                    price_verified = ?,
                    status = ?,
                    source = 'Field check by team',
                    last_checked_at = ?,
                    is_demo = 0,
                    needs_manual_check = 0,
                    photo_url = ?,
                    checker_initials = ?,
                    access_confirmed = ?,
                    rules_read_on_site = ?,
                    max_stay_minutes = ?,
                    entry_hint = ?,
                    entry_photo_url = ?
                WHERE id = ?
                """,
                (
                    clean_name,
                    lat,
                    lng,
                    clean_locality,
                    permission_status,
                    allowed_vehicles,
                    capacity_estimate,
                    clean_rules,
                    clean_price,
                    1 if price_verified else 0,
                    spot_status,
                    now_iso,
                    final_photo_url,
                    clean_initials,
                    1 if access_confirmed else 0,
                    1 if rules_read_on_site else 0,
                    final_max_stay,
                    final_entry_hint,
                    final_entry_photo,
                    spot_id,
                ),
            )
            _record_change(conn, spot_id, "rules", existing["rules"], clean_rules)
            _record_change(conn, spot_id, "status", existing["status"], spot_status)
            _record_change(conn, spot_id, "price_text", existing["price_text"], clean_price)
            _record_change(conn, spot_id, "entry_hint", existing["entry_hint"], final_entry_hint)
            saved_id = spot_id
            action_name = "field_check_update"
        else:
            cursor = conn.execute(
                """
                INSERT INTO parking_spot (
                    name, lat, lng, locality, permission_status,
                    allowed_vehicles, capacity_estimate, rules,
                    price_text, price_verified, status, source,
                    last_checked_at, is_demo, needs_manual_check,
                    photo_url, checker_initials, access_confirmed, rules_read_on_site,
                    max_stay_minutes, entry_hint, entry_photo_url
                ) VALUES (
                    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Field check by team',
                    ?, 0, 0, ?, ?, ?, ?, ?, ?, ?
                )
                """,
                (
                    clean_name,
                    lat,
                    lng,
                    clean_locality,
                    permission_status,
                    allowed_vehicles,
                    capacity_estimate,
                    clean_rules,
                    clean_price,
                    1 if price_verified else 0,
                    spot_status,
                    now_iso,
                    photo_url,
                    clean_initials,
                    1 if access_confirmed else 0,
                    1 if rules_read_on_site else 0,
                    max_stay_minutes,
                    clean_entry_hint,
                    entry_photo_url,
                ),
            )
            saved_id = int(cursor.lastrowid)
            conn.execute(
                "UPDATE parking_spot SET partner_token = ? WHERE id = ?",
                (f"partner-lane-{saved_id}", saved_id),
            )
            action_name = "field_check_create"

        _log_audit(
            conn,
            action=action_name,
            target=f"spot:#{saved_id} ({clean_name})",
            details=(
                f"initials={clean_initials}; access_confirmed={access_confirmed}; "
                f"rules_read_on_site={rules_read_on_site}; is_demo=false"
            ),
        )
        conn.commit()

    return {
        "ok": True,
        "action": action_name,
        "message": (
            f"Field check saved for {clean_name}. Source set to 'Field check by team', "
            f"last checked updated, and demo flag cleared."
        ),
        "spot_id": saved_id,
        "photo_url": photo_url,
        "last_checked_at": now_iso,
        "is_demo": False,
    }


@app.get("/api/spots/{spot_id}/qr.png")
def get_spot_qr_png(
    spot_id: int,
    base_url: str | None = Query(default=None),
) -> Response:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT id FROM parking_spot WHERE id = ?", (spot_id,)
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Parking spot not found.")

    frontend_origin = (
        base_url.rstrip("/")
        if base_url and base_url.startswith(("http://", "https://"))
        else os.environ.get("PARKEASE_FRONTEND_URL", DEFAULT_FRONTEND_URL).rstrip("/")
    )
    target_url = f"{frontend_origin}/spot/{spot_id}"

    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=8,
        border=3,
    )
    qr.add_data(target_url)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#1F4D36", back_color="#FFFFFF")

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return Response(
        content=buf.getvalue(),
        media_type="image/png",
        headers={"Cache-Control": "public, max-age=300"},
    )


def _public_export_rows() -> list[dict[str, Any]]:
    """
    Build privacy-safe public rows for CSV and GeoJSON open-data exports.
    Strictly excludes device_id, checker_initials, and any personal information.
    """
    now_utc = datetime.now(timezone.utc)
    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM parking_spot ORDER BY id ASC").fetchall()

    exported: list[dict[str, Any]] = []
    for row in rows:
        price_verified = bool(row["price_verified"])
        display_price = str(row["price_text"]) if price_verified else "Not confirmed"
        checked_dt = parse_utc_iso(str(row["last_checked_at"]))
        freshness = compute_freshness_tier(checked_dt, str(row["source"]), now_utc)
        status_key = str(row["status"])
        exported.append(
            {
                "id": int(row["id"]),
                "name": str(row["name"]),
                "lat": float(row["lat"]),
                "lng": float(row["lng"]),
                "locality": str(row["locality"]),
                "permission_status": str(row["permission_status"]),
                "allowed_vehicles": str(row["allowed_vehicles"]),
                "capacity_estimate": int(row["capacity_estimate"]),
                "rules": str(row["rules"]),
                "price_text": display_price,
                "price_verified": price_verified,
                "status": status_key,
                "status_label": STATUS_LABELS.get(status_key, "Status unconfirmed"),
                "source": str(row["source"]),
                "last_checked_at": str(row["last_checked_at"]),
                "freshness_tier": freshness["freshness_tier"],
                "freshness_label": freshness["freshness_label"],
                "is_demo": bool(row["is_demo"]),
            }
        )
    return exported


EXPORT_CSV_COLUMNS = [
    "id",
    "name",
    "lat",
    "lng",
    "locality",
    "permission_status",
    "allowed_vehicles",
    "capacity_estimate",
    "rules",
    "price_text",
    "price_verified",
    "status",
    "status_label",
    "source",
    "last_checked_at",
    "freshness_tier",
    "freshness_label",
    "is_demo",
]


@app.get("/api/export/spots.csv")
def export_spots_csv() -> Response:
    rows = _public_export_rows()
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=EXPORT_CSV_COLUMNS)
    writer.writeheader()
    for row in rows:
        writer.writerow(row)
    return Response(
        content=buf.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="parkease-dharampeth-spots.csv"'
        },
    )


@app.get("/api/export/spots.geojson")
def export_spots_geojson() -> Response:
    rows = _public_export_rows()
    features = [
        {
            "type": "Feature",
            "id": row["id"],
            "geometry": {
                "type": "Point",
                "coordinates": [row["lng"], row["lat"]],
            },
            "properties": {k: v for k, v in row.items() if k not in ("lat", "lng")},
        }
        for row in rows
    ]
    collection = {
        "type": "FeatureCollection",
        "metadata": {
            "source": "ParkEase Nagpur — Dharampeth pilot",
            "exported_at": _now_iso(),
            "contains_demo_data": any(r["is_demo"] for r in rows),
            "note": "Public parking spot reports only. Excludes device IDs and any personal data.",
        },
        "features": features,
    }
    return Response(
        content=json.dumps(collection, indent=2),
        media_type="application/geo+json; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="parkease-dharampeth-spots.geojson"'
        },
    )


@app.get("/api/admin/demand", dependencies=[Depends(require_admin_token)])
def get_admin_demand() -> dict[str, Any]:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT query, result_count, lat_rounded, lng_rounded, created_at
            FROM search_event
            ORDER BY created_at DESC
            """
        ).fetchall()

    # Heatmap points: searches with zero or few results (<= 2)
    point_buckets: dict[tuple[float, float], dict[str, Any]] = {}
    unmet_queries: dict[str, dict[str, Any]] = {}

    for row in rows:
        rc = int(row["result_count"])
        if rc > 2:
            continue
        lat_r = round(float(row["lat_rounded"]), 3)
        lng_r = round(float(row["lng_rounded"]), 3)
        q_raw = str(row["query"]).strip()
        q_label = q_raw if q_raw else "(filtered browse)"
        q_key = q_label.lower()
        ts = str(row["created_at"])

        p_key = (lat_r, lng_r)
        if p_key not in point_buckets:
            point_buckets[p_key] = {
                "lat": lat_r,
                "lng": lng_r,
                "search_count": 0,
                "zero_result_count": 0,
                "sample_queries": [],
            }
        pb = point_buckets[p_key]
        pb["search_count"] += 1
        if rc == 0:
            pb["zero_result_count"] += 1
        if q_label not in pb["sample_queries"] and len(pb["sample_queries"]) < 4:
            pb["sample_queries"].append(q_label)

        if q_key not in unmet_queries:
            unmet_queries[q_key] = {
                "query": q_label,
                "search_count": 0,
                "zero_result_count": 0,
                "total_results": 0,
                "last_searched_at": ts,
            }
        uq = unmet_queries[q_key]
        uq["search_count"] += 1
        uq["total_results"] += rc
        if rc == 0:
            uq["zero_result_count"] += 1
        if ts > uq["last_searched_at"]:
            uq["last_searched_at"] = ts

    heatmap_points = sorted(
        point_buckets.values(), key=lambda p: -int(p["search_count"])
    )
    top_unmet = [
        {
            "query": item["query"],
            "search_count": item["search_count"],
            "zero_result_count": item["zero_result_count"],
            "avg_results": round(item["total_results"] / item["search_count"], 1),
            "last_searched_at": item["last_searched_at"],
        }
        for item in sorted(
            unmet_queries.values(),
            key=lambda u: (-int(u["zero_result_count"]), -int(u["search_count"])),
        )
    ]

    return {
        "demo_data": True,
        "total_logged_searches": len(rows),
        "heatmap_points": heatmap_points,
        "top_unmet_searches": top_unmet,
    }


@app.get("/api/admin/audit-log", dependencies=[Depends(require_admin_token)])
def get_admin_audit_log(
    limit: int = Query(default=100, ge=1, le=500),
) -> dict[str, Any]:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT id, action, target, details, created_at
            FROM audit_log
            ORDER BY id DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()

    entries = [
        {
            "id": int(row["id"]),
            "action": str(row["action"]),
            "target": str(row["target"]),
            "details": str(row["details"]),
            "created_at": str(row["created_at"]),
        }
        for row in rows
    ]
    return {
        "demo_data": True,
        "count": len(entries),
        "entries": entries,
    }


# ---------------------------------------------------------------------------
# Shared occupancy endpoints (anonymous device_id, visible to everyone)
# ---------------------------------------------------------------------------
@app.post("/api/spots/{spot_id}/occupy")
def occupy_spot(spot_id: int, payload: OccupancyActionRequest) -> dict[str, Any]:
    device_id = payload.device_id.strip()
    now_iso = _now_iso()

    with get_connection() as conn:
        spot_row = conn.execute(
            "SELECT id, name FROM parking_spot WHERE id = ?", (spot_id,)
        ).fetchone()
        if spot_row is None:
            raise HTTPException(status_code=404, detail="Parking spot not found.")

        # A driver can only be actively parked in one spot at a time
        previous_rows = conn.execute(
            """
            SELECT DISTINCT spot_id FROM active_parking
            WHERE device_id = ? AND released_at IS NULL AND spot_id != ?
            """,
            (device_id, spot_id),
        ).fetchall()

        conn.execute(
            """
            UPDATE active_parking
            SET released_at = ?
            WHERE device_id = ? AND released_at IS NULL AND spot_id != ?
            """,
            (now_iso, device_id, spot_id),
        )

        # If a previously occupied spot now has 0 parked drivers, reopen its status
        for prev in previous_rows:
            prev_id = int(prev["spot_id"])
            still_parked = int(
                conn.execute(
                    "SELECT COUNT(*) FROM active_parking WHERE spot_id = ? AND released_at IS NULL",
                    (prev_id,),
                ).fetchone()[0]
            )
            if still_parked == 0:
                conn.execute(
                    "UPDATE parking_spot SET status = 'reported_open', last_checked_at = ? WHERE id = ?",
                    (now_iso, prev_id),
                )

        existing = conn.execute(
            """
            SELECT id FROM active_parking
            WHERE spot_id = ? AND device_id = ? AND released_at IS NULL
            """,
            (spot_id, device_id),
        ).fetchone()
        if existing is None:
            conn.execute(
                """
                INSERT INTO active_parking (spot_id, device_id, parked_at)
                VALUES (?, ?, ?)
                """,
                (spot_id, device_id, now_iso),
            )

        # Persist the updated status directly on the parking_spot record
        conn.execute(
            """
            UPDATE parking_spot
            SET status = 'reported_full', last_checked_at = ?
            WHERE id = ?
            """,
            (now_iso, spot_id),
        )
        conn.commit()

        count = int(
            conn.execute(
                "SELECT COUNT(*) FROM active_parking WHERE spot_id = ? AND released_at IS NULL",
                (spot_id,),
            ).fetchone()[0]
        )

    return {
        "ok": True,
        "spot_id": spot_id,
        "spot_name": str(spot_row["name"]),
        "is_occupied": True,
        "active_parked_count": count,
        "occupied_since": now_iso,
        "status": "reported_full",
        "status_label": STATUS_LABELS["reported_full"],
        "last_checked_at": now_iso,
        "message": f"{spot_row['name']} status updated to Reported full and shown as occupied to everyone.",
    }


@app.post("/api/spots/{spot_id}/release")
def release_spot(spot_id: int, payload: OccupancyActionRequest) -> dict[str, Any]:
    device_id = payload.device_id.strip()
    now_iso = _now_iso()

    with get_connection() as conn:
        spot_row = conn.execute(
            "SELECT id, name, status FROM parking_spot WHERE id = ?", (spot_id,)
        ).fetchone()
        if spot_row is None:
            raise HTTPException(status_code=404, detail="Parking spot not found.")

        conn.execute(
            """
            UPDATE active_parking
            SET released_at = ?
            WHERE spot_id = ? AND device_id = ? AND released_at IS NULL
            """,
            (now_iso, spot_id, device_id),
        )

        remaining = int(
            conn.execute(
                "SELECT COUNT(*) FROM active_parking WHERE spot_id = ? AND released_at IS NULL",
                (spot_id,),
            ).fetchone()[0]
        )

        # Persist updated spot status directly on parking_spot
        new_status = "reported_full" if remaining > 0 else "reported_open"
        conn.execute(
            """
            UPDATE parking_spot
            SET status = ?, last_checked_at = ?
            WHERE id = ?
            """,
            (new_status, now_iso, spot_id),
        )
        conn.commit()

    is_occupied = remaining > 0

    return {
        "ok": True,
        "spot_id": spot_id,
        "spot_name": str(spot_row["name"]),
        "is_occupied": is_occupied,
        "active_parked_count": remaining,
        "status": new_status,
        "status_label": STATUS_LABELS[new_status],
        "last_checked_at": now_iso,
        "message": f"{spot_row['name']} status updated to {STATUS_LABELS[new_status]}.",
    }


# ---------------------------------------------------------------------------
# Natural-language search parser (backend LLM with keyword fallback)
# ---------------------------------------------------------------------------
@app.post("/api/search/parse")
def parse_search(payload: ParseSearchRequest) -> dict[str, Any]:
    parsed, mode = parse_natural_search(payload.query)
    return {
        "demo_data": True,
        "parser_mode": mode,
        "filters": parsed.model_dump(),
    }


# ---------------------------------------------------------------------------
# Admin Notice Board (behind admin token)
# ---------------------------------------------------------------------------
@app.get("/api/admin/notices", dependencies=[Depends(require_admin_token)])
def list_admin_notices() -> dict[str, Any]:
    now_utc = datetime.now(timezone.utc)
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM notice ORDER BY created_at DESC, id DESC"
        ).fetchall()

    items = []
    for row in rows:
        try:
            affected = json.loads(str(row["affected_spot_ids"]))
        except json.JSONDecodeError:
            affected = []
        starts = parse_utc_iso(str(row["starts_at"]))
        ends = parse_utc_iso(str(row["ends_at"]))
        items.append(
            {
                "id": int(row["id"]),
                "title": str(row["title"]),
                "body": str(row["body"]),
                "affected_spot_ids": [int(x) for x in affected if str(x).isdigit()],
                "starts_at": str(row["starts_at"]),
                "ends_at": str(row["ends_at"]),
                "created_at": str(row["created_at"]),
                "is_active_now": starts <= now_utc <= ends,
            }
        )
    return {"demo_data": True, "count": len(items), "notices": items}


@app.post(
    "/api/admin/notices",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin_token)],
)
def create_admin_notice(payload: CreateNoticeRequest) -> dict[str, Any]:
    try:
        starts = parse_utc_iso(payload.starts_at)
        ends = parse_utc_iso(payload.ends_at)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid starts_at or ends_at ISO timestamp.",
        ) from exc

    if ends <= starts:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Notice end time must be after start time.",
        )

    now_iso = _now_iso()
    affected_json = json.dumps(sorted(set(payload.affected_spot_ids)))
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO notice (title, body, affected_spot_ids, starts_at, ends_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                payload.title.strip(),
                payload.body.strip(),
                affected_json,
                payload.starts_at,
                payload.ends_at,
                now_iso,
            ),
        )
        notice_id = int(cursor.lastrowid)
        _log_audit(
            conn,
            action="notice_created",
            target=f"notice:#{notice_id} ({payload.title.strip()})",
            details=f"affected={affected_json}",
        )
        conn.commit()

    return {
        "demo_data": True,
        "message": "Notice posted to affected lanes during the scheduled window.",
        "notice": {
            "id": notice_id,
            "title": payload.title.strip(),
            "body": payload.body.strip(),
            "affected_spot_ids": sorted(set(payload.affected_spot_ids)),
            "starts_at": payload.starts_at,
            "ends_at": payload.ends_at,
            "created_at": now_iso,
        },
    }


@app.delete("/api/admin/notices/{notice_id}", dependencies=[Depends(require_admin_token)])
def delete_admin_notice(notice_id: int) -> dict[str, Any]:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, title FROM notice WHERE id = ?", (notice_id,)
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Notice not found.")
        conn.execute("DELETE FROM notice WHERE id = ?", (notice_id,))
        _log_audit(
            conn,
            action="notice_deleted",
            target=f"notice:#{notice_id} ({row['title']})",
        )
        conn.commit()
    return {"ok": True, "deleted_id": notice_id}


# ---------------------------------------------------------------------------
# Partner Mode (/partner/:token) — local contacts
# ---------------------------------------------------------------------------
@app.get("/api/partner/{token}")
def get_partner_spot(token: str) -> dict[str, Any]:
    now_utc = datetime.now(timezone.utc)
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM parking_spot WHERE partner_token = ?", (token.strip(),)
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Partner link not found.")
        signals = _load_driver_signals(conn, now_utc)

    price_verified = bool(row["price_verified"])
    status_key = str(row["status"])
    spot_item: dict[str, Any] = {
        "id": int(row["id"]),
        "name": str(row["name"]),
        "lat": float(row["lat"]),
        "lng": float(row["lng"]),
        "locality": str(row["locality"]),
        "permission_status": str(row["permission_status"]),
        "allowed_vehicles": str(row["allowed_vehicles"]),
        "capacity_estimate": int(row["capacity_estimate"]),
        "rules": str(row["rules"]),
        "price_text": str(row["price_text"]) if price_verified else "Not confirmed",
        "price_verified": price_verified,
        "status": status_key,
        "status_label": STATUS_LABELS.get(status_key, "Status unconfirmed"),
        "source": str(row["source"]),
        "last_checked_at": str(row["last_checked_at"]),
        "is_demo": bool(row["is_demo"]),
        "partner_token": str(row["partner_token"]),
        "walking_distance_m": 0,
        "walking_time_min": 1,
    }
    _enrich_spot(spot_item, signals, now_utc, include_rules=True)
    return {"demo_data": True, "spot": spot_item}


@app.post("/api/partner/{token}/checkin")
def partner_checkin(token: str, payload: PartnerCheckinRequest) -> dict[str, Any]:
    now_iso = _now_iso()
    clean_note = payload.note.strip()

    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, name, source, rules FROM parking_spot WHERE partner_token = ?",
            (token.strip(),),
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Partner link not found.")

        spot_id = int(row["id"])
        spot_name = str(row["name"])
        partner_device = f"partner:{spot_id}"

        if payload.kind == "still_accurate":
            conn.execute(
                """
                INSERT INTO confirmation (spot_id, device_id, kind, created_at)
                VALUES (?, ?, 'still_accurate', ?)
                """,
                (spot_id, partner_device, now_iso),
            )
            conn.execute(
                """
                UPDATE parking_spot
                SET source = 'Local contact', last_checked_at = ?
                WHERE id = ?
                """,
                (now_iso, spot_id),
            )
            _record_change(conn, spot_id, "source", row["source"], "Local contact")
            conn.commit()
            return {
                "demo_data": True,
                "ok": True,
                "kind": "still_accurate",
                "source": "Local contact",
                "last_checked_at": now_iso,
                "message": (
                    f"Thank you! {spot_name} is now marked as checked by Local contact."
                ),
            }

        # "changed" -> always goes to admin review queue, never mutates spot automatically
        cursor = conn.execute(
            """
            INSERT INTO report (spot_id, type, device_id, created_at, review_status, note)
            VALUES (?, 'rule_changed', ?, ?, 'pending', ?)
            """,
            (spot_id, partner_device, now_iso, clean_note or "Local contact noted a change"),
        )
        conn.commit()
        return {
            "demo_data": True,
            "ok": True,
            "kind": "changed",
            "report_id": int(cursor.lastrowid),
            "review_status": "pending",
            "message": (
                f"Thanks! Your update for {spot_name} was queued for team review "
                "before changing the listing."
            ),
        }


@app.get("/api/partner/{token}/qr.png")
def get_partner_qr_png(
    token: str,
    base_url: str | None = Query(default=None),
) -> Response:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT id FROM parking_spot WHERE partner_token = ?", (token.strip(),)
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Partner link not found.")

    frontend_origin = (
        base_url.rstrip("/")
        if base_url and base_url.startswith(("http://", "https://"))
        else os.environ.get("PARKEASE_FRONTEND_URL", DEFAULT_FRONTEND_URL).rstrip("/")
    )
    target_url = f"{frontend_origin}/partner/{token.strip()}"
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=7,
        border=3,
    )
    qr.add_data(target_url)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#1F4D36", back_color="#FFFFFF")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return Response(content=buf.getvalue(), media_type="image/png")


# ---------------------------------------------------------------------------
# Admin Lane Suggestions Review (for anonymous Lane Scout badges)
# ---------------------------------------------------------------------------
@app.get("/api/admin/suggestions", dependencies=[Depends(require_admin_token)])
def list_admin_suggestions() -> dict[str, Any]:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT id, landmark, vehicle_type, rules, photo_name, created_at, review_status
            FROM lane_suggestion
            ORDER BY CASE WHEN review_status = 'pending' THEN 0 ELSE 1 END, created_at DESC
            """
        ).fetchall()

    items = [
        {
            "id": int(r["id"]),
            "landmark": str(r["landmark"]),
            "vehicle_type": str(r["vehicle_type"]),
            "rules": str(r["rules"]),
            "photo_name": r["photo_name"],
            "created_at": str(r["created_at"]),
            "review_status": str(r["review_status"]),
        }
        for r in rows
    ]
    return {"demo_data": True, "count": len(items), "suggestions": items}


@app.patch(
    "/api/admin/suggestions/{suggestion_id}",
    dependencies=[Depends(require_admin_token)],
)
def review_admin_suggestion(
    suggestion_id: int, payload: ReviewReportRequest
) -> dict[str, Any]:
    new_status = "approved" if payload.action == "approve" else "rejected"
    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, landmark, review_status FROM lane_suggestion WHERE id = ?",
            (suggestion_id,),
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Suggestion not found.")
        conn.execute(
            "UPDATE lane_suggestion SET review_status = ? WHERE id = ?",
            (new_status, suggestion_id),
        )
        _log_audit(
            conn,
            action=f"suggestion_{new_status}",
            target=f"suggestion:#{suggestion_id} ({row['landmark']})",
        )
        conn.commit()
    return {
        "demo_data": True,
        "id": suggestion_id,
        "review_status": new_status,
        "message": f"Suggestion #{suggestion_id} marked {new_status}.",
    }


# ---------------------------------------------------------------------------
# Relief Counter: taps on "Open walking directions" per Nagpur IST day
# ---------------------------------------------------------------------------
@app.post("/api/metrics/direction-tap", status_code=status.HTTP_201_CREATED)
def record_direction_tap(payload: DirectionTapRequest) -> dict[str, Any]:
    with get_connection() as conn:
        spot = conn.execute(
            "SELECT id FROM parking_spot WHERE id = ?", (payload.spot_id,)
        ).fetchone()
        if spot is None:
            raise HTTPException(status_code=404, detail="Parking spot not found.")
        conn.execute(
            "INSERT INTO direction_tap (spot_id, created_at) VALUES (?, ?)",
            (payload.spot_id, _now_iso()),
        )
        conn.commit()
    return {"ok": True}


@app.get("/api/metrics/relief-today")
def get_relief_counter_today() -> dict[str, Any]:
    now_ist = datetime.now(IST)
    today_date = now_ist.date()
    start_of_day_utc = (
        datetime.combine(today_date, datetime.min.time(), tzinfo=IST)
        .astimezone(timezone.utc)
        .replace(microsecond=0)
        .isoformat()
        .replace("+00:00", "Z")
    )
    with get_connection() as conn:
        count = int(
            conn.execute(
                "SELECT COUNT(*) FROM direction_tap WHERE created_at >= ?",
                (start_of_day_utc,),
            ).fetchone()[0]
        )
    return {
        "demo_data": True,
        "date_ist": today_date.isoformat(),
        "directions_opened_today": count,
        "label": "Directions opened today (taps, not confirmed parkings)",
    }
