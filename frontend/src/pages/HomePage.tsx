import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Bike,
  Car,
  HelpCircle,
  Info,
  List,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  Search,
  SearchX,
  X,
} from "lucide-react";
import { fetchLandmarks, fetchRecommendations, fetchSpots } from "../lib/api";
import {
  type DemoLandmark,
  type ParkingSpot,
  type RecommendedSpot,
  type RulesFilter,
  type SelectedVehicle,
  type SpotFilters,
} from "../types/spot";
import { DemoDataBadge } from "../components/DemoDataBanner";
import { RecommendationsSection } from "../components/RecommendationsSection";
import { SpotCard } from "../components/SpotCard";
import { SpotsMap } from "../components/SpotsMap";
import { usePreferences } from "../context/PreferencesContext";

type ViewMode = "map" | "list";
type LoadState = "loading" | "ready" | "error";

const INITIAL_FILTERS: SpotFilters = {
  q: "",
  vehicle: "",
  maxDistance: "",
  rules: "all",
};

/**
 * Explore / Home screen:
 * - Mobile 390px: stacked controls with Map/List toggle
 * - Desktop 1440px (lg+): filters on top, list on left, sticky map on right
 */
export function HomePage() {
  const {
    origin,
    isUsingBrowserLocation,
    setOriginPoint,
    resetOriginToDharampeth,
  } = usePreferences();

  const [selectedVehicle, setSelectedVehicle] = useState<SelectedVehicle>("4W");
  const [landmarks, setLandmarks] = useState<DemoLandmark[]>([]);
  const [selectedLandmarkId, setSelectedLandmarkId] =
    useState<string>("main-road-stop");
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [locationNotice, setLocationNotice] = useState<string>("");

  const [recommendations, setRecommendations] = useState<RecommendedSpot[]>([]);
  const [recsLoading, setRecsLoading] = useState<boolean>(true);
  const [recsError, setRecsError] = useState<string>("");

  const [filters, setFilters] = useState<SpotFilters>(INITIAL_FILTERS);
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [spots, setSpots] = useState<ParkingSpot[]>([]);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [reloadCounter, setReloadCounter] = useState<number>(0);

  const hasActiveFilters =
    filters.q.trim() !== "" ||
    filters.vehicle !== "" ||
    filters.maxDistance !== "" ||
    filters.rules !== "all";

  const clearFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
  }, []);

  const retryLoad = useCallback(() => {
    setReloadCounter((count) => count + 1);
  }, []);

  const handleFindNearMe = useCallback(() => {
    setLocationNotice("");

    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      resetOriginToDharampeth();
      setLocationNotice(
        "Browser location isn't available on this device. Falling back to Demo busy-street stop in Dharampeth."
      );
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        setOriginPoint(
          {
            name: "Your current location",
            lat: Number(position.coords.latitude.toFixed(6)),
            lng: Number(position.coords.longitude.toFixed(6)),
          },
          true
        );
        setLocationNotice(
          "Using your current location to calculate walking distances to Dharampeth demo side lanes."
        );
      },
      (err) => {
        setIsLocating(false);
        resetOriginToDharampeth();
        const reason =
          err.code === err.PERMISSION_DENIED
            ? "Location access was denied."
            : "Your location couldn't be determined right now.";
        setLocationNotice(
          `${reason} Falling back to Demo busy-street stop in Dharampeth.`
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 60_000,
      }
    );
  }, [resetOriginToDharampeth, setOriginPoint]);

  const handleResetDemoStop = useCallback(() => {
    resetOriginToDharampeth();
    setSelectedLandmarkId("main-road-stop");
    setLocationNotice(
      "Switched back to Demo busy-street stop on Dharampeth main road."
    );
  }, [resetOriginToDharampeth]);

  useEffect(() => {
    const controller = new AbortController();
    fetchLandmarks(controller.signal)
      .then((res) => setLandmarks(res.landmarks))
      .catch(() => {
        // Landmarks are optional; default stop still works
      });
    return () => controller.abort();
  }, []);

  const handleSelectLandmark = useCallback(
    (landmarkId: string) => {
      setSelectedLandmarkId(landmarkId);
      const found = landmarks.find((l) => l.id === landmarkId);
      if (!found) return;
      setOriginPoint(
        { name: found.name, lat: found.lat, lng: found.lng },
        false
      );
      setLocationNotice(
        `Ranking side lanes by walking distance to ${found.name} (Demo destination).`
      );
    },
    [landmarks, setOriginPoint]
  );

  useEffect(() => {
    const controller = new AbortController();
    setRecsLoading(true);
    setRecsError("");

    fetchRecommendations(
      {
        lat: origin.lat,
        lng: origin.lng,
        vehicle: selectedVehicle,
      },
      controller.signal
    )
      .then((data) => {
        setRecommendations(data.recommendations);
        setRecsLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setRecsError(
          err instanceof Error
            ? err.message
            : "Couldn't load recommendations right now."
        );
        setRecsLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [origin.lat, origin.lng, selectedVehicle, reloadCounter]);

  useEffect(() => {
    const controller = new AbortController();
    setLoadState("loading");
    setErrorMessage("");

    const timerId = window.setTimeout(() => {
      fetchSpots(filters, origin, controller.signal)
        .then((data) => {
          setSpots(data.spots);
          setLoadState("ready");
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === "AbortError") {
            return;
          }
          setErrorMessage(
            err instanceof Error
              ? err.message
              : "Check your connection, then try again."
          );
          setLoadState("error");
        });
    }, 120);

    return () => {
      window.clearTimeout(timerId);
      controller.abort();
    };
  }, [filters, origin, reloadCounter]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-4">
      {/* Top Filters & Controls Bar (full width on Desktop 1440) */}
      <section
        aria-label="Vehicle, location, search, and filters"
        className="mb-6 space-y-4 rounded-2xl border p-4"
        style={{
          backgroundColor: "var(--color-bg-surface)",
          borderColor: "var(--color-border-card)",
        }}
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-end">
          {/* Vehicle selector */}
          <div className="lg:col-span-4">
            <p
              id="vehicle-selector-label"
              className="mt-0 mb-1.5 text-sm font-bold"
              style={{ color: "var(--color-text-secondary)" }}
            >
              वाहन निवडा · What are you driving?
            </p>
            <div
              role="group"
              aria-labelledby="vehicle-selector-label"
              className="grid grid-cols-2 gap-2 rounded-2xl p-1"
              style={{ backgroundColor: "var(--color-bg-surface-muted)" }}
            >
              <button
                type="button"
                aria-pressed={selectedVehicle === "2W"}
                onClick={() => setSelectedVehicle("2W")}
                className="tap-target inline-flex items-center justify-center gap-2 rounded-xl px-2 text-sm font-bold sm:px-4 sm:text-base"
                style={
                  selectedVehicle === "2W"
                    ? {
                        backgroundColor: "var(--color-header-bg)",
                        color: "var(--color-header-text)",
                      }
                    : {
                        backgroundColor: "transparent",
                        color: "var(--color-text-primary)",
                      }
                }
              >
                <Bike className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Two-wheeler</span>
              </button>

              <button
                type="button"
                aria-pressed={selectedVehicle === "4W"}
                onClick={() => setSelectedVehicle("4W")}
                className="tap-target inline-flex items-center justify-center gap-2 rounded-xl px-2 text-sm font-bold sm:px-4 sm:text-base"
                style={
                  selectedVehicle === "4W"
                    ? {
                        backgroundColor: "var(--color-header-bg)",
                        color: "var(--color-header-text)",
                      }
                    : {
                        backgroundColor: "transparent",
                        color: "var(--color-text-primary)",
                      }
                }
              >
                <Car className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Car</span>
              </button>
            </div>
          </div>

          {/* Search box */}
          <div className="lg:col-span-4">
            <label
              htmlFor="spot-search"
              className="mb-1.5 block text-sm font-bold"
              style={{ color: "var(--color-text-secondary)" }}
            >
              पार्किंग शोधा · Search side lanes
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2"
                style={{ color: "var(--color-text-secondary)" }}
                aria-hidden="true"
              />
              <input
                id="spot-search"
                type="search"
                value={filters.q}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, q: e.target.value }))
                }
                placeholder="Search lane name or rules..."
                className="tap-target w-full rounded-xl border pr-12 pl-12 text-base"
                style={{
                  backgroundColor: "var(--color-bg-page)",
                  borderColor: "var(--color-border-subtle)",
                  color: "var(--color-text-primary)",
                }}
              />
              {filters.q && (
                <button
                  type="button"
                  onClick={() => setFilters((prev) => ({ ...prev, q: "" }))}
                  aria-label="Clear search text"
                  className="tap-target absolute top-1/2 right-1 flex -translate-y-1/2 items-center justify-center rounded-lg"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Location button */}
          <div className="flex flex-wrap items-center gap-2 lg:col-span-4 lg:justify-end">
            <button
              type="button"
              onClick={handleFindNearMe}
              disabled={isLocating}
              className="tap-target inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 text-base font-bold disabled:opacity-60 sm:w-auto"
              style={{
                backgroundColor: "var(--color-accent)",
                color: "var(--color-accent-text)",
              }}
            >
              {isLocating ? (
                <>
                  <Loader2
                    className="h-5 w-5 animate-spin shrink-0"
                    aria-hidden="true"
                  />
                  <span>Finding location...</span>
                </>
              ) : (
                <>
                  <LocateFixed className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Find parking near me</span>
                </>
              )}
            </button>

            {isUsingBrowserLocation && (
              <button
                type="button"
                onClick={handleResetDemoStop}
                className="tap-target inline-flex w-full items-center justify-center gap-1 rounded-xl border px-3 text-sm font-bold sm:w-auto"
                style={{
                  backgroundColor: "var(--color-bg-surface)",
                  borderColor: "var(--color-border-subtle)",
                  color: "var(--color-text-primary)",
                }}
              >
                <span>Use Dharampeth stop</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter selects + reference stop strip */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-3">
            <label
              htmlFor="filter-distance"
              className="mb-1 block text-sm font-semibold"
              style={{ color: "var(--color-text-secondary)" }}
            >
              Distance
            </label>
            <select
              id="filter-distance"
              value={filters.maxDistance}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  maxDistance: e.target.value as SpotFilters["maxDistance"],
                }))
              }
              className="tap-target w-full rounded-xl border px-3 text-base font-medium"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            >
              <option value="">Any distance</option>
              <option value="200">Within 200 m</option>
              <option value="350">Within 350 m</option>
              <option value="500">Within 500 m</option>
            </select>
          </div>

          <div className="lg:col-span-3">
            <label
              htmlFor="filter-vehicle"
              className="mb-1 block text-sm font-semibold"
              style={{ color: "var(--color-text-secondary)" }}
            >
              Vehicle filter
            </label>
            <select
              id="filter-vehicle"
              value={filters.vehicle}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  vehicle: e.target.value as SpotFilters["vehicle"],
                }))
              }
              className="tap-target w-full rounded-xl border px-3 text-base font-medium"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            >
              <option value="">All vehicles</option>
              <option value="2W">2-Wheeler (2W)</option>
              <option value="4W">4-Wheeler (4W)</option>
            </select>
          </div>

          <div className="lg:col-span-3">
            <label
              htmlFor="filter-rules"
              className="mb-1 block text-sm font-semibold"
              style={{ color: "var(--color-text-secondary)" }}
            >
              Rules
            </label>
            <select
              id="filter-rules"
              value={filters.rules}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  rules: e.target.value as RulesFilter,
                }))
              }
              className="tap-target w-full rounded-xl border px-3 text-base font-medium"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            >
              <option value="all">All rules</option>
              <option value="free_only">Free only</option>
              <option value="public_lane">Public lane</option>
              <option value="free_and_public">Free + Public lane</option>
            </select>
          </div>

          <div className="lg:col-span-3">
            <label
              htmlFor="destination-landmark"
              className="mb-1 block text-sm font-semibold"
              style={{ color: "var(--color-text-secondary)" }}
            >
              गंतव्य · Destination (demo)
            </label>
            <div className="relative">
              <MapPin
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                style={{ color: "var(--color-accent)" }}
                aria-hidden="true"
              />
              <select
                id="destination-landmark"
                value={isUsingBrowserLocation ? "__browser__" : selectedLandmarkId}
                onChange={(e) => {
                  if (e.target.value !== "__browser__") {
                    handleSelectLandmark(e.target.value);
                  }
                }}
                className="tap-target w-full rounded-xl border pr-3 pl-9 text-base font-medium"
                style={{
                  backgroundColor: "var(--color-bg-page)",
                  borderColor: "var(--color-border-subtle)",
                  color: "var(--color-text-primary)",
                }}
              >
                {isUsingBrowserLocation && (
                  <option value="__browser__">Your current location</option>
                )}
                {landmarks.length > 0 ? (
                  landmarks.map((lm) => (
                    <option key={lm.id} value={lm.id}>
                      {lm.name}
                    </option>
                  ))
                ) : (
                  <option value="main-road-stop">
                    Dharampeth main road stop
                  </option>
                )}
              </select>
            </div>
          </div>
        </div>

        {locationNotice && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-start gap-2 rounded-xl border px-3 py-2 text-sm font-medium"
            style={{
              backgroundColor: "var(--color-demo-banner-bg)",
              borderColor: "var(--color-demo-banner-border)",
              color: "var(--color-demo-text)",
            }}
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{locationNotice}</span>
          </div>
        )}

        {/* Mobile-only Map / List toggle (Desktop 1440 shows List on left + Map on right) */}
        <div
          role="group"
          aria-label="Switch between map and list view"
          className="grid grid-cols-2 gap-2 rounded-2xl p-1 lg:hidden"
          style={{ backgroundColor: "var(--color-bg-surface-muted)" }}
        >
          <button
            type="button"
            aria-pressed={viewMode === "map"}
            onClick={() => setViewMode("map")}
            className="tap-target inline-flex items-center justify-center gap-2 rounded-xl px-4 text-base font-bold"
            style={
              viewMode === "map"
                ? {
                    backgroundColor: "var(--color-accent)",
                    color: "var(--color-accent-text)",
                  }
                : {
                    backgroundColor: "transparent",
                    color: "var(--color-text-primary)",
                  }
            }
          >
            <MapIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Map</span>
          </button>

          <button
            type="button"
            aria-pressed={viewMode === "list"}
            onClick={() => setViewMode("list")}
            className="tap-target inline-flex items-center justify-center gap-2 rounded-xl px-4 text-base font-bold"
            style={
              viewMode === "list"
                ? {
                    backgroundColor: "var(--color-accent)",
                    color: "var(--color-accent-text)",
                  }
                : {
                    backgroundColor: "transparent",
                    color: "var(--color-text-primary)",
                  }
            }
          >
            <List className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>List</span>
          </button>
        </div>
      </section>

      {/* Main content: Desktop 1440 split view (List Left / Sticky Map Right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left column: Recommendations + Side lanes list */}
        <div
          className={`lg:col-span-6 ${
            viewMode === "map" ? "hidden lg:block" : "block"
          }`}
        >
          <RecommendationsSection
            vehicle={selectedVehicle}
            recommendations={recommendations}
            isLoading={recsLoading}
            error={recsError}
          />

          {/* Results header */}
          <div className="mt-4 mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="m-0 text-lg font-bold">All side lanes nearby</h2>
              <Link
                to="/verify"
                className="tap-target inline-flex items-center gap-1 rounded-lg px-2 text-sm font-semibold underline"
                style={{ color: "var(--color-text-secondary)" }}
              >
                <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>How we verify</span>
              </Link>
            </div>
            <span
              className="text-sm font-semibold"
              style={{ color: "var(--color-text-secondary)" }}
              aria-live="polite"
            >
              {loadState === "loading" && "Checking..."}
              {loadState === "error" && "Couldn't load"}
              {loadState === "ready" &&
                `${spots.length} ${spots.length === 1 ? "result" : "results"}`}
            </span>
          </div>

          {/* Loading state */}
          {loadState === "loading" && (
            <section aria-label="Loading side lanes" className="space-y-3">
              <div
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
                <h3 className="mt-3 mb-1 text-xl font-bold">
                  Loading side lanes
                </h3>
                <p
                  className="m-0 text-base"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Fetching the latest demo reports for Dharampeth.
                </p>
              </div>
            </section>
          )}

          {/* Error state */}
          {loadState === "error" && (
            <section
              role="alert"
              className="rounded-2xl border p-6 text-center"
              style={{
                backgroundColor: "var(--color-bg-surface)",
                borderColor: "var(--color-border-card)",
              }}
            >
              <div className="mb-2 flex justify-end">
                <DemoDataBadge />
              </div>
              <AlertCircle
                className="mx-auto h-10 w-10"
                style={{ color: "var(--color-status-full-marker)" }}
                aria-hidden="true"
              />
              <h3 className="mt-3 mb-1 text-xl font-bold">
                Couldn&apos;t load side lanes
              </h3>
              <p
                className="mt-0 mb-4 text-base"
                style={{ color: "var(--color-text-secondary)" }}
              >
                {errorMessage || "Check your connection, then try again."}
              </p>
              <button
                type="button"
                onClick={retryLoad}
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

          {/* Empty state */}
          {loadState === "ready" && spots.length === 0 && (
            <section
              aria-label="No matching side lanes"
              className="rounded-2xl border p-6 text-center"
              style={{
                backgroundColor: "var(--color-bg-surface)",
                borderColor: "var(--color-border-card)",
              }}
            >
              <div className="mb-2 flex justify-end">
                <DemoDataBadge />
              </div>
              <SearchX
                className="mx-auto h-10 w-10"
                style={{ color: "var(--color-accent)" }}
                aria-hidden="true"
              />
              <h3 className="mt-3 mb-1 text-xl font-bold">
                No matching side lanes
              </h3>
              <p
                className="mt-0 mb-4 text-base"
                style={{ color: "var(--color-text-secondary)" }}
              >
                ParkEase Nagpur covers Dharampeth demo lanes. Try clearing your
                search or filters.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="tap-target inline-flex items-center justify-center gap-2 rounded-xl px-6 text-base font-bold"
                  style={{
                    backgroundColor: "var(--color-accent)",
                    color: "var(--color-accent-text)",
                  }}
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                  <span>Clear filters</span>
                </button>
              )}
            </section>
          )}

          {/* List cards */}
          {loadState === "ready" && spots.length > 0 && (
            <section aria-label="Side lane parking list" className="space-y-3">
              {spots.map((spot) => (
                <SpotCard key={spot.id} spot={spot} />
              ))}
            </section>
          )}
        </div>

        {/* Right column: Interactive Leaflet Map (always visible on Desktop 1440, toggled on Mobile) */}
        <div
          className={`lg:sticky lg:top-4 lg:col-span-6 ${
            viewMode === "map" ? "block" : "hidden lg:block"
          }`}
        >
          <SpotsMap spots={spots} origin={origin} />
        </div>
      </div>
    </main>
  );
}
