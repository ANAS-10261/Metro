import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Bike,
  Car,
  Clock,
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
  Sparkles,
  WifiOff,
  X,
} from "lucide-react";
import {
  fetchLandmarks,
  fetchRecommendations,
  fetchSpots,
  parseNaturalSearch,
} from "../lib/api";
import { formatAbsoluteTime, formatRelativeTime } from "../lib/format";
import { readCachedSpots, saveCachedSpots } from "../lib/offlineCache";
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
import { TripViewCard } from "../components/TripViewCard";
import { VoiceSearchButton } from "../components/VoiceSearchButton";
import { useFeedback } from "../context/FeedbackContext";
import { usePreferences } from "../context/PreferencesContext";
import { useTrip } from "../context/TripContext";

type ViewMode = "map" | "list";
type LoadState = "loading" | "ready" | "error";

const INITIAL_FILTERS: SpotFilters = {
  q: "",
  vehicle: "",
  maxDistance: "",
  rules: "all",
};

const STAY_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Any stay length" },
  { value: "30", label: "30 min" },
  { value: "60", label: "1 h" },
  { value: "120", label: "2 h" },
  { value: "240", label: "4 h+" },
];

/**
 * Explore / Home screen:
 * - Plan ahead: arrival time picker + stay length selector
 * - Natural-language search + editable parsed chips + Web Speech API voice search
 * - Trip view (saved destination + up to 3 preferred lanes)
 * - Offline cache fallback ("Last synced <time>")
 * - Desktop 1440px (lg+): filters on top, list on left, sticky map on right
 */
export function HomePage() {
  const {
    origin,
    isUsingBrowserLocation,
    setOriginPoint,
    resetOriginToDharampeth,
  } = usePreferences();
  const { setTripDestination } = useTrip();
  const { showToast } = useFeedback();

  const [selectedVehicle, setSelectedVehicle] = useState<SelectedVehicle>("4W");
  const [landmarks, setLandmarks] = useState<DemoLandmark[]>([]);
  const [selectedLandmarkId, setSelectedLandmarkId] =
    useState<string>("main-road-stop");
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [locationNotice, setLocationNotice] = useState<string>("");

  // Plan ahead state
  const [arrivalTime, setArrivalTime] = useState<string>(""); // "" = now, else "HH:MM"
  const [stayMinutes, setStayMinutes] = useState<number | null>(null);

  // Natural-language parser state
  const [nlInput, setNlInput] = useState<string>("");
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [parsedMode, setParsedMode] = useState<
    "llm" | "keyword_fallback" | null
  >(null);
  const [customMaxDist, setCustomMaxDist] = useState<number | null>(null);

  // Offline cache banner state
  const [offlineSyncedAt, setOfflineSyncedAt] = useState<string | null>(null);

  const [recommendations, setRecommendations] = useState<RecommendedSpot[]>([]);
  const [recsLoading, setRecsLoading] = useState<boolean>(true);
  const [recsError, setRecsError] = useState<string>("");

  const [filters, setFilters] = useState<SpotFilters>(INITIAL_FILTERS);
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [spots, setSpots] = useState<ParkingSpot[]>([]);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [reloadCounter, setReloadCounter] = useState<number>(0);

  const effectiveMaxDistStr = customMaxDist
    ? String(customMaxDist)
    : filters.maxDistance;

  const hasActiveFilters =
    filters.q.trim() !== "" ||
    filters.vehicle !== "" ||
    effectiveMaxDistStr !== "" ||
    filters.rules !== "all" ||
    arrivalTime !== "" ||
    stayMinutes !== null;

  const clearFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
    setCustomMaxDist(null);
    setArrivalTime("");
    setStayMinutes(null);
    setNlInput("");
    setParsedMode(null);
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
      setTripDestination(found.id, found.name);
      setLocationNotice(
        `Ranking side lanes by walking distance to ${found.name} (Demo destination).`
      );
    },
    [landmarks, setOriginPoint, setTripDestination]
  );

  const runNaturalLanguageParse = useCallback(
    async (rawQuery: string) => {
      const cleaned = rawQuery.trim();
      if (!cleaned) return;
      setIsParsing(true);
      try {
        const res = await parseNaturalSearch(cleaned);
        const f = res.filters;
        setParsedMode(res.parser_mode);

        if (f.vehicle) {
          setSelectedVehicle(f.vehicle);
          setFilters((prev) => ({ ...prev, vehicle: f.vehicle ?? "" }));
        }
        if (f.price === "free") {
          setFilters((prev) => ({
            ...prev,
            rules:
              prev.rules === "public_lane" ? "free_and_public" : "free_only",
          }));
        }
        if (f.max_distance) {
          if (
            f.max_distance === 200 ||
            f.max_distance === 350 ||
            f.max_distance === 500
          ) {
            setCustomMaxDist(null);
            setFilters((prev) => ({
              ...prev,
              maxDistance: String(f.max_distance) as SpotFilters["maxDistance"],
            }));
          } else {
            setCustomMaxDist(f.max_distance);
            setFilters((prev) => ({ ...prev, maxDistance: "" }));
          }
        }
        if (f.stay_minutes) {
          setStayMinutes(f.stay_minutes);
        }
        if (f.arrival_time) {
          setArrivalTime(f.arrival_time);
        }
        if (f.landmark) {
          const matchedLm = landmarks.find((l) => l.id === f.landmark);
          if (matchedLm) {
            setSelectedLandmarkId(matchedLm.id);
            setOriginPoint(
              {
                name: matchedLm.name,
                lat: matchedLm.lat,
                lng: matchedLm.lng,
              },
              false
            );
            setTripDestination(matchedLm.id, matchedLm.name);
          }
        }
        // Clear raw text filter so structured parsed chips drive the search cleanly
        setFilters((prev) => ({ ...prev, q: "" }));
        showToast({
          variant: "success",
          title: "Search filters applied",
          message:
            res.parser_mode === "llm"
              ? "Parsed into editable filter chips below."
              : "Parsed using keyword matching — edit any chip below.",
        });
      } catch {
        // Fallback: use as normal text search
        setFilters((prev) => ({ ...prev, q: cleaned }));
      } finally {
        setIsParsing(false);
      }
    },
    [landmarks, setOriginPoint, setTripDestination, showToast]
  );

  // Recommendations query (with Plan-ahead arrival time & stay length)
  useEffect(() => {
    const controller = new AbortController();
    setRecsLoading(true);
    setRecsError("");

    fetchRecommendations(
      {
        lat: origin.lat,
        lng: origin.lng,
        vehicle: selectedVehicle,
        at: arrivalTime || undefined,
        stayMinutes,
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
  }, [
    origin.lat,
    origin.lng,
    selectedVehicle,
    arrivalTime,
    stayMinutes,
    reloadCounter,
  ]);

  // Spots list query (with Plan-ahead & Offline cache fallback)
  useEffect(() => {
    const controller = new AbortController();
    setLoadState("loading");
    setErrorMessage("");

    const effectiveFilters: SpotFilters = {
      ...filters,
      maxDistance: effectiveMaxDistStr as SpotFilters["maxDistance"],
    };

    const timerId = window.setTimeout(() => {
      fetchSpots(effectiveFilters, origin, controller.signal, {
        at: arrivalTime || undefined,
        stayMinutes,
      })
        .then((data) => {
          setSpots(data.spots);
          setOfflineSyncedAt(null);
          setLoadState("ready");
          if (!hasActiveFilters) {
            saveCachedSpots(data.spots);
          }
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === "AbortError") {
            return;
          }
          // Offline fallback: show cached spots & rules with "Last synced <time>"
          const cached = readCachedSpots();
          if (cached && cached.spots.length > 0) {
            setSpots(cached.spots);
            setOfflineSyncedAt(cached.syncedAt);
            setLoadState("ready");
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
  }, [
    filters,
    effectiveMaxDistStr,
    origin,
    arrivalTime,
    stayMinutes,
    reloadCounter,
    hasActiveFilters,
  ]);

  // Silent background refresh so occupancy changes appear to everyone
  useEffect(() => {
    const syncOccupancy = () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      const effectiveFilters: SpotFilters = {
        ...filters,
        maxDistance: effectiveMaxDistStr as SpotFilters["maxDistance"],
      };
      fetchSpots(effectiveFilters, origin, undefined, {
        at: arrivalTime || undefined,
        stayMinutes,
      })
        .then((data) => {
          setSpots(data.spots);
          setOfflineSyncedAt(null);
        })
        .catch(() => {});
      fetchRecommendations({
        lat: origin.lat,
        lng: origin.lng,
        vehicle: selectedVehicle,
        at: arrivalTime || undefined,
        stayMinutes,
      })
        .then((data) => setRecommendations(data.recommendations))
        .catch(() => {});
    };

    window.addEventListener("lanespot:occupancy-changed", syncOccupancy);
    window.addEventListener("focus", syncOccupancy);
    const interval = window.setInterval(syncOccupancy, 10_000);
    return () => {
      window.removeEventListener("lanespot:occupancy-changed", syncOccupancy);
      window.removeEventListener("focus", syncOccupancy);
      window.clearInterval(interval);
    };
  }, [
    filters,
    effectiveMaxDistStr,
    origin,
    selectedVehicle,
    arrivalTime,
    stayMinutes,
  ]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-4">
      {/* Offline cached notice ("Last synced <time>") */}
      {offlineSyncedAt && (
        <aside
          role="status"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-sm font-bold"
          style={{
            backgroundColor: "var(--color-status-recent-bg)",
            borderColor: "var(--color-demo-banner-border)",
            color: "var(--color-status-recent-text)",
          }}
        >
          <span className="inline-flex items-center gap-2">
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Offline cache · Last synced {formatRelativeTime(offlineSyncedAt)}{" "}
              ({formatAbsoluteTime(offlineSyncedAt)})
            </span>
          </span>
          <button
            type="button"
            onClick={retryLoad}
            className="tap-target rounded-xl border px-3 text-xs font-extrabold"
            style={{
              backgroundColor: "var(--color-bg-surface)",
              borderColor: "var(--color-demo-banner-border)",
              color: "var(--color-text-primary)",
            }}
          >
            Refresh
          </button>
        </aside>
      )}

      {/* Top Filters, Plan Ahead & Natural-Language + Voice Search Bar */}
      <section
        aria-label="Vehicle, natural search, plan ahead, and filters"
        className="mb-6 space-y-4 rounded-2xl border p-4"
        style={{
          backgroundColor: "var(--color-bg-surface)",
          borderColor: "var(--color-border-card)",
        }}
      >
        {/* Row 1: Vehicle + Natural-language & Voice search */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-end">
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

          {/* Natural-language search + Voice search */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runNaturalLanguageParse(nlInput);
            }}
            className="lg:col-span-8"
          >
            <label
              htmlFor="nl-spot-search"
              className="mb-1.5 block text-sm font-bold"
              style={{ color: "var(--color-text-secondary)" }}
            >
              पार्किंग शोधा · Ask in English, मराठी or हिंदी
            </label>
            <div className="flex flex-wrap gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2"
                  style={{ color: "var(--color-text-secondary)" }}
                  aria-hidden="true"
                />
                <input
                  id="nl-spot-search"
                  type="search"
                  value={nlInput}
                  onChange={(e) => {
                    setNlInput(e.target.value);
                    setFilters((prev) => ({ ...prev, q: e.target.value }));
                  }}
                  placeholder='Try "free car near market for 2 hours at 6 pm"'
                  className="tap-target w-full rounded-xl border pr-10 pl-12 text-base"
                  style={{
                    backgroundColor: "var(--color-bg-page)",
                    borderColor: "var(--color-border-subtle)",
                    color: "var(--color-text-primary)",
                  }}
                />
                {nlInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setNlInput("");
                      setFilters((prev) => ({ ...prev, q: "" }));
                    }}
                    aria-label="Clear search text"
                    className="tap-target absolute top-1/2 right-1 flex -translate-y-1/2 items-center justify-center rounded-lg"
                    style={{ color: "var(--color-text-secondary)" }}
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={isParsing || !nlInput.trim()}
                className="tap-target inline-flex items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-extrabold disabled:opacity-60"
                style={{
                  backgroundColor: "var(--color-accent)",
                  color: "var(--color-accent-text)",
                }}
              >
                {isParsing ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>Parse filters</span>
              </button>

              <VoiceSearchButton
                onTranscript={(text) => {
                  setNlInput(text);
                  void runNaturalLanguageParse(text);
                }}
              />
            </div>
          </form>
        </div>

        {/* Row 2: Plan Ahead (Arrival time + Stay length) + Destination + Location */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
          {/* Arrival time picker */}
          <div className="lg:col-span-3">
            <label
              htmlFor="plan-arrival-time"
              className="mb-1 block text-sm font-semibold"
              style={{ color: "var(--color-text-secondary)" }}
            >
              Arrival time (default: now)
            </label>
            <div className="flex items-center gap-1">
              <div className="relative flex-1">
                <Clock
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--color-text-secondary)" }}
                  aria-hidden="true"
                />
                <input
                  id="plan-arrival-time"
                  type="time"
                  value={arrivalTime}
                  onChange={(e) => setArrivalTime(e.target.value)}
                  className="tap-target w-full rounded-xl border pr-2 pl-9 text-base font-medium"
                  style={{
                    backgroundColor: "var(--color-bg-page)",
                    borderColor: "var(--color-border-subtle)",
                    color: "var(--color-text-primary)",
                  }}
                />
              </div>
              {arrivalTime && (
                <button
                  type="button"
                  onClick={() => setArrivalTime("")}
                  className="tap-target rounded-xl border px-2.5 text-xs font-bold"
                  style={{
                    backgroundColor: "var(--color-bg-page)",
                    borderColor: "var(--color-border-subtle)",
                    color: "var(--color-text-primary)",
                  }}
                >
                  Now
                </button>
              )}
            </div>
          </div>

          {/* Stay length selector */}
          <div className="lg:col-span-2">
            <label
              htmlFor="plan-stay-length"
              className="mb-1 block text-sm font-semibold"
              style={{ color: "var(--color-text-secondary)" }}
            >
              Stay length
            </label>
            <select
              id="plan-stay-length"
              value={stayMinutes ? String(stayMinutes) : ""}
              onChange={(e) =>
                setStayMinutes(e.target.value ? Number(e.target.value) : null)
              }
              className="tap-target w-full rounded-xl border px-3 text-base font-medium"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            >
              {STAY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Destination landmark selector */}
          <div className="lg:col-span-4">
            <label
              htmlFor="destination-landmark"
              className="mb-1 block text-sm font-semibold"
              style={{ color: "var(--color-text-secondary)" }}
            >
              गंतव्य · Destination (demo landmarks)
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

          {/* Geolocation button */}
          <div className="flex flex-wrap gap-2 lg:col-span-3 lg:justify-end">
            <button
              type="button"
              onClick={handleFindNearMe}
              disabled={isLocating}
              className="tap-target inline-flex w-full items-center justify-center gap-2 rounded-xl border px-3 text-sm font-bold disabled:opacity-60 sm:w-auto"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-card)",
                color: "var(--color-text-primary)",
              }}
            >
              {isLocating ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <LocateFixed className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>Near me</span>
            </button>

            {isUsingBrowserLocation && (
              <button
                type="button"
                onClick={handleResetDemoStop}
                className="tap-target inline-flex items-center justify-center rounded-xl border px-3 text-xs font-bold"
                style={{
                  backgroundColor: "var(--color-bg-surface)",
                  borderColor: "var(--color-border-subtle)",
                  color: "var(--color-text-primary)",
                }}
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Row 3: Classic distance / vehicle / rules dropdowns */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
              onChange={(e) => {
                setCustomMaxDist(null);
                setFilters((prev) => ({
                  ...prev,
                  maxDistance: e.target.value as SpotFilters["maxDistance"],
                }));
              }}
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

          <div>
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
        </div>

        {/* Editable parsed / active filter chips */}
        {hasActiveFilters && (
          <div
            aria-label="Active editable filter chips"
            className="flex flex-wrap items-center gap-2 pt-1"
          >
            {parsedMode && (
              <span
                className="rounded-full px-2.5 py-1 text-xs font-bold"
                style={{
                  backgroundColor: "var(--color-demo-bg)",
                  color: "var(--color-demo-text)",
                }}
              >
                {parsedMode === "llm" ? "AI parsed" : "Keyword parsed"}
              </span>
            )}

            {filters.vehicle && (
              <button
                type="button"
                onClick={() =>
                  setFilters((prev) => ({ ...prev, vehicle: "" }))
                }
                className="tap-target inline-flex items-center gap-1 rounded-full border px-3 text-sm font-bold"
                style={{
                  backgroundColor: "var(--color-bg-page)",
                  borderColor: "var(--color-border-card)",
                  color: "var(--color-text-primary)",
                }}
              >
                <span>Vehicle: {filters.vehicle}</span>
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            {effectiveMaxDistStr && (
              <button
                type="button"
                onClick={() => {
                  setCustomMaxDist(null);
                  setFilters((prev) => ({ ...prev, maxDistance: "" }));
                }}
                className="tap-target inline-flex items-center gap-1 rounded-full border px-3 text-sm font-bold"
                style={{
                  backgroundColor: "var(--color-bg-page)",
                  borderColor: "var(--color-border-card)",
                  color: "var(--color-text-primary)",
                }}
              >
                <span>Within {effectiveMaxDistStr} m</span>
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            {filters.rules !== "all" && (
              <button
                type="button"
                onClick={() =>
                  setFilters((prev) => ({ ...prev, rules: "all" }))
                }
                className="tap-target inline-flex items-center gap-1 rounded-full border px-3 text-sm font-bold"
                style={{
                  backgroundColor: "var(--color-bg-page)",
                  borderColor: "var(--color-border-card)",
                  color: "var(--color-text-primary)",
                }}
              >
                <span>
                  {filters.rules === "free_only"
                    ? "Free only"
                    : filters.rules === "public_lane"
                      ? "Public lane"
                      : "Free + Public"}
                </span>
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            {stayMinutes && (
              <button
                type="button"
                onClick={() => setStayMinutes(null)}
                className="tap-target inline-flex items-center gap-1 rounded-full border px-3 text-sm font-bold"
                style={{
                  backgroundColor: "var(--color-bg-page)",
                  borderColor: "var(--color-border-card)",
                  color: "var(--color-text-primary)",
                }}
              >
                <span>
                  Stay: {stayMinutes >= 240 ? "4 h+" : `${stayMinutes} min`}
                </span>
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            {arrivalTime && (
              <button
                type="button"
                onClick={() => setArrivalTime("")}
                className="tap-target inline-flex items-center gap-1 rounded-full border px-3 text-sm font-bold"
                style={{
                  backgroundColor: "var(--color-bg-page)",
                  borderColor: "var(--color-border-card)",
                  color: "var(--color-text-primary)",
                }}
              >
                <span>Arrive: {arrivalTime} IST</span>
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={clearFilters}
              className="tap-target rounded-full px-3 text-sm font-bold underline"
              style={{ color: "var(--color-text-secondary)" }}
            >
              Clear all
            </button>
          </div>
        )}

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

        {/* Mobile-only Map / List toggle */}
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
        <div
          className={`lg:col-span-6 ${
            viewMode === "map" ? "hidden lg:block" : "block"
          }`}
        >
          {/* Saved Trip View (destination + up to 3 preferred lanes) */}
          <TripViewCard allSpots={spots} />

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
                search or stay-length filters.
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

          {loadState === "ready" && spots.length > 0 && (
            <section aria-label="Side lane parking list" className="space-y-3">
              {spots.map((spot) => (
                <SpotCard key={spot.id} spot={spot} />
              ))}
            </section>
          )}
        </div>

        {/* Right column: Sticky Leaflet Map */}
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
