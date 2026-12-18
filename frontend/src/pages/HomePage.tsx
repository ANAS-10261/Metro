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
import { fetchRecommendations, fetchSpots } from "../lib/api";
import {
  DEMO_BUSY_STREET_STOP,
  type OriginPoint,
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

type ViewMode = "map" | "list";
type LoadState = "loading" | "ready" | "error";

const INITIAL_FILTERS: SpotFilters = {
  q: "",
  vehicle: "",
  maxDistance: "",
  rules: "all",
};

export function HomePage() {
  const [selectedVehicle, setSelectedVehicle] = useState<SelectedVehicle>("4W");
  const [activeOrigin, setActiveOrigin] = useState<OriginPoint>(
    DEMO_BUSY_STREET_STOP
  );
  const [isUsingLiveLocation, setIsUsingLiveLocation] =
    useState<boolean>(false);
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
      setActiveOrigin(DEMO_BUSY_STREET_STOP);
      setIsUsingLiveLocation(false);
      setLocationNotice(
        "Browser location isn't available on this device. Falling back to Demo busy-street stop in Dharampeth."
      );
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        setActiveOrigin({
          name: "Your current location",
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
        });
        setIsUsingLiveLocation(true);
        setLocationNotice(
          "Using your current location to calculate walking distances to Dharampeth demo side lanes."
        );
      },
      (err) => {
        setIsLocating(false);
        setActiveOrigin(DEMO_BUSY_STREET_STOP);
        setIsUsingLiveLocation(false);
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
  }, []);

  const resetToDemoStop = useCallback(() => {
    setActiveOrigin(DEMO_BUSY_STREET_STOP);
    setIsUsingLiveLocation(false);
    setLocationNotice(
      "Switched back to Demo busy-street stop on Dharampeth main road."
    );
  }, []);

  // Fetch top 3 recommendations for the selected vehicle & active origin
  useEffect(() => {
    const controller = new AbortController();
    setRecsLoading(true);
    setRecsError("");

    fetchRecommendations(
      {
        lat: activeOrigin.lat,
        lng: activeOrigin.lng,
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
  }, [activeOrigin.lat, activeOrigin.lng, selectedVehicle, reloadCounter]);

  // Fetch filtered side lanes for Map / List
  useEffect(() => {
    const controller = new AbortController();
    setLoadState("loading");
    setErrorMessage("");

    const timerId = window.setTimeout(() => {
      fetchSpots(filters, activeOrigin, controller.signal)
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
  }, [filters, activeOrigin, reloadCounter]);

  return (
    <main className="mx-auto max-w-3xl px-4 py-4">
      {/* Top controls: Vehicle selector + Find parking near me */}
      <section
        aria-label="Vehicle and location controls"
        className="mb-6 space-y-3 rounded-2xl border p-4"
        style={{
          backgroundColor: "var(--color-bg-surface)",
          borderColor: "var(--color-border-card)",
        }}
      >
        <div>
          <p
            id="vehicle-selector-label"
            className="mt-0 mb-2 text-sm font-bold"
            style={{ color: "var(--color-text-secondary)" }}
          >
            What are you driving?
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

        {/* Active origin + Find parking near me button */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2">
            <MapPin
              className="mt-0.5 h-5 w-5 shrink-0"
              style={{ color: "var(--color-accent)" }}
              aria-hidden="true"
            />
            <div>
              <p className="m-0 text-base font-bold leading-tight">
                {activeOrigin.name}
              </p>
              <p
                className="m-0 text-sm"
                style={{ color: "var(--color-text-secondary)" }}
              >
                {isUsingLiveLocation
                  ? "Distances measured from your browser location"
                  : "Main road, Dharampeth · Fixed demo reference stop"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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

            {isUsingLiveLocation && (
              <button
                type="button"
                onClick={resetToDemoStop}
                className="tap-target inline-flex w-full items-center justify-center gap-1 rounded-xl border px-3 text-sm font-bold sm:w-auto"
                style={{
                  backgroundColor: "var(--color-bg-surface)",
                  borderColor: "var(--color-border-subtle)",
                  color: "var(--color-text-primary)",
                }}
              >
                <span>Use Demo stop</span>
              </button>
            )}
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
      </section>

      {/* Best nearby side lanes (Top 3 recommendations) */}
      <RecommendationsSection
        vehicle={selectedVehicle}
        recommendations={recommendations}
        isLoading={recsLoading}
        error={recsError}
      />

      {/* Search & Filters for browsing all Dharampeth side lanes */}
      <section aria-label="Search and filter side lanes" className="space-y-3">
        <div className="relative">
          <label htmlFor="spot-search" className="sr-only">
            Search side lanes in Dharampeth
          </label>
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
            placeholder="Search side lanes or rules in Dharampeth..."
            className="tap-target w-full rounded-xl border pr-12 pl-12 text-base"
            style={{
              backgroundColor: "var(--color-bg-surface)",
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

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div>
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
                backgroundColor: "var(--color-bg-surface)",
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

          <div>
            <label
              htmlFor="filter-vehicle"
              className="mb-1 block text-sm font-semibold"
              style={{ color: "var(--color-text-secondary)" }}
            >
              Vehicle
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
                backgroundColor: "var(--color-bg-surface)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            >
              <option value="">All vehicles</option>
              <option value="2W">2-Wheeler (2W)</option>
              <option value="4W">4-Wheeler (4W)</option>
            </select>
          </div>

          <div>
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
                backgroundColor: "var(--color-bg-surface)",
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
        </div>

        {/* Map / List segmented toggle */}
        <div
          role="group"
          aria-label="Switch between map and list view"
          className="grid grid-cols-2 gap-2 rounded-2xl p-1"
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

      {/* Results header */}
      <div className="mt-4 mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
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
            <h3 className="mt-3 mb-1 text-xl font-bold">Loading side lanes</h3>
            <p
              className="m-0 text-base"
              style={{ color: "var(--color-text-secondary)" }}
            >
              Fetching the latest demo reports for Dharampeth.
            </p>
          </div>

          {[1, 2].map((skeletonId) => (
            <div
              key={skeletonId}
              aria-hidden="true"
              className="rounded-2xl border p-4"
              style={{
                backgroundColor: "var(--color-bg-surface)",
                borderColor: "var(--color-border-subtle)",
              }}
            >
              <div
                className="h-5 w-2/3 rounded"
                style={{ backgroundColor: "var(--color-bg-surface-muted)" }}
              />
              <div
                className="mt-3 h-4 w-1/2 rounded"
                style={{ backgroundColor: "var(--color-bg-surface-muted)" }}
              />
              <div
                className="mt-2 h-4 w-3/4 rounded"
                style={{ backgroundColor: "var(--color-bg-surface-muted)" }}
              />
            </div>
          ))}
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

      {/* Ready state: Map or List */}
      {loadState === "ready" && spots.length > 0 && (
        <>
          {viewMode === "map" ? (
            <SpotsMap spots={spots} origin={activeOrigin} />
          ) : (
            <section aria-label="Side lane parking list" className="space-y-3">
              {spots.map((spot) => (
                <SpotCard key={spot.id} spot={spot} />
              ))}
            </section>
          )}
        </>
      )}
    </main>
  );
}
