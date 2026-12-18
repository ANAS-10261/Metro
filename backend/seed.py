from __future__ import annotations

from datetime import datetime, timedelta, timezone

from database import get_connection, init_db


def _iso_ago(**kwargs: int) -> str:
    dt = datetime.now(timezone.utc) - timedelta(**kwargs)
    return dt.replace(microsecond=0).isoformat().replace("+00:00", "Z")


def _iso_from_now(**kwargs: int) -> str:
    dt = datetime.now(timezone.utc) + timedelta(**kwargs)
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
            "last_checked_at": _iso_ago(days=34),
            "is_demo": 1,
        },
    ]


def _iso_ist_at(days_ago: int, hour: int, minute: int) -> str:
    ist = timezone(timedelta(hours=5, minutes=30))
    now_ist = datetime.now(ist)
    target = (now_ist - timedelta(days=days_ago)).replace(
        hour=hour, minute=minute, second=0, microsecond=0
    )
    return target.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def build_seed_reports(spot_ids: list[int]) -> list[dict[str, object]]:
    """
    Sample demo reports referencing seeded spots:
    - 3 pending reports across spots 1..3 for the admin review queue
    - 4 historical reviewed reports on spot 1 clustered around 11 am - 2 pm IST
      so Spot 1 demonstrates the 5+ report peak pattern.
    """
    if len(spot_ids) < 3:
        return []
    return [
        {
            "spot_id": spot_ids[0],
            "type": "full",
            "device_id": "demo-device-001",
            "created_at": _iso_ist_at(0, 11, 20),
            "review_status": "pending",
        },
        {
            "spot_id": spot_ids[0],
            "type": "full",
            "device_id": "demo-device-004",
            "created_at": _iso_ist_at(1, 12, 15),
            "review_status": "approved",
        },
        {
            "spot_id": spot_ids[0],
            "type": "full",
            "device_id": "demo-device-005",
            "created_at": _iso_ist_at(2, 13, 10),
            "review_status": "approved",
        },
        {
            "spot_id": spot_ids[0],
            "type": "open",
            "device_id": "demo-device-006",
            "created_at": _iso_ist_at(3, 11, 45),
            "review_status": "approved",
        },
        {
            "spot_id": spot_ids[0],
            "type": "full",
            "device_id": "demo-device-007",
            "created_at": _iso_ist_at(4, 12, 50),
            "review_status": "approved",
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


def build_seed_search_events() -> list[dict[str, object]]:
    """Demo anonymous search events (3-decimal rounded coordinates, no personal data)."""
    return [
        {"query": "Sitabuldi", "result_count": 0, "lat_rounded": 21.142, "lng_rounded": 79.063, "created_at": _iso_ago(hours=2)},
        {"query": "Sitabuldi", "result_count": 0, "lat_rounded": 21.142, "lng_rounded": 79.063, "created_at": _iso_ago(hours=5)},
        {"query": "Sitabuldi", "result_count": 0, "lat_rounded": 21.143, "lng_rounded": 79.064, "created_at": _iso_ago(days=1)},
        {"query": "Civil Lines", "result_count": 0, "lat_rounded": 21.144, "lng_rounded": 79.061, "created_at": _iso_ago(hours=3)},
        {"query": "Civil Lines", "result_count": 0, "lat_rounded": 21.144, "lng_rounded": 79.061, "created_at": _iso_ago(days=1)},
        {"query": "covered parking", "result_count": 0, "lat_rounded": 21.141, "lng_rounded": 79.063, "created_at": _iso_ago(hours=6)},
        {"query": "EV charging", "result_count": 0, "lat_rounded": 21.141, "lng_rounded": 79.061, "created_at": _iso_ago(hours=8)},
        {"query": "bakery", "result_count": 1, "lat_rounded": 21.142, "lng_rounded": 79.063, "created_at": _iso_ago(hours=1)},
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


def build_seed_tags(spot_ids: list[int]) -> list[dict[str, object]]:
    if len(spot_ids) < 10:
        return []
    return [
        {"spot_id": spot_ids[0], "tag": "well_lit", "source": "Field check by team", "created_at": _iso_ago(days=3)},
        {"spot_id": spot_ids[0], "tag": "shaded", "source": "Field check by team", "created_at": _iso_ago(days=3)},
        {"spot_id": spot_ids[1], "tag": "narrow_lane", "source": "Field check by team", "created_at": _iso_ago(days=2)},
        {"spot_id": spot_ids[2], "tag": "near_clinic_or_atm", "source": "Community report", "created_at": _iso_ago(days=4)},
        {"spot_id": spot_ids[4], "tag": "shaded", "source": "Field check by team", "created_at": _iso_ago(days=1)},
        {"spot_id": spot_ids[4], "tag": "well_lit", "source": "Field check by team", "created_at": _iso_ago(days=1)},
        {"spot_id": spot_ids[5], "tag": "near_clinic_or_atm", "source": "Field check by team", "created_at": _iso_ago(days=2)},
        {"spot_id": spot_ids[5], "tag": "guard_present", "source": "Local contact", "created_at": _iso_ago(days=5)},
        {"spot_id": spot_ids[8], "tag": "near_clinic_or_atm", "source": "Field check by team", "created_at": _iso_ago(days=1)},
    ]


def build_seed_change_logs(spot_ids: list[int]) -> list[dict[str, object]]:
    if len(spot_ids) < 4:
        return []
    return [
        {
            "spot_id": spot_ids[0],
            "field": "rules",
            "old_value": "Open shoulder along lane",
            "new_value": "Keep residential driveways clear; single-side parking only.",
            "changed_at": _iso_ago(days=3),
            "via_report_id": None,
        },
        {
            "spot_id": spot_ids[0],
            "field": "status",
            "old_value": "reported_full",
            "new_value": "reported_open",
            "changed_at": _iso_ago(hours=6),
            "via_report_id": 4,
        },
        {
            "spot_id": spot_ids[3],
            "field": "status",
            "old_value": "reported_open",
            "new_value": "reported_full",
            "changed_at": _iso_ago(minutes=25),
            "via_report_id": None,
        },
    ]


def build_seed_notices(spot_ids: list[int]) -> list[dict[str, object]]:
    if len(spot_ids) < 2:
        return []
    import json

    return [
        {
            "title": "Demo notice: Utility trenching near WHC Road",
            "body": "Expect narrower turn-in off the main road; watch for orange cones near the corner.",
            "affected_spot_ids": json.dumps([spot_ids[0], spot_ids[1]]),
            "starts_at": _iso_ago(hours=6),
            "ends_at": _iso_from_now(days=2),
            "created_at": _iso_ago(hours=6),
        },
        {
            "title": "Demo notice (expired): Sunday street sweep",
            "body": "Past notice retained to verify window filtering.",
            "affected_spot_ids": json.dumps([spot_ids[0]]),
            "starts_at": _iso_ago(days=5),
            "ends_at": _iso_ago(days=4),
            "created_at": _iso_ago(days=5),
        },
    ]


DEMO_ENTRY_HINTS: list[tuple[int | None, str]] = [
    (None, "Turn left immediately after the corner bakery; pull parallel along the left compound wall."),
    (120, "Enter the narrow lane behind the hardware shops; park two-wheelers nose-in near the pole."),
    (60, "Take the gravel shoulder beside the stationery shop; check with caretaker for stays over 1 hour."),
    (120, "Enter from west cross lane and stay along the east wall; avoid blocking the school gate."),
    (None, "Enter beside the small park railing; keep the pedestrian gate clear at all times."),
    (60, "Pull into the marked 2W strip behind the clinic frontage; keep the ambulance bay open."),
    (240, "Follow the lane past the community hall boundary wall; watch for event cones."),
    (120, "Turn off south market alley into the open bay behind the shops."),
    (None, "Marked 2W side-bay right beside the corner pharmacy; do not park on the footpath."),
    (180, "Enter north residential bend slowly; check odd-even date signage before parking."),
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
            conn.execute("DELETE FROM spot_tag")
            conn.execute("DELETE FROM spot_change_log")
            conn.execute("DELETE FROM notice")
            conn.execute("DELETE FROM direction_tap")
            conn.execute("DELETE FROM confirmation")
            conn.execute("DELETE FROM outcome")
            conn.execute("DELETE FROM search_event")
            conn.execute("DELETE FROM audit_log")
            conn.execute("DELETE FROM active_parking")
            conn.execute("DELETE FROM parking_spot")
            conn.execute(
                "DELETE FROM sqlite_sequence WHERE name IN "
                "('report', 'parking_spot', 'spot_rule', 'spot_tag', 'spot_change_log', "
                "'notice', 'direction_tap', 'confirmation', 'outcome', 'search_event', 'audit_log', 'active_parking')"
            )

        existing_spots = conn.execute(
            "SELECT COUNT(*) FROM parking_spot"
        ).fetchone()[0]
        if existing_spots == 0:
            spots = build_seed_spots()
            for idx, spot in enumerate(spots):
                max_stay, hint = DEMO_ENTRY_HINTS[idx]
                spot["max_stay_minutes"] = max_stay
                spot["entry_hint"] = hint
                spot["partner_token"] = f"partner-lane-{idx + 1}"
            conn.executemany(
                """
                INSERT INTO parking_spot (
                    name, lat, lng, locality, permission_status,
                    allowed_vehicles, capacity_estimate, rules,
                    price_text, price_verified, status, source,
                    last_checked_at, is_demo, max_stay_minutes, entry_hint, partner_token
                ) VALUES (
                    :name, :lat, :lng, :locality, :permission_status,
                    :allowed_vehicles, :capacity_estimate, :rules,
                    :price_text, :price_verified, :status, :source,
                    :last_checked_at, :is_demo, :max_stay_minutes, :entry_hint, :partner_token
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

        existing_searches = conn.execute(
            "SELECT COUNT(*) FROM search_event"
        ).fetchone()[0]
        if existing_searches == 0:
            conn.executemany(
                """
                INSERT INTO search_event (query, result_count, lat_rounded, lng_rounded, created_at)
                VALUES (:query, :result_count, :lat_rounded, :lng_rounded, :created_at)
                """,
                build_seed_search_events(),
            )

        all_spot_ids = [
            int(row["id"])
            for row in conn.execute(
                "SELECT id FROM parking_spot ORDER BY id ASC"
            ).fetchall()
        ]
        if conn.execute("SELECT COUNT(*) FROM spot_tag").fetchone()[0] == 0:
            tags = build_seed_tags(all_spot_ids)
            if tags:
                conn.executemany(
                    "INSERT INTO spot_tag (spot_id, tag, source, created_at) VALUES (:spot_id, :tag, :source, :created_at)",
                    tags,
                )

        if conn.execute("SELECT COUNT(*) FROM spot_change_log").fetchone()[0] == 0:
            logs = build_seed_change_logs(all_spot_ids)
            if logs:
                conn.executemany(
                    """
                    INSERT INTO spot_change_log (spot_id, field, old_value, new_value, changed_at, via_report_id)
                    VALUES (:spot_id, :field, :old_value, :new_value, :changed_at, :via_report_id)
                    """,
                    logs,
                )

        if conn.execute("SELECT COUNT(*) FROM notice").fetchone()[0] == 0:
            notices = build_seed_notices(all_spot_ids)
            if notices:
                conn.executemany(
                    """
                    INSERT INTO notice (title, body, affected_spot_ids, starts_at, ends_at, created_at)
                    VALUES (:title, :body, :affected_spot_ids, :starts_at, :ends_at, :created_at)
                    """,
                    notices,
                )

        conn.commit()
    return spots_inserted, reports_inserted


if __name__ == "__main__":
    spots_count, reports_count = seed_database(force=True)
    print(
        f"Seeded {spots_count} demo parking spots and {reports_count} sample reports for Dharampeth, Nagpur."
    )
