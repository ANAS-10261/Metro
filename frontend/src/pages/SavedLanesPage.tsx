import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  Clock,
  Footprints,
  Loader2,
  Search,
  Trash2,
} from "lucide-react";
import { fetchSpots } from "../lib/api";
import { formatRelativeTime } from "../lib/format";
import type { ParkingSpot } from "../types/spot";
import { DemoDataBadge } from "../components/DemoDataBanner";
import { OccupiedBadge } from "../components/RuleAndConfidenceBadges";
import { StatusBadge } from "../components/StatusBadge";
import { WarliSavedEmpty } from "../components/WarliIllustrations";
import { useFeedback } from "../context/FeedbackContext";
import { usePreferences } from "../context/PreferencesContext";
import { useSavedLanes } from "../context/SavedLanesContext";

export function SavedLanesPage() {
  const { savedIds, removeSaved } = useSavedLanes();
  const { origin, formatWalkLabel } = usePreferences();
  const { showToast } = useFeedback();

  const [spots, setSpots] = useState<ParkingSpot[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");

  useEffect(() => {
    if (savedIds.length === 0) {
      setSpots([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError("");

    fetchSpots(
      { q: "", vehicle: "", maxDistance: "", rules: "all" },
      origin,
      controller.signal
    )
      .then((res) => {
        const savedSet = new Set(savedIds);
        setSpots(res.spots.filter((s) => savedSet.has(s.id)));
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error
            ? err.message
            : "Could not load your saved lanes."
        );
        setLoading(false);
      });

    return () => controller.abort();
  }, [savedIds, origin]);

  function handleRemove(spot: ParkingSpot) {
    removeSaved(spot.id);
    showToast({
      variant: "success",
      title: "Removed from saved lanes",
      message: spot.name,
    });
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-4">
      <nav aria-label="Breadcrumb" className="mb-4">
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
      </nav>

      <header className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="m-0 flex items-center gap-2 text-2xl font-extrabold sm:text-3xl">
            <Bookmark
              className="h-6 w-6 shrink-0"
              style={{ color: "var(--color-accent)" }}
              aria-hidden="true"
            />
            <span>जतन केलेल्या गल्ल्या · Saved lanes</span>
          </h1>
          <p
            className="mt-1 mb-0 text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Stored only on this device—no login or personal data needed.
          </p>
        </div>
        <DemoDataBadge />
      </header>

      {loading && (
        <section
          aria-label="Loading saved lanes"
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
          <p className="mt-3 mb-0 font-semibold">Loading saved lanes...</p>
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

      {/* Empty state with Warli illustration */}
      {!loading && !error && spots.length === 0 && (
        <section
          aria-label="No saved lanes yet"
          className="rounded-3xl border p-6 text-center sm:p-8"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-card)",
          }}
        >
          <WarliSavedEmpty className="mx-auto h-36 w-auto" />
          <h2 className="mt-4 mb-1 text-xl font-extrabold">
            No saved lanes yet
          </h2>
          <p
            className="mx-auto mt-0 mb-5 max-w-md text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Tap the bookmark icon on any Dharampeth side lane to keep your
            go-to spots handy for your next trip.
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
            <span>पार्किंग शोधा · Find parking</span>
          </Link>
        </section>
      )}

      {/* Saved list with Remove button */}
      {!loading && !error && spots.length > 0 && (
        <ul className="m-0 list-none space-y-3 p-0">
          {spots.map((spot) => (
            <li
              key={spot.id}
              className="rounded-2xl border p-4"
              style={{
                backgroundColor: "var(--color-bg-surface)",
                borderColor: "var(--color-border-card)",
              }}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/spot/${spot.id}`}
                      className="text-lg font-bold underline"
                      style={{ color: "var(--color-text-primary)" }}
                    >
                      {spot.name}
                    </Link>
                    {spot.is_demo && <DemoDataBadge />}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Footprints className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {formatWalkLabel(
                          spot.walking_distance_m,
                          spot.walking_time_min
                        )}
                      </span>
                    </span>
                    <StatusBadge
                      status={spot.status}
                      label={spot.status_label}
                    />
                    {spot.is_occupied && (
                      <OccupiedBadge label={spot.occupancy_label || "Occupied"} />
                    )}
                  </div>

                  <p
                    className="m-0 inline-flex items-center gap-1 text-sm"
                    style={{ color: "var(--color-text-secondary)" }}
                  >
                    <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Last checked: {formatRelativeTime(spot.last_checked_at)} ·
                      Source: {spot.source}
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleRemove(spot)}
                  className="tap-target inline-flex items-center justify-center gap-2 rounded-xl border px-4 text-base font-bold"
                  style={{
                    backgroundColor: "var(--color-bg-page)",
                    borderColor: "var(--color-border-card)",
                    color: "var(--color-text-primary)",
                  }}
                >
                  <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
