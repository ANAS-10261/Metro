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


class CreateReportRequest(BaseModel):
    spot_id: int = Field(..., ge=1)
    type: Literal[
        "full", "access_blocked", "rule_changed", "details_incorrect", "open"
    ]
    device_id: str = Field(..., min_length=4, max_length=128)


class ReviewReportRequest(BaseModel):
    action: Literal["approve", "reject"]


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
    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM parking_spot").fetchall()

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
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM parking_spot WHERE id = ?", (spot_id,)
        ).fetchone()

    if row is None:
        raise HTTPException(status_code=404, detail="Parking spot not found")

    price_verified = bool(row["price_verified"])
    raw_price = str(row["price_text"])
    display_price = raw_price if price_verified else "Not confirmed"
    distance_m = walking_distance_metres(
        lat, lng, float(row["lat"]), float(row["lng"])
    )
    status_key = str(row["status"])

    return {
        "origin": {
            "name": DEFAULT_STOP_NAME,
            "lat": lat,
            "lng": lng,
        },
        "demo_data": True,
        "spot": {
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
        },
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
                "why_recommended": _build_why_recommended(
                    permission_status=permission_status,
                    distance_m=distance_m,
                    last_checked_iso=str(row["last_checked_at"]),
                    status_key=status_key,
                    now_utc=now_utc,
                ),
            }
        )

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
                        f"You already reported an update for this lane recently. "
                        f"Please wait about {wait_min} {minute_word} before sending another report for the same spot."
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
