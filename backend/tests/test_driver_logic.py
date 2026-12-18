"""Tests for time-aware rule state and the confidence formula."""

from __future__ import annotations

import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from driver_logic import (  # noqa: E402
    IST,
    compute_confidence,
    compute_rule_state,
    decay_weight,
)


def ist(year: int, month: int, day: int, hour: int, minute: int = 0) -> datetime:
    """Build a UTC datetime from a local Nagpur (IST) wall-clock time."""
    return datetime(year, month, day, hour, minute, tzinfo=IST).astimezone(timezone.utc)


# 2026-12-16 is a Wednesday, 2026-12-20 is a Sunday
WED = (2026, 12, 16)
SUN = (2026, 12, 20)

SCHOOL_RULE = {
    "days": "mon,tue,wed,thu,fri,sat",
    "start_time": "08:00",
    "end_time": "10:00",
    "kind": "no_parking",
    "text": "No parking 8-10 AM",
}


# ---------------------------------------------------------------------------
# rule_state
# ---------------------------------------------------------------------------
def test_restricted_now_inside_window():
    state = compute_rule_state([SCHOOL_RULE], ist(*WED, 9, 0))
    assert state["rule_state"] == "restricted_now"
    assert state["rule_minutes_until"] == 0
    assert state["rule_active_until"] == "2026-12-16T04:30:00Z"  # 10:00 IST


def test_restriction_starts_in_n_min():
    state = compute_rule_state([SCHOOL_RULE], ist(*WED, 7, 35))
    assert state["rule_state"] == "restriction_starts_in_25_min"
    assert state["rule_state_kind"] == "restriction_soon"
    assert state["rule_minutes_until"] == 25


def test_far_future_restriction_is_not_listed_as_soon():
    state = compute_rule_state([SCHOOL_RULE], ist(*WED, 12, 0))
    assert state["rule_state"] == "no_restriction_listed"
    # Tomorrow's 8 AM window is still returned for the park timer (within 24 h)
    assert len(state["rule_windows"]) == 1


def test_rule_ignored_on_non_matching_day():
    state = compute_rule_state([SCHOOL_RULE], ist(*SUN, 9, 0))
    assert state["rule_state"] == "no_restriction_listed"


def test_end_boundary_is_exclusive():
    state = compute_rule_state([SCHOOL_RULE], ist(*WED, 10, 0))
    assert state["rule_state"] == "no_restriction_listed"


def test_notes_never_restrict():
    note = {**SCHOOL_RULE, "kind": "note", "start_time": "00:00", "end_time": "23:59"}
    state = compute_rule_state([note], ist(*WED, 9, 0))
    assert state["rule_state"] == "no_restriction_listed"
    assert state["rule_windows"] == []


def test_overnight_window_after_midnight():
    overnight = {
        "days": "daily",
        "start_time": "20:00",
        "end_time": "07:00",
        "kind": "no_parking",
        "text": "No overnight parking",
    }
    assert compute_rule_state([overnight], ist(*WED, 2, 0))["rule_state"] == "restricted_now"
    assert compute_rule_state([overnight], ist(*WED, 22, 0))["rule_state"] == "restricted_now"
    assert compute_rule_state([overnight], ist(*WED, 19, 30))["rule_state"] == (
        "restriction_starts_in_30_min"
    )


def test_no_rules_means_no_restriction_listed():
    state = compute_rule_state([], ist(*WED, 9, 0))
    assert state["rule_state"] == "no_restriction_listed"
    assert state["rule_minutes_until"] is None


# ---------------------------------------------------------------------------
# confidence
# ---------------------------------------------------------------------------
NOW = ist(*WED, 18, 0)


def test_decay_half_life_is_two_days():
    assert decay_weight(0) == pytest.approx(1.0)
    assert decay_weight(48) == pytest.approx(0.5)
    assert decay_weight(96) == pytest.approx(0.25)


def test_fresh_field_check_is_checked_today():
    result = compute_confidence(NOW - timedelta(hours=2), [], [], NOW)
    assert result["confidence_level"] == "checked"
    assert result["confidence_label"] == "Checked today"


def test_one_day_old_check():
    result = compute_confidence(NOW - timedelta(hours=30), [], [], NOW)
    assert result["confidence_label"] == "Checked 1 day ago"
    assert result["confidence_score"] == pytest.approx(0.5 ** (30 / 48), abs=1e-3)


def test_old_check_needs_recheck():
    # 3 days -> weight 0.354 < 0.5 threshold
    result = compute_confidence(NOW - timedelta(days=3), [], [], NOW)
    assert result["confidence_level"] == "needs_recheck"
    assert result["confidence_label"] == "Needs re-check"


def test_driver_confirmations_today_counted_by_distinct_device():
    confirmations = [
        {"kind": "still_accurate", "device_id": "a", "created_at": NOW - timedelta(hours=1)},
        {"kind": "still_accurate", "device_id": "a", "created_at": NOW - timedelta(hours=2)},
        {"kind": "still_accurate", "device_id": "b", "created_at": NOW - timedelta(hours=3)},
    ]
    result = compute_confidence(NOW - timedelta(days=8), confirmations, [], NOW)
    assert result["drivers_today"] == 2
    assert result["confidence_label"] == "Confirmed by 2 drivers today"


def test_single_driver_label_is_singular():
    confirmations = [
        {"kind": "still_accurate", "device_id": "a", "created_at": NOW - timedelta(minutes=5)}
    ]
    result = compute_confidence(NOW - timedelta(days=8), confirmations, [], NOW)
    assert result["confidence_label"] == "Confirmed by 1 driver today"


def test_confirmation_refreshes_checked_age():
    # Yesterday's confirmation (previous IST day) on an old field check
    confirmations = [
        {"kind": "still_accurate", "device_id": "a", "created_at": NOW - timedelta(hours=26)}
    ]
    result = compute_confidence(NOW - timedelta(days=6), confirmations, [], NOW)
    assert result["confidence_level"] == "checked"
    assert result["confidence_label"] == "Checked 1 day ago"


def test_changed_confirmation_pushes_to_needs_recheck():
    confirmations = [
        {"kind": "changed", "device_id": "a", "created_at": NOW - timedelta(minutes=10)}
    ]
    result = compute_confidence(NOW - timedelta(hours=1), confirmations, [], NOW)
    assert result["confidence_level"] == "needs_recheck"


def test_negative_reports_lower_score_and_observations_raise_it():
    base = compute_confidence(NOW - timedelta(hours=40), [], [], NOW)["confidence_score"]
    with_problem = compute_confidence(
        NOW - timedelta(hours=40),
        [],
        [{"type": "rule_changed", "created_at": NOW - timedelta(hours=1)}],
        NOW,
    )
    with_observation = compute_confidence(
        NOW - timedelta(hours=40),
        [],
        [{"type": "open", "created_at": NOW - timedelta(hours=1)}],
        NOW,
    )
    assert with_problem["confidence_score"] < base
    assert with_observation["confidence_score"] > base
    assert with_problem["confidence_level"] == "needs_recheck"


@pytest.mark.parametrize("hours", [1, 30, 80, 200])
def test_labels_never_use_forbidden_words(hours):
    label = compute_confidence(NOW - timedelta(hours=hours), [], [], NOW)["confidence_label"]
    for word in ("live", "available now", "verified", "legal"):
        assert word not in label.lower()
