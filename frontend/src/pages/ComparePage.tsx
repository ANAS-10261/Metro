import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ExternalLink,
  Loader2,
  Scale,
  Search,
} from "lucide-react";
import { fetchSpotById } from "../lib/api";
import {
  formatPermissionPlainWords,
  formatPrice,
  formatRelativeTime,
  formatVehicles,
} from "../lib/format";
import type { ParkingSpot } from "../types/spot";
import { DemoDataBadge } from "../components/DemoDataBanner";
import {
  ConfidenceBadge,
  OccupiedBadge,
  RuleStateBadge,
} from "../components/RuleAndConfidenceBadges";
import { StatusBadge } from "../components/StatusBadge";
import { useCompare } from "../context/CompareContext";
import { usePreferences } from "../context/PreferencesContext";

export function ComparePage() {
  const [searchParams] = useSearchParams();
  const { selected, clearCompare } = useCompare();
  const { formatWalkLabel } = usePreferences();

  const urlIds = (searchParams.get("ids") ?? "")
    .split(",")
    .map((v) => Number(v.trim()))
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 2);

  const idsToLoad =
    urlIds.length > 0 ? urlIds : selected.map((s) => s.id).slice(0, 2);
  const idsKey = idsToLoad.join(",");

  const [spots, setSpots] = useState<ParkingSpot[]>([]);
  const [loading, setLoading] = useState<boolean>(idsToLoad.length > 0);
  const [error, setError] = useState<string>("");

  useEffect(() => {
    if (!idsKey) {
      setSpots([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const ids = idsKey.split(",").map(Number);
    setLoading(true);
    setError("");

    Promise.all(ids.map((id) => fetchSpotById(id, controller.signal)))
      .then((responses) => {
        setSpots(responses.map((r) => r.spot));
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error
            ? err.message
            : "Could not load lanes to compare."
        );
        setLoading(false);
      });

    return () => controller.abort();
  }, [idsKey]);

  return (
    <main className="mx-auto max-w-5xl px-4 py-4">
      <nav
        aria-label="Breadcrumb"
        className="mb-4 flex flex-wrap items-center justify-between gap-2"
      >
        <Link
          to="/explore"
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

        {selected.length > 0 && (
          <button
            type="button"
            onClick={clearCompare}
            className="tap-target inline-flex items-center justify-center rounded-xl border px-4 text-sm font-bold"
            style={{
              backgroundColor: "var(--color-bg-surface)",
              borderColor: "var(--color-border-card)",
              color: "var(--color-text-primary)",
            }}
          >
            Clear selection
          </button>
        )}
      </nav>

      <header className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="m-0 flex items-center gap-2 text-2xl font-extrabold sm:text-3xl">
            <Scale
              className="h-6 w-6 shrink-0"
              style={{ color: "var(--color-accent)" }}
              aria-hidden="true"
            />
            <span>तुलना करा · Compare side lanes</span>
          </h1>
          <p
            className="mt-1 mb-0 text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Side-by-side rules, freshness, and distance for up to 2 Dharampeth
            demo lanes.
          </p>
        </div>
        <DemoDataBadge />
      </header>

      {loading && (
        <section
          aria-label="Loading comparison"
          className="rounded-2xl border p-6 text-center"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-card)",
          }}
        >
          <Loader2
            className="mx-auto h-8 w-8 animate-spin"
            style={{ color: "var(--color-accent)" }}
            aria-hidden="true"
          />
          <p className="mt-3 mb-0 font-semibold">Loading lane comparison...</p>
        </section>
      )}

      {!loading && error && (
        <section
          role="alert"
          className="flex items-start gap-2 rounded-2xl border p-4"
          style={{
            backgroundColor: "var(--color-status-full-bg)",
            borderColor: "var(--color-status-full-marker)",
            color: "var(--color-status-full-text)",
          }}
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p className="m-0 font-semibold">{error}</p>
        </section>
      )}

      {!loading && !error && spots.length === 0 && (
        <section
          className="rounded-3xl border p-6 text-center sm:p-8"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-card)",
          }}
        >
          <h2 className="mt-0 mb-2 text-xl font-extrabold">
            No lanes selected to compare
          </h2>
          <p
            className="mx-auto mt-0 mb-5 max-w-md text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Tap &ldquo;Compare&rdquo; on up to 2 side lanes in the Dharampeth
            list to compare their walking distance, rules, and freshness
            side-by-side.
          </p>
          <Link
            to="/explore"
            className="tap-target inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-base font-extrabold no-underline"
            style={{
              backgroundColor: "var(--color-accent)",
              color: "var(--color-accent-text)",
            }}
          >
            <Search className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Browse side lanes</span>
          </Link>
        </section>
      )}

      {!loading && !error && spots.length > 0 && (
        <div
          className="overflow-x-auto rounded-2xl border"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-card)",
          }}
        >
          <table className="w-full min-w-[540px] border-collapse text-left text-base">
            <thead>
              <tr
                className="border-b"
                style={{
                  backgroundColor: "var(--color-bg-page)",
                  borderColor: "var(--color-border-subtle)",
                }}
              >
                <th scope="col" className="w-40 p-4 font-bold">
                  Feature
                </th>
                {spots.map((spot) => (
                  <th key={spot.id} scope="col" className="p-4 align-top">
                    <div className="space-y-1.5">
                      <Link
                        to={`/spot/${spot.id}`}
                        className="block text-lg font-extrabold underline"
                        style={{ color: "var(--color-text-primary)" }}
                      >
                        {spot.name}
                      </Link>
                      {spot.is_demo && <DemoDataBadge />}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody
              className="divide-y"
              style={{ borderColor: "var(--color-border-subtle)" }}
            >
              <tr>
                <th scope="row" className="p-4 font-bold">
                  Status
                </th>
                {spots.map((spot) => (
                  <td key={spot.id} className="p-4">
                    <div className="flex flex-wrap gap-1.5">
                      {spot.is_occupied && (
                        <OccupiedBadge label={spot.occupancy_label || "Occupied"} />
                      )}
                      <StatusBadge
                        status={spot.status}
                        label={spot.status_label}
                      />
                    </div>
                  </td>
                ))}
              </tr>

              <tr>
                <th scope="row" className="p-4 font-bold">
                  Time rule now
                </th>
                {spots.map((spot) => (
                  <td key={spot.id} className="p-4">
                    <RuleStateBadge
                      kind={spot.rule_state_kind}
                      minutesUntil={spot.rule_minutes_until}
                      ruleText={spot.rule_state_text}
                      compact
                    />
                  </td>
                ))}
              </tr>

              <tr>
                <th scope="row" className="p-4 font-bold">
                  Confidence
                </th>
                {spots.map((spot) => (
                  <td key={spot.id} className="p-4">
                    <ConfidenceBadge
                      level={spot.confidence_level}
                      label={spot.confidence_label}
                    />
                  </td>
                ))}
              </tr>

              <tr>
                <th scope="row" className="p-4 font-bold">
                  Walking distance
                </th>
                {spots.map((spot) => (
                  <td key={spot.id} className="p-4 font-semibold">
                    {formatWalkLabel(
                      spot.walking_distance_m,
                      spot.walking_time_min
                    )}{" "}
                    (estimate)
                  </td>
                ))}
              </tr>

              <tr>
                <th scope="row" className="p-4 font-bold">
                  Allowed vehicles
                </th>
                {spots.map((spot) => (
                  <td key={spot.id} className="p-4">
                    {formatVehicles(spot.allowed_vehicles)}
                  </td>
                ))}
              </tr>

              <tr>
                <th scope="row" className="p-4 font-bold">
                  Estimated capacity
                </th>
                {spots.map((spot) => (
                  <td key={spot.id} className="p-4">
                    ~{spot.capacity_estimate} spaces (estimate)
                  </td>
                ))}
              </tr>

              <tr>
                <th scope="row" className="p-4 font-bold">
                  Price
                </th>
                {spots.map((spot) => (
                  <td key={spot.id} className="p-4 font-semibold">
                    {formatPrice(spot.price_text, spot.price_verified)}
                  </td>
                ))}
              </tr>

              <tr>
                <th scope="row" className="p-4 font-bold">
                  Permission status
                </th>
                {spots.map((spot) => (
                  <td key={spot.id} className="p-4 text-sm">
                    {formatPermissionPlainWords(spot.permission_status)}
                  </td>
                ))}
              </tr>

              <tr>
                <th scope="row" className="p-4 font-bold">
                  Last checked &amp; source
                </th>
                {spots.map((spot) => (
                  <td key={spot.id} className="p-4 text-sm">
                    <strong>{formatRelativeTime(spot.last_checked_at)}</strong>
                    <br />
                    {spot.source}
                  </td>
                ))}
              </tr>

              <tr>
                <th scope="row" className="p-4 font-bold">
                  Rules
                </th>
                {spots.map((spot) => (
                  <td key={spot.id} className="p-4 text-sm">
                    {spot.rules}
                  </td>
                ))}
              </tr>

              <tr>
                <th scope="row" className="p-4 font-bold">
                  Actions
                </th>
                {spots.map((spot) => (
                  <td key={spot.id} className="p-4">
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lng}&travelmode=walking`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="tap-target inline-flex items-center gap-1.5 rounded-xl px-4 text-sm font-extrabold no-underline"
                        style={{
                          backgroundColor: "var(--color-accent)",
                          color: "var(--color-accent-text)",
                        }}
                      >
                        <ExternalLink
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Walking directions</span>
                      </a>
                      <Link
                        to={`/spot/${spot.id}`}
                        className="tap-target inline-flex items-center rounded-xl border px-4 text-sm font-bold no-underline"
                        style={{
                          backgroundColor: "var(--color-bg-page)",
                          borderColor: "var(--color-border-card)",
                          color: "var(--color-text-primary)",
                        }}
                      >
                        Details
                      </Link>
                    </div>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
