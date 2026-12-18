import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Bookmark,
  ChevronRight,
  Clock,
  FileText,
  Footprints,
  Scale,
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
import { DemoDataBadge } from "./DemoDataBanner";
import { ConfidenceBadge, RuleStateBadge } from "./RuleAndConfidenceBadges";
import { StatusBadge } from "./StatusBadge";

interface SpotCardProps {
  spot: ParkingSpot;
}

export function SpotCard({ spot }: SpotCardProps) {
  const { formatWalkLabel } = usePreferences();
  const { isSaved, toggleSaved } = useSavedLanes();
  const { isSelected, toggleCompare } = useCompare();
  const { showToast } = useFeedback();

  const saved = isSaved(spot.id);
  const compared = isSelected(spot.id);
  const stale = isStaleReport(spot.last_checked_at);
  const priceDisplay = formatPrice(spot.price_text, spot.price_verified);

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
        borderColor: "var(--color-border-card)",
      }}
    >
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

          {/* Time-aware rule state + confidence (always icon + text) */}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <RuleStateBadge
              kind={spot.rule_state_kind}
              minutesUntil={spot.rule_minutes_until}
              ruleText={spot.rule_state_text}
              compact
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
        </div>
      </div>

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
