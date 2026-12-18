import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Bookmark,
  ChevronRight,
  Clock,
  Compass,
  FileText,
  Footprints,
  Megaphone,
  Scale,
  Tag,
} from "lucide-react";
import type { ParkingSpot } from "../types/spot";
import {
  formatPermissionStatus,
  formatPrice,
  formatRelativeTime,
  formatVehicles,
  isStaleReport,
} from "../lib/format";
import { useCompare } from "../context/CompareContext";
import { useFeedback } from "../context/FeedbackContext";
import { usePreferences } from "../context/PreferencesContext";
import { useSavedLanes } from "../context/SavedLanesContext";
import { useTrip } from "../context/TripContext";
import { DemoDataBadge } from "./DemoDataBanner";
import {
  ConfidenceBadge,
  FreshnessTierBadge,
  OccupiedBadge,
  RuleStateBadge,
} from "./RuleAndConfidenceBadges";
import { StatusBadge } from "./StatusBadge";

interface SpotCardProps {
  spot: ParkingSpot;
}

export function SpotCard({ spot }: SpotCardProps) {
  const { formatWalkLabel } = usePreferences();
  const { isSaved, toggleSaved } = useSavedLanes();
  const { isSelected, toggleCompare } = useCompare();
  const { isPreferredLane, togglePreferredLane } = useTrip();
  const { showToast } = useFeedback();

  const saved = isSaved(spot.id);
  const compared = isSelected(spot.id);
  const inTrip = isPreferredLane(spot.id);
  const stale = isStaleReport(spot.last_checked_at);
  const priceDisplay = formatPrice(spot.price_text, spot.price_verified);

  function handleTripToggle() {
    const res = togglePreferredLane(spot.id);
    if (res === "full") {
      showToast({
        variant: "rate_limit",
        title: "Trip holds up to 3 preferred lanes",
        message: "Remove one from My trip first.",
      });
    } else {
      showToast({
        variant: "success",
        title:
          res === "added" ? "Added to My trip" : "Removed from My trip",
        message: spot.name,
      });
    }
  }

  function handleSaveToggle() {
    const added = toggleSaved(spot.id);
    showToast({
      variant: "success",
      title: added ? "Saved lane" : "Removed from saved lanes",
      message: spot.name,
    });
  }

  function handleCompareToggle() {
    const res = toggleCompare(spot.id, spot.name);
    if (res === "full") {
      showToast({
        variant: "rate_limit",
        title: "You can compare up to 2 lanes",
        message: "Remove one from the Compare bar below first.",
      });
    } else {
      showToast({
        variant: "success",
        title:
          res === "added"
            ? "Added to compare"
            : "Removed from compare",
        message: spot.name,
      });
    }
  }

  return (
    <article
      className="rounded-2xl border p-4"
      style={{
        backgroundColor: "var(--color-bg-surface)",
        borderColor: spot.is_occupied
          ? "var(--color-status-full-marker)"
          : "var(--color-border-card)",
      }}
    >
      {spot.active_notices && spot.active_notices.length > 0 && (
        <div
          className="mb-3 flex items-start gap-2 rounded-xl border px-3 py-2 text-sm font-bold"
          style={{
            backgroundColor: "var(--color-demo-banner-bg)",
            borderColor: "var(--color-demo-banner-border)",
            color: "var(--color-demo-text)",
          }}
        >
          <Megaphone className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {spot.active_notices[0].title}: {spot.active_notices[0].body}
          </span>
        </div>
      )}

      {spot.is_occupied && (
        <div
          className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm font-bold"
          style={{
            backgroundColor: "var(--color-status-full-bg)",
            borderColor: "var(--color-status-full-marker)",
            color: "var(--color-status-full-text)",
          }}
        >
          <OccupiedBadge label={spot.occupancy_label || "Occupied"} />
          <span>
            {spot.occupied_since
              ? `Occupied since ${formatRelativeTime(spot.occupied_since)}`
              : "Currently reported occupied"}
          </span>
        </div>
      )}
      <div className="flex items-start justify-between gap-2">
        <Link
          to={`/spot/${spot.id}`}
          className="min-w-0 flex-1 rounded-lg no-underline"
          style={{ color: "inherit" }}
          aria-label={`View details for ${spot.name}`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3
              className="m-0 min-w-0 flex-1 break-words text-lg font-bold leading-snug"
              style={{ color: "var(--color-text-primary)" }}
            >
              {spot.name}
            </h3>
            <div className="flex shrink-0 items-center gap-1">
              {spot.is_demo && <DemoDataBadge />}
              <ChevronRight
                className="h-5 w-5 shrink-0"
                style={{ color: "var(--color-text-secondary)" }}
                aria-hidden="true"
              />
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1 font-semibold"
              style={{ color: "var(--color-text-primary)" }}
            >
              <Footprints className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {formatWalkLabel(spot.walking_distance_m, spot.walking_time_min)}
              </span>
            </span>
            <StatusBadge status={spot.status} label={spot.status_label} />
          </div>

          {/* Time-aware rule state + confidence + freshness tier (always icon + text) */}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <RuleStateBadge
              kind={spot.rule_state_kind}
              minutesUntil={spot.rule_minutes_until}
              ruleText={spot.rule_state_text}
              compact
            />
            <FreshnessTierBadge
              tier={spot.freshness_tier}
              label={spot.freshness_label}
            />
            <ConfidenceBadge
              level={spot.confidence_level}
              label={spot.confidence_label}
            />
          </div>

          <div
            className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            <span className="inline-flex items-center gap-1">
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Last checked: {formatRelativeTime(spot.last_checked_at)}
              </span>
            </span>
            <span className="inline-flex items-center gap-1">
              <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Source: {spot.source}</span>
            </span>
          </div>

          {stale && (
            <p
              className="mt-2 mb-0 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium"
              style={{
                backgroundColor: "var(--color-status-recent-bg)",
                color: "var(--color-status-recent-text)",
              }}
            >
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Older report — treat with care</span>
            </p>
          )}
        </Link>

        <div className="flex shrink-0 flex-col gap-2">
          <button
            type="button"
            onClick={handleSaveToggle}
            aria-pressed={saved}
            aria-label={
              saved
                ? `Remove ${spot.name} from saved lanes`
                : `Save ${spot.name}`
            }
            className="tap-target inline-flex items-center justify-center rounded-xl border"
            style={
              saved
                ? {
                    backgroundColor: "var(--color-header-bg)",
                    borderColor: "var(--color-header-bg)",
                    color: "var(--color-demo-bg)",
                  }
                : {
                    backgroundColor: "var(--color-bg-page)",
                    borderColor: "var(--color-border-subtle)",
                    color: "var(--color-text-primary)",
                  }
            }
          >
            <Bookmark
              className="h-5 w-5"
              fill={saved ? "currentColor" : "none"}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={handleCompareToggle}
            aria-pressed={compared}
            aria-label={
              compared
                ? `Remove ${spot.name} from comparison`
                : `Compare ${spot.name}`
            }
            title="Compare (up to 2 lanes)"
            className="tap-target inline-flex items-center justify-center rounded-xl border"
            style={
              compared
                ? {
                    backgroundColor: "var(--color-accent)",
                    borderColor: "var(--color-accent)",
                    color: "var(--color-accent-text)",
                  }
                : {
                    backgroundColor: "var(--color-bg-page)",
                    borderColor: "var(--color-border-subtle)",
                    color: "var(--color-text-primary)",
                  }
            }
          >
            <Scale className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleTripToggle}
            aria-pressed={inTrip}
            aria-label={
              inTrip
                ? `Remove ${spot.name} from My trip`
                : `Add ${spot.name} to My trip`
            }
            title="Add to My trip (up to 3 lanes)"
            className="tap-target inline-flex items-center justify-center rounded-xl border"
            style={
              inTrip
                ? {
                    backgroundColor: "var(--color-header-bg)",
                    borderColor: "var(--color-header-bg)",
                    color: "var(--color-header-text)",
                  }
                : {
                    backgroundColor: "var(--color-bg-page)",
                    borderColor: "var(--color-border-subtle)",
                    color: "var(--color-text-primary)",
                  }
            }
          >
            <Compass className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {spot.tags && spot.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {spot.tags.slice(0, 3).map((t) => (
            <span
              key={t.id}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-secondary)",
              }}
            >
              <Tag className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>
                {t.label} · {t.attribution}
              </span>
            </span>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <span
          className="rounded-lg px-2 py-1 text-sm font-medium"
          style={{
            backgroundColor: "var(--color-bg-surface-muted)",
            color: "var(--color-text-primary)",
          }}
        >
          {formatVehicles(spot.allowed_vehicles)}
        </span>
        <span
          className="rounded-lg px-2 py-1 text-sm font-medium"
          style={{
            backgroundColor: "var(--color-bg-surface-muted)",
            color: "var(--color-text-primary)",
          }}
        >
          ~{spot.capacity_estimate} spaces
        </span>
        <span
          className="rounded-lg px-2 py-1 text-sm font-medium"
          style={{
            backgroundColor: "var(--color-bg-surface-muted)",
            color: "var(--color-text-primary)",
          }}
        >
          Price: {priceDisplay}
        </span>
        <span
          className="rounded-lg px-2 py-1 text-sm font-medium"
          style={{
            backgroundColor: "var(--color-bg-surface-muted)",
            color: "var(--color-text-primary)",
          }}
        >
          {formatPermissionStatus(spot.permission_status)}
        </span>
      </div>
    </article>
  );
}
