"""
Pure, testable driver logic for ParkEase Nagpur (no database access here).

- compute_rule_state(): time-aware lane rules -> restricted_now /
  restriction_starts_in_N_min / no_restriction_listed
- compute_confidence(): decayed confidence label from field checks,
  driver confirmations and reports.

Wording rules: never "live", "available now", "verified" or "legal".
"""

from __future__ import annotations

import math
from datetime import datetime, time, timedelta, timezone
from typing import Any, Iterable, Mapping

# Nagpur local time (fixed offset, India has no DST)
IST = timezone(timedelta(hours=5, minutes=30))

HALF_LIFE_HOURS = 48.0  # ~2 days
SOON_WINDOW_MIN = 120  # "starts in N min" only if within 2 hours
WINDOW_HORIZON_HOURS = 24  # upcoming windows returned for the park timer
RESTRICTIVE_KINDS = {"no_parking", "vehicle_limit"}
DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]

CONFIDENCE_THRESHOLD = 0.5
POSITIVE_REPORT_TYPES = {"open", "full"}  # someone observed the lane recently
NEGATIVE_REPORT_TYPES = {"access_blocked", "rule_changed", "details_incorrect"}
REPORT_OBSERVATION_WEIGHT = 0.5


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def to_utc_iso(dt: datetime) -> str:
    return (
        dt.astimezone(timezone.utc)
        .replace(microsecond=0)
        .isoformat()
        .replace("+00:00", "Z")
    )


def parse_utc_iso(ts: str) -> datetime:
    dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def parse_days(days: str) -> set[int]:
    value = (days or "").strip().lower()
    if value in ("", "daily", "all", "*"):
        return set(range(7))
    result: set[int] = set()
    for part in value.split(","):
        key = part.strip()[:3]
        if key in DAY_KEYS:
            result.add(DAY_KEYS.index(key))
    return result


def parse_hhmm(value: str) -> time:
    hours, minutes = value.strip().split(":")[:2]
    return time(int(hours), int(minutes))


def rule_windows(
    rule: Mapping[str, Any],
    now_local: datetime,
    horizon_hours: int = WINDOW_HORIZON_HOURS,
) -> list[tuple[datetime, datetime]]:
    """Concrete (start, end) windows for a rule that are active now or start
    within the horizon. Handles windows that cross midnight."""
    days = parse_days(str(rule["days"]))
    start_t = parse_hhmm(str(rule["start_time"]))
    end_t = parse_hhmm(str(rule["end_time"]))
    windows: list[tuple[datetime, datetime]] = []

    for offset in range(-1, 3):
        day = now_local.date() + timedelta(days=offset)
        if day.weekday() not in days:
            continue
        start = datetime.combine(day, start_t, tzinfo=now_local.tzinfo)
        end = datetime.combine(day, end_t, tzinfo=now_local.tzinfo)
        if end <= start:
            end += timedelta(days=1)
        if end <= now_local:
            continue
        if start - now_local > timedelta(hours=horizon_hours):
            continue
        windows.append((start, end))
    return windows


# ---------------------------------------------------------------------------
# Rule state
# ---------------------------------------------------------------------------
def compute_rule_state(
    rules: Iterable[Mapping[str, Any]],
    now_utc: datetime,
    soon_minutes: int = SOON_WINDOW_MIN,
) -> dict[str, Any]:
    now_local = now_utc.astimezone(IST)
    active: list[dict[str, Any]] = []
    upcoming: list[dict[str, Any]] = []
    all_windows: list[dict[str, Any]] = []

    for rule in rules:
        if str(rule["kind"]) not in RESTRICTIVE_KINDS:
            continue
        for start, end in rule_windows(rule, now_local):
            entry = {
                "start": start,
                "end": end,
                "kind": str(rule["kind"]),
                "text": str(rule["text"]),
            }
            all_windows.append(entry)
            if start <= now_local < end:
                active.append(entry)
            else:
                upcoming.append(entry)

    all_windows.sort(key=lambda w: w["start"])
    serialized = [
        {
            "start": to_utc_iso(w["start"]),
            "end": to_utc_iso(w["end"]),
            "kind": w["kind"],
            "text": w["text"],
        }
        for w in all_windows
    ]

    if active:
        current = max(active, key=lambda w: w["end"])
        return {
            "rule_state": "restricted_now",
            "rule_state_kind": "restricted_now",
            "rule_minutes_until": 0,
            "rule_state_text": current["text"],
            "rule_active_until": to_utc_iso(current["end"]),
            "rule_windows": serialized,
        }

    if upcoming:
        nxt = min(upcoming, key=lambda w: w["start"])
        minutes = max(1, math.ceil((nxt["start"] - now_local).total_seconds() / 60))
        if minutes <= soon_minutes:
            return {
                "rule_state": f"restriction_starts_in_{minutes}_min",
                "rule_state_kind": "restriction_soon",
                "rule_minutes_until": minutes,
                "rule_state_text": nxt["text"],
                "rule_active_until": None,
                "rule_windows": serialized,
            }

    return {
        "rule_state": "no_restriction_listed",
        "rule_state_kind": "no_restriction_listed",
        "rule_minutes_until": None,
        "rule_state_text": None,
        "rule_active_until": None,
        "rule_windows": serialized,
    }


# ---------------------------------------------------------------------------
# Confidence
# ---------------------------------------------------------------------------
def decay_weight(age_hours: float, half_life_hours: float = HALF_LIFE_HOURS) -> float:
    return math.pow(0.5, max(0.0, age_hours) / half_life_hours)


def _age_hours(ts: datetime, now_utc: datetime) -> float:
    return (now_utc - ts).total_seconds() / 3600.0


def compute_confidence(
    last_checked_at: datetime,
    confirmations: Iterable[Mapping[str, Any]],
    reports: Iterable[Mapping[str, Any]],
    now_utc: datetime,
) -> dict[str, Any]:
    """
    confirmations: {"kind": "still_accurate"|"changed", "created_at": datetime, "device_id": str}
    reports:       {"type": <report type>, "created_at": datetime}  (rejected reports excluded by caller)

    positive = w(field check) + sum w(still_accurate) + 0.5 * sum w(open/full reports)
    negative = sum w(changed) + sum w(access_blocked/rule_changed/details_incorrect)
    w(age)   = 0.5 ** (age_hours / 48)
    score    = positive - negative
    """
    positive = decay_weight(_age_hours(last_checked_at, now_utc))
    negative = 0.0
    latest_check = last_checked_at
    today_local = now_utc.astimezone(IST).date()
    devices_today: set[str] = set()

    for item in confirmations:
        ts: datetime = item["created_at"]
        weight = decay_weight(_age_hours(ts, now_utc))
        if item["kind"] == "still_accurate":
            positive += weight
            if ts > latest_check:
                latest_check = ts
            if ts.astimezone(IST).date() == today_local:
                devices_today.add(str(item.get("device_id", "")))
        elif item["kind"] == "changed":
            negative += weight

    for item in reports:
        ts = item["created_at"]
        weight = decay_weight(_age_hours(ts, now_utc))
        if item["type"] in POSITIVE_REPORT_TYPES:
            positive += REPORT_OBSERVATION_WEIGHT * weight
        elif item["type"] in NEGATIVE_REPORT_TYPES:
            negative += weight

    score = positive - negative
    drivers_today = len(devices_today)
    days_since_check = max(0, int(_age_hours(latest_check, now_utc) // 24))

    if drivers_today > 0 and score >= CONFIDENCE_THRESHOLD:
        level = "confirmed_today"
        label = (
            "Confirmed by 1 driver today"
            if drivers_today == 1
            else f"Confirmed by {drivers_today} drivers today"
        )
    elif score >= CONFIDENCE_THRESHOLD:
        level = "checked"
        if days_since_check == 0:
            label = "Checked today"
        elif days_since_check == 1:
            label = "Checked 1 day ago"
        else:
            label = f"Checked {days_since_check} days ago"
    else:
        level = "needs_recheck"
        label = "Needs re-check"

    return {
        "confidence_level": level,
        "confidence_label": label,
        "confidence_score": round(score, 3),
        "drivers_today": drivers_today,
        "days_since_check": days_since_check,
    }


# ---------------------------------------------------------------------------
# Freshness tiers
# ---------------------------------------------------------------------------
def compute_freshness_tier(
    last_checked_at: datetime,
    source: str,
    now_utc: datetime,
) -> dict[str, str]:
    """
    Compute freshness tier from last_checked_at and source:
    - <= 7 days AND source indicates a team field check -> "Field-checked this week"
    - <= 30 days -> "Checked this month"
    - > 30 days  -> "Older, re-check needed"
    """
    age_days = max(0.0, (now_utc - last_checked_at).total_seconds() / 86400.0)
    is_field_check = "field check" in (source or "").lower()

    if age_days <= 7.0 and is_field_check:
        return {
            "freshness_tier": "field_checked_this_week",
            "freshness_label": "Field-checked this week",
        }
    if age_days <= 30.0:
        return {
            "freshness_tier": "checked_this_month",
            "freshness_label": "Checked this month",
        }
    return {
        "freshness_tier": "older_recheck_needed",
        "freshness_label": "Older, re-check needed",
    }


# ---------------------------------------------------------------------------
# Peak reported pattern
# ---------------------------------------------------------------------------
PEAK_MIN_REPORTS = 5


def _format_hour_12(hour_24: int) -> str:
    h = hour_24 % 24
    if h == 0:
        return "12 am"
    if h < 12:
        return f"{h} am"
    if h == 12:
        return "12 pm"
    return f"{h - 12} pm"


def compute_peak_pattern(
    report_timestamps: Iterable[datetime],
    min_reports: int = PEAK_MIN_REPORTS,
) -> dict[str, Any]:
    """
    Find the 3-hour local Nagpur (IST) window with the highest report cluster.
    Only shows a pattern when at least min_reports (5) reports exist.
    """
    stamps = list(report_timestamps)
    total = len(stamps)
    if total < min_reports:
        return {
            "peak_pattern_count": total,
            "peak_pattern_label": "Not enough reports yet",
        }

    hour_counts = [0] * 24
    for ts in stamps:
        local_hour = ts.astimezone(IST).hour
        hour_counts[local_hour] += 1

    best_start = 0
    best_sum = -1
    for start_hour in range(24):
        window_sum = (
            hour_counts[start_hour]
            + hour_counts[(start_hour + 1) % 24]
            + hour_counts[(start_hour + 2) % 24]
        )
        if window_sum > best_sum:
            best_sum = window_sum
            best_start = start_hour

    start_label = _format_hour_12(best_start)
    end_label = _format_hour_12((best_start + 3) % 24)
    return {
        "peak_pattern_count": total,
        "peak_pattern_label": (
            f"Reports cluster around {start_label} to {end_label} "
            f"(based on {total} reports)"
        ),
    }


# ---------------------------------------------------------------------------
# Plan-ahead stay filtering, tag labels, notice windows & Scout badges
# ---------------------------------------------------------------------------
ALLOWED_TAGS: dict[str, str] = {
    "guard_present": "Guard present",
    "well_lit": "Well lit",
    "narrow_lane": "Narrow lane",
    "shaded": "Shaded",
    "near_clinic_or_atm": "Near clinic or ATM",
}


def allows_stay_length(
    max_stay_minutes: int | None,
    requested_stay_minutes: int | None,
) -> bool:
    """Exclude lanes whose posted time limit is shorter than the requested stay."""
    if requested_stay_minutes is None:
        return True
    if max_stay_minutes is None:
        return True
    return max_stay_minutes >= requested_stay_minutes


def active_notices_for_spot(
    notices: Iterable[Mapping[str, Any]],
    spot_id: int,
    at_utc: datetime,
) -> list[dict[str, Any]]:
    """
    Return notices active at `at_utc` (starts_at <= at_utc <= ends_at) that
    apply to `spot_id` (empty affected_spot_ids means all Dharampeth lanes).
    """
    matched: list[dict[str, Any]] = []
    for n in notices:
        starts = (
            n["starts_at"]
            if isinstance(n["starts_at"], datetime)
            else parse_utc_iso(str(n["starts_at"]))
        )
        ends = (
            n["ends_at"]
            if isinstance(n["ends_at"], datetime)
            else parse_utc_iso(str(n["ends_at"]))
        )
        if not (starts <= at_utc <= ends):
            continue
        affected = n.get("affected_spot_ids") or []
        if len(affected) == 0 or spot_id in affected:
            matched.append(
                {
                    "id": int(n["id"]),
                    "title": str(n["title"]),
                    "body": str(n["body"]),
                    "starts_at": to_utc_iso(starts),
                    "ends_at": to_utc_iso(ends),
                }
            )
    return matched


def format_tag_attribution(source: str, created_at: datetime, now_utc: datetime) -> str:
    """Format e.g. 'Reported by field check, 3 days ago'."""
    diff_sec = max(0, int((now_utc - created_at).total_seconds()))
    diff_min = diff_sec // 60
    if diff_min < 60:
        age = "just now" if diff_min < 1 else f"{diff_min} min ago"
    else:
        diff_hr = diff_min // 60
        if diff_hr < 24:
            age = "1 hr ago" if diff_hr == 1 else f"{diff_hr} hr ago"
        else:
            diff_days = diff_hr // 24
            age = "1 day ago" if diff_days == 1 else f"{diff_days} days ago"
    clean_source = (source or "field check").strip().lower()
    if "field" in clean_source:
        src_label = "field check"
    elif "local" in clean_source:
        src_label = "local contact"
    else:
        src_label = "community report"
    return f"Reported by {src_label}, {age}"


def compute_scout_badge(approved_suggestions_count: int) -> dict[str, Any] | None:
    """Private per-device Lane Scout badge (no names, no public leaderboard)."""
    if approved_suggestions_count <= 0:
        return None
    if approved_suggestions_count >= 5:
        tier = "Dharampeth Pathfinder"
    elif approved_suggestions_count >= 3:
        tier = "Senior Lane Scout"
    else:
        tier = "Lane Scout"
    return {
        "title": tier,
        "approved_suggestions": approved_suggestions_count,
    }
