from __future__ import annotations

from datetime import datetime, timedelta, timezone

from database import get_connection, init_db


def _iso_ago(**kwargs: int) -> str:
    dt = datetime.now(timezone.utc) - timedelta(**kwargs)
    return dt.replace(microsecond=0).isoformat().replace("+00:00", "Z")


def build_seed_spots() -> list[dict[str, object]]:
    """
    10 clearly fictional DEMO side-lane parking spots around Dharampeth, Nagpur.
    All entries use generic placeholder names and is_demo=True.
    """
    return [
        {
            "name": "Demo Lane A, near corner bakery",
            "lat": 21.1429,
            "lng": 79.0632,
            "locality": "Dharampeth",
            "permission_status": "public_no_permit",
            "allowed_vehicles": "2W/4W",
            "capacity_estimate": 6,
            "rules": "Keep residential driveways clear; single-side parking only.",
            "price_text": "Free",
            "price_verified": 1,
            "status": "reported_open",
            "source": "Field check by team",
            "last_checked_at": _iso_ago(minutes=18),
            "is_demo": 1,
        },
        {
            "name": "Demo Lane B, behind hardware row",
            "lat": 21.1414,
            "lng": 79.0635,
            "locality": "Dharampeth",
            "permission_status": "public_no_permit",
            "allowed_vehicles": "2W",
            "capacity_estimate": 10,
            "rules": "Two-wheelers only; keep lane turning corner open.",
            "price_text": "Free",
            "price_verified": 1,
            "status": "reported_open",
            "source": "Field check by team",
            "last_checked_at": _iso_ago(minutes=42),
            "is_demo": 1,
        },
        {
            "name": "Demo Lane C, beside corner stationery",
            "lat": 21.1434,
            "lng": 79.0617,
            "locality": "Dharampeth",
            "permission_status": "private_permission_unconfirmed",
            "allowed_vehicles": "4W",
            "capacity_estimate": 4,
            "rules": "Unpaved shoulder beside shop row; confirm with caretaker if staying over 1 hr.",
            "price_text": "₹20/hr",
            "price_verified": 0,
            "status": "unconfirmed",
            "source": "Community report",
            "last_checked_at": _iso_ago(days=2),
            "is_demo": 1,
        },
        {
            "name": "Demo Lane D, off west cross lane",
            "lat": 21.1417,
            "lng": 79.0612,
            "locality": "Dharampeth",
            "permission_status": "public_no_permit",
            "allowed_vehicles": "4W",
            "capacity_estimate": 5,
            "rules": "Parallel parking along compound wall; avoid morning school-bus window.",
            "price_text": "Free",
            "price_verified": 1,
            "status": "reported_full",
            "source": "Community report",
            "last_checked_at": _iso_ago(minutes=25),
            "is_demo": 1,
        },
        {
            "name": "Demo Lane E, near small park gate",
            "lat": 21.1441,
            "lng": 79.0628,
            "locality": "Dharampeth",
            "permission_status": "public_no_permit",
            "allowed_vehicles": "2W/4W",
            "capacity_estimate": 8,
            "rules": "Park parallel to park railing; do not block pedestrian gate.",
            "price_text": "Free",
            "price_verified": 1,
            "status": "reported_open",
            "source": "Field check by team",
            "last_checked_at": _iso_ago(hours=3),
            "is_demo": 1,
        },
        {
            "name": "Demo Lane F, behind clinic frontage",
            "lat": 21.1408,
            "lng": 79.0624,
            "locality": "Dharampeth",
            "permission_status": "restricted",
            "allowed_vehicles": "2W",
            "capacity_estimate": 6,
            "rules": "Short stays only; ambulance and clinic entrance must stay clear.",
            "price_text": "₹10/hr",
            "price_verified": 1,
            "status": "reported_full",
            "source": "Local shopkeeper note",
            "last_checked_at": _iso_ago(hours=1),
            "is_demo": 1,
        },
        {
            "name": "Demo Lane G, near community hall wall",
            "lat": 21.1436,
            "lng": 79.0647,
            "locality": "Dharampeth",
            "permission_status": "public_no_permit",
            "allowed_vehicles": "4W",
            "capacity_estimate": 7,
            "rules": "Usable on non-event days; check for temporary cones near hall gate.",
            "price_text": "Free",
            "price_verified": 0,
            "status": "unconfirmed",
            "source": "Field check by team",
            "last_checked_at": _iso_ago(days=5),
            "is_demo": 1,
        },
        {
            "name": "Demo Lane H, off south market alley",
            "lat": 21.1401,
            "lng": 79.0639,
            "locality": "Dharampeth",
            "permission_status": "private_permission_unconfirmed",
            "allowed_vehicles": "2W/4W",
            "capacity_estimate": 5,
            "rules": "Open bay behind market lane; signage unclear after 8 PM.",
            "price_text": "₹15/hr",
            "price_verified": 0,
            "status": "reported_open",
            "source": "Community report",
            "last_checked_at": _iso_ago(hours=5),
            "is_demo": 1,
        },
        {
            "name": "Demo Lane I, beside corner pharmacy",
            "lat": 21.1425,
            "lng": 79.0598,
            "locality": "Dharampeth",
            "permission_status": "public_no_permit",
            "allowed_vehicles": "2W",
            "capacity_estimate": 12,
            "rules": "Marked side-bay for two-wheelers; keep footpath clear.",
            "price_text": "Free",
            "price_verified": 1,
            "status": "reported_open",
            "source": "Field check by team",
            "last_checked_at": _iso_ago(minutes=11),
            "is_demo": 1,
        },
        {
            "name": "Demo Lane J, near north residential bend",
            "lat": 21.1453,
            "lng": 79.0611,
            "locality": "Dharampeth",
            "permission_status": "restricted",
            "allowed_vehicles": "2W/4W",
            "capacity_estimate": 4,
            "rules": "Odd-even day rule reported by residents; watch for local signs.",
            "price_text": "Free",
            "price_verified": 0,
            "status": "unconfirmed",
            "source": "Community report",
            "last_checked_at": _iso_ago(days=8),
            "is_demo": 1,
        },
    ]


def build_seed_reports(spot_ids: list[int]) -> list[dict[str, object]]:
    """
    3 sample demo reports referencing seeded spots.
    Uses anonymous demo device IDs and pending review status.
    """
    if len(spot_ids) < 3:
        return []
    return [
        {
            "spot_id": spot_ids[0],
            "type": "full",
            "device_id": "demo-device-001",
            "created_at": _iso_ago(minutes=14),
            "review_status": "pending",
        },
        {
            "spot_id": spot_ids[1],
            "type": "access_blocked",
            "device_id": "demo-device-002",
            "created_at": _iso_ago(minutes=29),
            "review_status": "pending",
        },
        {
            "spot_id": spot_ids[2],
            "type": "rule_changed",
            "device_id": "demo-device-003",
            "created_at": _iso_ago(minutes=48),
            "review_status": "pending",
        },
    ]


def build_seed_rules(spot_ids: list[int]) -> list[dict[str, object]]:
    """
    Demo time-aware rules (local Nagpur time). These are DEMO rules, not
    confirmed signage. One rule is placed ~45 minutes after seeding so the
    "restriction starts soon" state is visible during a demo.
    """
    if len(spot_ids) < 10:
        return []
    now_ist = datetime.now(timezone.utc) + timedelta(hours=5, minutes=30)
    soon_start = (now_ist + timedelta(minutes=45)).strftime("%H:%M")
    soon_end = (now_ist + timedelta(minutes=165)).strftime("%H:%M")
    sid = spot_ids
    return [
        {"spot_id": sid[0], "days": "daily", "start_time": "00:00", "end_time": "23:59",
         "kind": "note", "text": "Demo note: keep residential driveways clear"},
        {"spot_id": sid[1], "days": "mon,tue,wed,thu,fri,sat", "start_time": "08:00", "end_time": "10:00",
         "kind": "no_parking", "text": "Demo rule: no parking 8–10 AM (school drop-off)"},
        {"spot_id": sid[3], "days": "mon,tue,wed,thu,fri,sat", "start_time": "17:00", "end_time": "21:00",
         "kind": "no_parking", "text": "Demo rule: no parking 5–9 PM (evening market)"},
        {"spot_id": sid[4], "days": "daily", "start_time": soon_start, "end_time": soon_end,
         "kind": "no_parking", "text": "Demo rule: park gate event window"},
        {"spot_id": sid[5], "days": "daily", "start_time": "00:00", "end_time": "23:59",
         "kind": "vehicle_limit", "text": "Demo rule: two-wheelers only, short stays"},
        {"spot_id": sid[7], "days": "daily", "start_time": "20:00", "end_time": "07:00",
         "kind": "no_parking", "text": "Demo rule: no overnight parking (8 PM–7 AM)"},
        {"spot_id": sid[9], "days": "sun", "start_time": "06:00", "end_time": "12:00",
         "kind": "no_parking", "text": "Demo rule: Sunday morning street cleaning"},
    ]


def seed_database(force: bool = False) -> tuple[int, int]:
    """
    Seed the SQLite database with 10 fictional Dharampeth demo spots
    and 3 sample reports.
    If force=False, only seeds tables that are currently empty.
    Returns (spots_inserted, reports_inserted).
    """
    init_db()
    spots_inserted = 0
    reports_inserted = 0

    with get_connection() as conn:
        if force:
            conn.execute("DELETE FROM report")
            conn.execute("DELETE FROM spot_rule")
            conn.execute("DELETE FROM confirmation")
            conn.execute("DELETE FROM outcome")
            conn.execute("DELETE FROM parking_spot")
            conn.execute(
                "DELETE FROM sqlite_sequence WHERE name IN "
                "('report', 'parking_spot', 'spot_rule', 'confirmation', 'outcome')"
            )

        existing_spots = conn.execute(
            "SELECT COUNT(*) FROM parking_spot"
        ).fetchone()[0]
        if existing_spots == 0:
            spots = build_seed_spots()
            conn.executemany(
                """
                INSERT INTO parking_spot (
                    name, lat, lng, locality, permission_status,
                    allowed_vehicles, capacity_estimate, rules,
                    price_text, price_verified, status, source,
                    last_checked_at, is_demo
                ) VALUES (
                    :name, :lat, :lng, :locality, :permission_status,
                    :allowed_vehicles, :capacity_estimate, :rules,
                    :price_text, :price_verified, :status, :source,
                    :last_checked_at, :is_demo
                )
                """,
                spots,
            )
            spots_inserted = len(spots)

        existing_reports = conn.execute(
            "SELECT COUNT(*) FROM report"
        ).fetchone()[0]
        if existing_reports == 0:
            spot_rows = conn.execute(
                "SELECT id FROM parking_spot ORDER BY id ASC LIMIT 3"
            ).fetchall()
            spot_ids = [int(row["id"]) for row in spot_rows]
            reports = build_seed_reports(spot_ids)
            if reports:
                conn.executemany(
                    """
                    INSERT INTO report (
                        spot_id, type, device_id, created_at, review_status
                    ) VALUES (
                        :spot_id, :type, :device_id, :created_at, :review_status
                    )
                    """,
                    reports,
                )
                reports_inserted = len(reports)

        existing_rules = conn.execute("SELECT COUNT(*) FROM spot_rule").fetchone()[0]
        if existing_rules == 0:
            all_ids = [
                int(row["id"])
                for row in conn.execute(
                    "SELECT id FROM parking_spot ORDER BY id ASC"
                ).fetchall()
            ]
            rules = build_seed_rules(all_ids)
            if rules:
                conn.executemany(
                    """
                    INSERT INTO spot_rule (spot_id, days, start_time, end_time, kind, text)
                    VALUES (:spot_id, :days, :start_time, :end_time, :kind, :text)
                    """,
                    rules,
                )

        conn.commit()
    return spots_inserted, reports_inserted


if __name__ == "__main__":
    spots_count, reports_count = seed_database(force=True)
    print(
        f"Seeded {spots_count} demo parking spots and {reports_count} sample reports for Dharampeth, Nagpur."
    )
