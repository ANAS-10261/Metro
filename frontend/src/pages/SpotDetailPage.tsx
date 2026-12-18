import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ExternalLink,
  Flag,
  Footprints,
  HelpCircle,
  Info,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { fetchSpotById, SpotNotFoundError } from "../lib/api";
import {
  formatAbsoluteTime,
  formatPermissionPlainWords,
  formatPrice,
  formatRelativeTime,
  formatVehicles,
  isOlderThanThreeDays,
} from "../lib/format";
import {
  DEMO_BUSY_STREET_STOP,
  type OriginPoint,
  type ParkingSpot,
} from "../types/spot";
import { DemoDataBadge } from "../components/DemoDataBanner";
import { StatusBadge } from "../components/StatusBadge";
import { WalkingRouteMap } from "../components/WalkingRouteMap";

type LoadState = "loading" | "ready" | "not_found" | "error";

export function SpotDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [spot, setSpot] = useState<ParkingSpot | null>(null);
  const [origin, setOrigin] = useState<OriginPoint>(DEMO_BUSY_STREET_STOP);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [reloadCount, setReloadCount] = useState<number>(0);

  useEffect(() => {
    if (!id) {
      setLoadState("not_found");
      return;
    }

    const controller = new AbortController();
    setLoadState("loading");
    setErrorMessage("");

    fetchSpotById(id, controller.signal)
      .then((data) => {
        setSpot(data.spot);
        setOrigin(data.origin);
        setLoadState("ready");
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (err instanceof SpotNotFoundError) {
          setLoadState("not_found");
          return;
        }
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Check your connection, then try again."
        );
        setLoadState("error");
      });

    return () => {
      controller.abort();
    };
  }, [id, reloadCount]);

  return (
    <main className="mx-auto max-w-3xl px-4 py-4">
      <nav aria-label="Breadcrumb" className="mb-4">
        <Link
          to="/"
          className="tap-target inline-flex items-center gap-2 rounded-xl border px-4 text-base font-bold no-underline"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-subtle)",
            color: "var(--color-text-primary)",
          }}
        >
          <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>Back to side lanes</span>
        </Link>
      </nav>

      {loadState === "loading" && (
        <section
          aria-label="Loading spot details"
          className="rounded-2xl border p-6 text-center"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-card)",
          }}
        >
          <div className="mb-2 flex justify-end">
            <DemoDataBadge />
          </div>
          <Loader2
            className="mx-auto h-8 w-8 animate-spin"
            style={{ color: "var(--color-accent)" }}
            aria-hidden="true"
          />
          <h1 className="mt-3 mb-1 text-xl font-bold">Loading spot details</h1>
          <p
            className="m-0 text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Fetching rules, source, and last-checked info.
          </p>
        </section>
      )}

      {loadState === "not_found" && (
        <section
          role="alert"
          className="rounded-2xl border p-6 text-center"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-card)",
          }}
        >
          <AlertCircle
            className="mx-auto h-10 w-10"
            style={{ color: "var(--color-status-full-marker)" }}
            aria-hidden="true"
          />
          <h1 className="mt-3 mb-1 text-xl font-bold">Spot not found</h1>
          <p
            className="mt-0 mb-4 text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            We couldn&apos;t find that Dharampeth demo side lane.
          </p>
          <Link
            to="/"
            className="tap-target inline-flex items-center justify-center gap-2 rounded-xl px-6 text-base font-bold no-underline"
            style={{
              backgroundColor: "var(--color-accent)",
              color: "var(--color-accent-text)",
            }}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            <span>Return to list</span>
          </Link>
        </section>
      )}

      {loadState === "error" && (
        <section
          role="alert"
          className="rounded-2xl border p-6 text-center"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-card)",
          }}
        >
          <AlertCircle
            className="mx-auto h-10 w-10"
            style={{ color: "var(--color-status-full-marker)" }}
            aria-hidden="true"
          />
          <h1 className="mt-3 mb-1 text-xl font-bold">
            Couldn&apos;t load spot details
          </h1>
          <p
            className="mt-0 mb-4 text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            {errorMessage || "Check your connection, then try again."}
          </p>
          <button
            type="button"
            onClick={() => setReloadCount((c) => c + 1)}
            className="tap-target inline-flex items-center justify-center gap-2 rounded-xl px-6 text-base font-bold"
            style={{
              backgroundColor: "var(--color-accent)",
              color: "var(--color-accent-text)",
            }}
          >
            <RotateCcw className="h-5 w-5" aria-hidden="true" />
            <span>Try again</span>
          </button>
        </section>
      )}

      {loadState === "ready" && spot && (
        <article className="space-y-4">
          {/* Walking route visual */}
          <WalkingRouteMap origin={origin} spot={spot} />

          {/* Details card */}
          <section
            aria-labelledby="spot-detail-heading"
            className="rounded-2xl border p-6"
            style={{
              backgroundColor: "var(--color-bg-surface)",
              borderColor: "var(--color-border-card)",
            }}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h1
                id="spot-detail-heading"
                className="m-0 text-2xl font-bold leading-snug"
              >
                {spot.name}
              </h1>
              {spot.is_demo && <DemoDataBadge />}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <StatusBadge status={spot.status} label={spot.status_label} />
              <span
                className="text-base font-medium"
                style={{ color: "var(--color-text-secondary)" }}
              >
                {spot.locality}, Nagpur pilot
              </span>
            </div>

            <p className="mt-3 mb-0 inline-flex items-center gap-2 font-semibold">
              <Footprints className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>
                {spot.walking_distance_m} m from {origin.name} (~
                {spot.walking_time_min} min walk, estimate)
              </span>
            </p>

            {/* Stale information warning (> 3 days old) */}
            {isOlderThanThreeDays(spot.last_checked_at) && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border px-4 py-3"
                style={{
                  backgroundColor: "var(--color-status-recent-bg)",
                  borderColor: "var(--color-demo-banner-border)",
                  color: "var(--color-status-recent-text)",
                }}
              >
                <AlertTriangle
                  className="mt-0.5 h-5 w-5 shrink-0"
                  aria-hidden="true"
                />
                <p className="m-0 font-bold">
                  Old information, treat with care
                </p>
              </div>
            )}

            {/* Flagged for manual details check notice */}
            {spot.needs_manual_check && (
              <div
                role="status"
                className="mt-3 flex items-start gap-2 rounded-xl border px-4 py-3"
                style={{
                  backgroundColor: "var(--color-status-unknown-bg)",
                  borderColor: "var(--color-border-subtle)",
                  color: "var(--color-status-unknown-text)",
                }}
              >
                <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <p className="m-0 text-base font-medium">
                  Flagged for a manual details check after a driver report.
                  Please check posted lane signs on arrival.
                </p>
              </div>
            )}

            {/* Structured attributes */}
            <dl
              className="mt-6 mb-0 divide-y"
              style={{ borderColor: "var(--color-border-subtle)" }}
            >
              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
                <dt
                  className="font-semibold"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Last checked
                </dt>
                <dd className="m-0 sm:col-span-2">
                  <span className="font-bold">
                    {formatRelativeTime(spot.last_checked_at)}
                  </span>
                  <span
                    className="block text-sm"
                    style={{ color: "var(--color-text-secondary)" }}
                  >
                    {formatAbsoluteTime(spot.last_checked_at)}
                  </span>
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
                <dt
                  className="font-semibold"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Source
                </dt>
                <dd className="m-0 font-semibold sm:col-span-2">
                  {spot.source}
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
                <dt
                  className="font-semibold"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Allowed vehicles
                </dt>
                <dd className="m-0 font-semibold sm:col-span-2">
                  {formatVehicles(spot.allowed_vehicles)}
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
                <dt
                  className="font-semibold"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Estimated capacity
                </dt>
                <dd className="m-0 font-semibold sm:col-span-2">
                  ~{spot.capacity_estimate} spaces (estimate)
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
                <dt
                  className="font-semibold"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Permission status
                </dt>
                <dd className="m-0 sm:col-span-2">
                  {formatPermissionPlainWords(spot.permission_status)}
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
                <dt
                  className="font-semibold"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Parking rules &amp; restrictions
                </dt>
                <dd className="m-0 break-words sm:col-span-2">{spot.rules}</dd>
              </div>

              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
                <dt
                  className="font-semibold"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Price
                </dt>
                <dd className="m-0 font-semibold sm:col-span-2">
                  {formatPrice(spot.price_text, spot.price_verified)}
                </dd>
              </div>
            </dl>

            {/* Honesty callout */}
            <aside
              aria-label="Availability disclaimer"
              className="mt-6 flex items-start gap-2 rounded-xl border px-4 py-3"
              style={{
                backgroundColor: "var(--color-bg-surface-muted)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            >
              <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <p className="m-0 text-base font-medium">
                Status is a report, not a guarantee of a space. Always check
                posted signs on arrival.
              </p>
            </aside>

            {/* Actions */}
            <div className="mt-6 space-y-3">
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lng}&travelmode=walking`}
                target="_blank"
                rel="noopener noreferrer"
                className="tap-target flex w-full items-center justify-center gap-2 rounded-xl px-6 py-4 text-lg font-bold no-underline"
                style={{
                  backgroundColor: "var(--color-accent)",
                  color: "var(--color-accent-text)",
                }}
              >
                <ExternalLink className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Open walking directions</span>
              </a>

              <Link
                to={`/spot/${spot.id}/report`}
                className="tap-target flex w-full items-center justify-center gap-2 rounded-xl border px-6 py-3 text-base font-bold no-underline"
                style={{
                  backgroundColor: "var(--color-bg-surface)",
                  borderColor: "var(--color-border-card)",
                  color: "var(--color-text-primary)",
                }}
              >
                <Flag className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Report an update</span>
              </Link>

              <div className="pt-1 text-center">
                <Link
                  to="/verify"
                  className="tap-target inline-flex items-center justify-center gap-2 rounded-lg px-4 text-base font-semibold underline"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  <HelpCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>How we verify</span>
                </Link>
              </div>
            </div>
          </section>
        </article>
      )}
    </main>
  );
}
