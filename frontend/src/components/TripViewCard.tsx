import { Link } from "react-router-dom";
import { Compass, MapPin, X } from "lucide-react";
import type { ParkingSpot } from "../types/spot";
import { useTrip } from "../context/TripContext";
import { DemoDataBadge } from "./DemoDataBanner";
import {
  FreshnessTierBadge,
  OccupiedBadge,
  RuleStateBadge,
} from "./RuleAndConfidenceBadges";
import { StatusBadge } from "./StatusBadge";

interface TripViewCardProps {
  allSpots: ParkingSpot[];
}

/**
 * Trip view card on the home screen:
 * Displays saved destination + up to 3 preferred lanes with their rule state and freshness.
 */
export function TripViewCard({ allSpots }: TripViewCardProps) {
  const { trip, removePreferredLane } = useTrip();

  if (trip.preferredSpotIds.length === 0) return null;

  const preferredSpots = trip.preferredSpotIds
    .map((id) => allSpots.find((s) => s.id === id))
    .filter((s): s is ParkingSpot => Boolean(s));

  if (preferredSpots.length === 0) return null;

  return (
    <section
      aria-labelledby="trip-view-heading"
      className="mb-6 rounded-2xl border p-4"
      style={{
        backgroundColor: "var(--color-bg-surface)",
        borderColor: "var(--color-header-bg)",
      }}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="trip-view-heading"
            className="m-0 flex items-center gap-2 text-lg font-extrabold"
          >
            <Compass
              className="h-5 w-5 shrink-0"
              style={{ color: "var(--color-header-bg)" }}
              aria-hidden="true"
            />
            <span>My trip ({preferredSpots.length}/3 lanes)</span>
          </h2>
          <p
            className="m-0 flex items-center gap-1 text-sm font-medium"
            style={{ color: "var(--color-text-secondary)" }}
          >
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Destination: {trip.destinationName}</span>
          </p>
        </div>
        <DemoDataBadge />
      </div>

      <ul className="m-0 list-none space-y-2 p-0">
        {preferredSpots.map((spot) => (
          <li
            key={spot.id}
            className="flex flex-col gap-2 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between"
            style={{
              backgroundColor: "var(--color-bg-page)",
              borderColor: "var(--color-border-subtle)",
            }}
          >
            <div className="min-w-0 space-y-1">
              <Link
                to={`/spot/${spot.id}`}
                className="block truncate text-base font-bold underline"
                style={{ color: "var(--color-text-primary)" }}
              >
                {spot.name}
              </Link>
              <div className="flex flex-wrap items-center gap-1.5">
                {spot.is_occupied && (
                  <OccupiedBadge label={spot.occupancy_label || "Occupied"} />
                )}
                <StatusBadge status={spot.status} label={spot.status_label} />
                <RuleStateBadge
                  kind={spot.rule_state_kind}
                  minutesUntil={spot.rule_minutes_until}
                  compact
                />
                <FreshnessTierBadge
                  tier={spot.freshness_tier}
                  label={spot.freshness_label}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => removePreferredLane(spot.id)}
              aria-label={`Remove ${spot.name} from My trip`}
              className="tap-target inline-flex shrink-0 items-center justify-center gap-1 rounded-xl border px-3 text-sm font-bold"
              style={{
                backgroundColor: "var(--color-bg-surface)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Remove</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
