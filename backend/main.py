from __future__ import annotations

from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
import math
from typing import Any, Literal

from fastapi import FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from database import (
    DEFAULT_STOP_LAT,
    DEFAULT_STOP_LNG,
    DEFAULT_STOP_NAME,
    get_connection,
    walking_distance_metres,
)
from driver_logic import (
    compute_confidence,
    compute_rule_state,
    parse_utc_iso,
)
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
        "full", "access_blocked", "rule_changed", "details_incorrect", "open"
    ]
    device_id: str = Field(..., min_length=4, max_length=128)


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


def _now_iso() -> str:
    return (
        datetime.now(timezone.utc)
        .replace(microsecond=0)
        .isoformat()
        .replace("+00:00", "Z")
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
    return {"rules": rules, "confirmations": confirmations, "reports": reports}


def _enrich_spot(
    item: dict[str, Any],
    signals: dict[str, dict[int, list]],
    now_utc: datetime,
    include_rules: bool = False,
) -> dict[str, Any]:
    spot_id = int(item["id"])
    spot_rules = signals["rules"].get(spot_id, [])
    item.update(compute_rule_state(spot_rules, now_utc))
    item.update(
        compute_confidence(
            last_checked_at=parse_utc_iso(str(item["last_checked_at"])),
            confirmations=signals["confirmations"].get(spot_id, []),
            reports=signals["reports"].get(spot_id, []),
            now_utc=now_utc,
        )
    )
    if include_rules:
        item["time_rules"] = spot_rules
    return item


@asynccontextmanager
async def lifespan(_app: FastAPI):
    seed_database(force=False)
    yield


app = FastAPI(
    title="ParkEase Nagpur API",
    description="Dharampeth, Nagpur side-lane parking prototype API (demo data).",
    version="0.2.0",
    lifespan=lifespan,
)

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
) -> dict[str, Any]:
    now_utc = datetime.now(timezone.utc)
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
                "walking_distance_m": distance_m,
                "walking_time_min": max(1, int(round(distance_m / 75.0))),
            }
        )
        _enrich_spot(results[-1], signals, now_utc)

    results.sort(key=lambda item: item["walking_distance_m"])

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
) -> dict[str, Any]:
    now_utc = datetime.now(timezone.utc)
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM parking_spot WHERE id = ?", (spot_id,)
        ).fetchone()
        signals = _load_driver_signals(conn, now_utc)

    if row is None:
        raise HTTPException(status_code=404, detail="Parking spot not found")

    price_verified = bool(row["price_verified"])
    raw_price = str(row["price_text"])
    display_price = raw_price if price_verified else "Not confirmed"
    distance_m = walking_distance_metres(
        lat, lng, float(row["lat"]), float(row["lng"])
    )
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
        "price_text": display_price,
        "price_verified": price_verified,
        "status": status_key,
        "status_label": STATUS_LABELS.get(status_key, "Status unconfirmed"),
        "source": str(row["source"]),
        "last_checked_at": str(row["last_checked_at"]),
        "is_demo": bool(row["is_demo"]),
        "needs_manual_check": bool(row["needs_manual_check"]),
        "walking_distance_m": distance_m,
        "walking_time_min": max(1, int(round(distance_m / 75.0))),
    }
    _enrich_spot(spot_item, signals, now_utc, include_rules=True)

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
) -> dict[str, Any]:
    vehicle_key = vehicle.strip().upper()
    if vehicle_key not in ("2W", "4W"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vehicle must be '2W' or '4W'.",
        )

    now_utc = datetime.now(timezone.utc)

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
        # reported_full spots rank lower but are not hidden
        final_score = (
            base_score * REPORTED_FULL_MULTIPLIER
            if status_key == "reported_full"
            else base_score
        )

        price_verified = bool(row["price_verified"])
        raw_price = str(row["price_text"])
        display_price = raw_price if price_verified else "Not confirmed"

        rule_info = compute_rule_state(
            signals["rules"].get(int(row["id"]), []), now_utc
        )
        # restricted_now spots rank lower but are not hidden
        if rule_info["rule_state_kind"] == "restricted_now":
            final_score *= RESTRICTED_NOW_MULTIPLIER

        why_line = _build_why_recommended(
            permission_status=permission_status,
            distance_m=distance_m,
            last_checked_iso=str(row["last_checked_at"]),
            status_key=status_key,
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
                "walking_distance_m": distance_m,
                "walking_time_min": max(1, int(round(distance_m / 75.0))),
                "score": round(final_score, 4),
                "why_recommended": why_line,
            }
        )
        _enrich_spot(scored_spots[-1], signals, now_utc)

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
        cursor = conn.execute(
            """
            INSERT INTO report (spot_id, type, device_id, created_at, review_status)
            VALUES (?, ?, ?, ?, 'pending')
            """,
            (payload.spot_id, payload.type, device_id, created_at_iso),
        )
        conn.commit()
        report_id = int(cursor.lastrowid)

    # Note: parking_spot is intentionally NOT modified here.
    # Reports stay in 'pending' until manually reviewed.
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
            "type_label": REPORT_TYPE_LABELS[payload.type],
            "device_id": device_id,
            "created_at": created_at_iso,
            "review_status": "pending",
        },
    }


@app.get("/api/admin/reports")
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
            "type_label": REPORT_TYPE_LABELS.get(str(row["type"]), str(row["type"])),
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


@app.patch("/api/admin/reports/{report_id}")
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
                outcome_message = (
                    f"Approved report #{report_id}. {spot_name} is now marked "
                    f"'Reported open' and its last-checked time was updated."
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


@app.get("/api/admin/stats")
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

    items = [
        {
            "id": int(row["id"]),
            "spot_id": int(row["spot_id"]),
            "spot_name": str(row["spot_name"]),
            "type": str(row["type"]),
            "type_label": REPORT_TYPE_LABELS.get(str(row["type"]), str(row["type"])),
            "created_at": str(row["created_at"]),
            "review_status": str(row["review_status"]),
            "review_status_label": MY_REPORT_STATUS_LABELS.get(
                str(row["review_status"]), "In review"
            ),
        }
        for row in rows
    ]

    return {
        "demo_data": True,
        "count": len(items),
        "reports": items,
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
