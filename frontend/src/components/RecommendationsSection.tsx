import { Link } from "react-router-dom";
import {
  AlertCircle,
  ChevronRight,
  Clock,
  Footprints,
  Info,
  Loader2,
} from "lucide-react";
import type { RecommendedSpot, SelectedVehicle } from "../types/spot";
import { formatRelativeTime } from "../lib/format";
import { DemoDataBadge } from "./DemoDataBanner";
import {
  ConfidenceBadge,
  OccupiedBadge,
  RuleStateBadge,
} from "./RuleAndConfidenceBadges";
import { StatusBadge } from "./StatusBadge";

interface RecommendationsSectionProps {
  vehicle: SelectedVehicle;
  recommendations: RecommendedSpot[];
  isLoading: boolean;
  error: string;
}

export function RecommendationsSection({
  vehicle,
  recommendations,
  isLoading,
  error,
}: RecommendationsSectionProps) {
  const vehicleLabel = vehicle === "2W" ? "two-wheelers" : "cars";

  return (
    <section aria-labelledby="best-nearby-heading" className="mb-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="best-nearby-heading" className="m-0 text-xl font-bold">
            Best nearby side lanes
          </h2>
          <p
            className="m-0 text-sm font-medium"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Ranked for {vehicleLabel} by walk distance, lane access, fit, and
            freshness
          </p>
        </div>
        <span
          className="rounded-full px-3 py-1 text-sm font-bold"
          style={{
            backgroundColor: "var(--color-bg-surface-muted)",
            color: "var(--color-text-primary)",
          }}
        >
          Top 3
        </span>
      </div>

      {isLoading && (
        <div
          className="flex items-center gap-3 rounded-2xl border p-4"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-subtle)",
          }}
          role="status"
          aria-live="polite"
        >
          <Loader2
            className="h-5 w-5 animate-spin shrink-0"
            style={{ color: "var(--color-accent)" }}
            aria-hidden="true"
          />
          <span className="font-medium">
            Ranking nearby side lanes for {vehicleLabel}...
          </span>
        </div>
      )}

      {!isLoading && error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border p-4"
          style={{
            backgroundColor: "var(--color-status-full-bg)",
            borderColor: "var(--color-status-full-marker)",
            color: "var(--color-status-full-text)",
          }}
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p className="m-0 text-base font-medium">{error}</p>
        </div>
      )}

      {!isLoading && !error && recommendations.length === 0 && (
        <div
          className="rounded-2xl border p-4 text-base"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-subtle)",
            color: "var(--color-text-secondary)",
          }}
        >
          No unrestricted demo side lanes match this vehicle type right now.
        </div>
      )}

      {!isLoading && !error && recommendations.length > 0 && (
        <ol className="m-0 list-none space-y-3 p-0">
          {recommendations.map((spot, index) => (
            <li key={spot.id}>
              <article
                className="rounded-2xl border"
                style={{
                  backgroundColor: "var(--color-bg-surface)",
                  borderColor: "var(--color-border-card)",
                }}
              >
                <Link
                  to={`/spot/${spot.id}`}
                  className="block rounded-2xl p-4 no-underline"
                  style={{ color: "inherit" }}
                  aria-label={`Recommendation ${index + 1}: ${spot.name}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold"
                        style={{
                          backgroundColor: "var(--color-header-bg)",
                          color: "var(--color-header-text)",
                        }}
                        aria-hidden="true"
                      >
                        {index + 1}
                      </span>
                      <h3
                        className="m-0 min-w-0 break-words text-lg font-bold leading-snug"
                        style={{ color: "var(--color-text-primary)" }}
                      >
                        {spot.name}
                      </h3>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {spot.is_demo && <DemoDataBadge />}
                      <ChevronRight
                        className="h-5 w-5 shrink-0"
                        style={{ color: "var(--color-text-secondary)" }}
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Footprints
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {spot.walking_time_min} min · {spot.walking_distance_m}{" "}
                        m walk
                      </span>
                    </span>
                    <StatusBadge
                      status={spot.status}
                      label={spot.status_label}
                    />
                    {spot.is_occupied && (
                      <OccupiedBadge label={spot.occupancy_label || "Occupied"} />
                    )}
                    <RuleStateBadge
                      kind={spot.rule_state_kind}
                      minutesUntil={spot.rule_minutes_until}
                      compact
                    />
                    <ConfidenceBadge
                      level={spot.confidence_level}
                      label={spot.confidence_label}
                    />
                    <span
                      className="inline-flex items-center gap-1 text-sm font-medium"
                      style={{ color: "var(--color-text-secondary)" }}
                    >
                      <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        Last checked: {formatRelativeTime(spot.last_checked_at)}
                      </span>
                    </span>
                  </div>

                  <p
                    className="mt-3 mb-0 flex items-start gap-2 rounded-xl px-3 py-2 text-base font-medium"
                    style={{
                      backgroundColor: "var(--color-bg-surface-muted)",
                      color: "var(--color-text-primary)",
                    }}
                  >
                    <Info
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: "var(--color-header-bg)" }}
                      aria-hidden="true"
                    />
                    <span>{spot.why_recommended}</span>
                  </p>
                </Link>
              </article>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
