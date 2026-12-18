from __future__ import annotations

import math
import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "parkease.db"

# Fixed destination point on the main road in Dharampeth, Nagpur (WHC Road / Dharampeth Chowk area)
DEFAULT_STOP_NAME = "Demo busy-street stop"
DEFAULT_STOP_LAT = 21.1422
DEFAULT_STOP_LNG = 79.0626

SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS parking_spot (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    locality TEXT NOT NULL,
    permission_status TEXT NOT NULL CHECK (
        permission_status IN (
            'public_no_permit',
            'private_permission_unconfirmed',
            'restricted'
        )
    ),
    allowed_vehicles TEXT NOT NULL CHECK (
        allowed_vehicles IN ('2W', '4W', '2W/4W')
    ),
    capacity_estimate INTEGER NOT NULL,
    rules TEXT NOT NULL,
    price_text TEXT NOT NULL,
    price_verified INTEGER NOT NULL CHECK (price_verified IN (0, 1)),
    status TEXT NOT NULL CHECK (
        status IN ('reported_open', 'reported_full', 'unconfirmed')
    ),
    source TEXT NOT NULL,
    last_checked_at TEXT NOT NULL,
    is_demo INTEGER NOT NULL DEFAULT 1 CHECK (is_demo IN (0, 1)),
    needs_manual_check INTEGER NOT NULL DEFAULT 0 CHECK (needs_manual_check IN (0, 1)),
    photo_url TEXT,
    checker_initials TEXT,
    access_confirmed INTEGER NOT NULL DEFAULT 0 CHECK (access_confirmed IN (0, 1)),
    rules_read_on_site INTEGER NOT NULL DEFAULT 0 CHECK (rules_read_on_site IN (0, 1)),
    max_stay_minutes INTEGER,
    entry_hint TEXT,
    entry_photo_url TEXT,
    partner_token TEXT
);

CREATE TABLE IF NOT EXISTS report (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    spot_id INTEGER NOT NULL,
    type TEXT NOT NULL CHECK (
        type IN (
            'full',
            'access_blocked',
            'rule_changed',
            'details_incorrect',
            'open',
            'add_tag'
        )
    ),
    device_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    review_status TEXT NOT NULL DEFAULT 'pending' CHECK (
        review_status IN ('pending', 'approved', 'rejected')
    ),
    proposed_tag TEXT,
    note TEXT,
    FOREIGN KEY (spot_id) REFERENCES parking_spot(id)
);

CREATE TABLE IF NOT EXISTS lane_suggestion (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    landmark TEXT NOT NULL,
    vehicle_type TEXT NOT NULL CHECK (vehicle_type IN ('2W', '4W', '2W/4W')),
    rules TEXT NOT NULL DEFAULT '',
    photo_name TEXT,
    device_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    review_status TEXT NOT NULL DEFAULT 'pending' CHECK (
        review_status IN ('pending', 'approved', 'rejected')
    )
);

-- Time-aware lane rules. Times are local Nagpur time (IST, HH:MM).
-- days: 'daily' or a comma list such as 'mon,tue,wed,thu,fri,sat'.
-- If end_time <= start_time the window runs past midnight.
CREATE TABLE IF NOT EXISTS spot_rule (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    spot_id INTEGER NOT NULL,
    days TEXT NOT NULL DEFAULT 'daily',
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('no_parking', 'vehicle_limit', 'note')),
    text TEXT NOT NULL,
    FOREIGN KEY (spot_id) REFERENCES parking_spot(id)
);

CREATE TABLE IF NOT EXISTS confirmation (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    spot_id INTEGER NOT NULL,
    device_id TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('still_accurate', 'changed')),
    created_at TEXT NOT NULL,
    FOREIGN KEY (spot_id) REFERENCES parking_spot(id)
);

CREATE TABLE IF NOT EXISTS outcome (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    spot_id INTEGER NOT NULL,
    outcome TEXT NOT NULL CHECK (outcome IN ('parked', 'lane_full', 'not_found')),
    device_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (spot_id) REFERENCES parking_spot(id)
);

-- Anonymous demand search log: rounded to 3 decimals (~110 m), no device_id or personal info
CREATE TABLE IF NOT EXISTS search_event (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    query TEXT NOT NULL DEFAULT '',
    result_count INTEGER NOT NULL,
    lat_rounded REAL NOT NULL,
    lng_rounded REAL NOT NULL,
    created_at TEXT NOT NULL
);

-- Admin audit trail for approvals, rejections, and field-check edits
CREATE TABLE IF NOT EXISTS audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    action TEXT NOT NULL,
    target TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

-- Shared anonymous occupancy records so everyone sees when a spot is occupied
CREATE TABLE IF NOT EXISTS active_parking (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    spot_id INTEGER NOT NULL,
    device_id TEXT NOT NULL,
    parked_at TEXT NOT NULL,
    released_at TEXT,
    FOREIGN KEY (spot_id) REFERENCES parking_spot(id)
);

-- Crowdsourced / field-checked spot tags
CREATE TABLE IF NOT EXISTS spot_tag (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    spot_id INTEGER NOT NULL,
    tag TEXT NOT NULL CHECK (
        tag IN (
            'guard_present',
            'well_lit',
            'narrow_lane',
            'shaded',
            'near_clinic_or_atm'
        )
    ),
    source TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (spot_id) REFERENCES parking_spot(id)
);

-- Rule & attribute history per spot ("What changed")
CREATE TABLE IF NOT EXISTS spot_change_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    spot_id INTEGER NOT NULL,
    field TEXT NOT NULL,
    old_value TEXT NOT NULL DEFAULT '',
    new_value TEXT NOT NULL DEFAULT '',
    changed_at TEXT NOT NULL,
    via_report_id INTEGER,
    FOREIGN KEY (spot_id) REFERENCES parking_spot(id)
);

-- Admin notice board with display windows
CREATE TABLE IF NOT EXISTS notice (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    affected_spot_ids TEXT NOT NULL DEFAULT '[]',
    starts_at TEXT NOT NULL,
    ends_at TEXT NOT NULL,
    created_at TEXT NOT NULL
);

-- Anonymous relief counter: taps on "Open walking directions" (no personal data)
CREATE TABLE IF NOT EXISTS direction_tap (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    spot_id INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (spot_id) REFERENCES parking_spot(id)
);
"""


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db() -> None:
    with get_connection() as conn:
        conn.executescript(SCHEMA_SQL)
        # Safely migrate existing SQLite DBs created before Step 5
        columns = {
            str(row["name"])
            for row in conn.execute("PRAGMA table_info(parking_spot)").fetchall()
        }
        if "needs_manual_check" not in columns:
            conn.execute(
                "ALTER TABLE parking_spot ADD COLUMN needs_manual_check INTEGER NOT NULL DEFAULT 0"
            )
        if "photo_url" not in columns:
            conn.execute("ALTER TABLE parking_spot ADD COLUMN photo_url TEXT")
        if "checker_initials" not in columns:
            conn.execute("ALTER TABLE parking_spot ADD COLUMN checker_initials TEXT")
        if "access_confirmed" not in columns:
            conn.execute(
                "ALTER TABLE parking_spot ADD COLUMN access_confirmed INTEGER NOT NULL DEFAULT 0"
            )
        if "rules_read_on_site" not in columns:
            conn.execute(
                "ALTER TABLE parking_spot ADD COLUMN rules_read_on_site INTEGER NOT NULL DEFAULT 0"
            )
        if "max_stay_minutes" not in columns:
            conn.execute("ALTER TABLE parking_spot ADD COLUMN max_stay_minutes INTEGER")
        if "entry_hint" not in columns:
            conn.execute("ALTER TABLE parking_spot ADD COLUMN entry_hint TEXT")
        if "entry_photo_url" not in columns:
            conn.execute("ALTER TABLE parking_spot ADD COLUMN entry_photo_url TEXT")
        if "partner_token" not in columns:
            conn.execute("ALTER TABLE parking_spot ADD COLUMN partner_token TEXT")

        # Ensure every spot has a partner_token
        missing_tokens = conn.execute(
            "SELECT id FROM parking_spot WHERE partner_token IS NULL OR partner_token = ''"
        ).fetchall()
        for row in missing_tokens:
            sid = int(row["id"])
            conn.execute(
                "UPDATE parking_spot SET partner_token = ? WHERE id = ?",
                (f"partner-lane-{sid}", sid),
            )

        # Migrate report table if created before 'add_tag' / proposed_tag / note existed
        rep_sql_row = conn.execute(
            "SELECT sql FROM sqlite_master WHERE type='table' AND name='report'"
        ).fetchone()
        rep_sql = str(rep_sql_row["sql"]) if rep_sql_row and rep_sql_row["sql"] else ""
        if "'add_tag'" not in rep_sql:
            conn.execute("PRAGMA foreign_keys = OFF;")
            conn.execute("ALTER TABLE report RENAME TO report_legacy;")
            conn.execute(
                """
                CREATE TABLE report (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    spot_id INTEGER NOT NULL,
                    type TEXT NOT NULL CHECK (
                        type IN (
                            'full',
                            'access_blocked',
                            'rule_changed',
                            'details_incorrect',
                            'open',
                            'add_tag'
                        )
                    ),
                    device_id TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    review_status TEXT NOT NULL DEFAULT 'pending' CHECK (
                        review_status IN ('pending', 'approved', 'rejected')
                    ),
                    proposed_tag TEXT,
                    note TEXT,
                    FOREIGN KEY (spot_id) REFERENCES parking_spot(id)
                );
                """
            )
            conn.execute(
                """
                INSERT INTO report (id, spot_id, type, device_id, created_at, review_status)
                SELECT id, spot_id, type, device_id, created_at, review_status
                FROM report_legacy;
                """
            )
            conn.execute("DROP TABLE report_legacy;")
            conn.execute("PRAGMA foreign_keys = ON;")

        conn.commit()


def walking_distance_metres(
    lat1: float, lng1: float, lat2: float, lng2: float
) -> int:
    """
    Estimate walking distance in metres using Haversine straight-line distance
    multiplied by a 1.25 street-grid detour factor.
    """
    earth_radius_m = 6_371_000.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lng2 - lng1)

    a = (
        math.sin(delta_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    straight_line_m = earth_radius_m * c
    return max(10, int(round(straight_line_m * 1.25)))
