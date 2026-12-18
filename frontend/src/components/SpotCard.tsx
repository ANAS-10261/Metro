import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ChevronRight,
  Clock,
  FileText,
  Footprints,
} from "lucide-react";
import type { ParkingSpot } from "../types/spot";
import {
  formatPermissionStatus,
  formatPrice,
  formatRelativeTime,
  formatVehicles,
  isStaleReport,
} from "../lib/format";
import { DemoDataBadge } from "./DemoDataBanner";
import { StatusBadge } from "./StatusBadge";

interface SpotCardProps {
  spot: ParkingSpot;
}

export function SpotCard({ spot }: SpotCardProps) {
  const stale = isStaleReport(spot.last_checked_at);
  const priceDisplay = formatPrice(spot.price_text, spot.price_verified);

  return (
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

      <div className="mt-2 flex flex-wrap items-center gap-3">
        <span
          className="inline-flex items-center gap-1 font-semibold"
          style={{ color: "var(--color-text-primary)" }}
        >
          <Footprints className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {spot.walking_time_min} min · {spot.walking_distance_m} m walk
          </span>
        </span>
        <StatusBadge status={spot.status} label={spot.status_label} />
      </div>

      <div
        className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-base"
        style={{ color: "var(--color-text-secondary)" }}
      >
        <span className="inline-flex items-center gap-1">
          <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Last checked: {formatRelativeTime(spot.last_checked_at)}</span>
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
      </Link>
    </article>
  );
}
