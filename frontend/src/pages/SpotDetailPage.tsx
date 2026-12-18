import { useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Car,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  Flag,
  Footprints,
  HelpCircle,
  History,
  Info,
  Loader2,
  Megaphone,
  RotateCcw,
  Scale,
  Share2,
  Tag,
  ThumbsUp,
  WifiOff,
} from "lucide-react";
import {
  API_BASE_URL,
  fetchSpotById,
  RateLimitError,
  recordDirectionTap,
  SpotNotFoundError,
  submitConfirmation,
} from "../lib/api";
import {
  readCachedSpotDetail,
  saveCachedSpotDetail,
} from "../lib/offlineCache";
import { getAnonymousDeviceId } from "../lib/deviceId";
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
import {
  ConfidenceBadge,
  FreshnessTierBadge,
  OccupiedBadge,
  RuleStateBadge,
} from "../components/RuleAndConfidenceBadges";
import { StatusBadge } from "../components/StatusBadge";
import { WalkingRouteMap } from "../components/WalkingRouteMap";
import { useCompare } from "../context/CompareContext";
import { useFeedback } from "../context/FeedbackContext";
import { useOutcomeCheck } from "../context/OutcomeCheckContext";
import { useParkTimer } from "../context/ParkTimerContext";
import { usePreferences } from "../context/PreferencesContext";
import { useSavedLanes } from "../context/SavedLanesContext";

type LoadState = "loading" | "ready" | "not_found" | "error";

export function SpotDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isSharedView = searchParams.get("shared") === "1";

  const { origin: activeOrigin, formatWalkLabel } = usePreferences();
  const { isSaved, toggleSaved } = useSavedLanes();
  const { isSelected, toggleCompare } = useCompare();
  const { parked, startParking, clearParking } = useParkTimer();
  const { markDirectionsOpened } = useOutcomeCheck();
  const { showToast, openDialog } = useFeedback();

  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [spot, setSpot] = useState<ParkingSpot | null>(null);
  const [origin, setOrigin] = useState<OriginPoint>(DEMO_BUSY_STREET_STOP);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [reloadCount, setReloadCount] = useState<number>(0);
  const [confirmBusy, setConfirmBusy] = useState<boolean>(false);
  const [offlineSyncedAt, setOfflineSyncedAt] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setLoadState("not_found");
      return;
    }

    const controller = new AbortController();
    setLoadState("loading");
    setErrorMessage("");

    fetchSpotById(id, controller.signal, {
      lat: activeOrigin.lat,
      lng: activeOrigin.lng,
    })
      .then((data) => {
        setSpot(data.spot);
        setOrigin(activeOrigin ?? data.origin);
        setOfflineSyncedAt(null);
        saveCachedSpotDetail(data.spot);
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
        const cached = readCachedSpotDetail(id);
        if (cached) {
          setSpot(cached.spot);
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

    return () => {
      controller.abort();
    };
  }, [id, reloadCount, activeOrigin]);

  useEffect(() => {
    if (!id) return;
    const refreshSilently = () => {
      if (document.visibilityState !== "visible") return;
      fetchSpotById(id)
        .then((data) => {
          setSpot(data.spot);
        })
        .catch(() => {
          // Ignore transient background refresh errors
        });
    };
    window.addEventListener("lanespot:occupancy-changed", refreshSilently);
    window.addEventListener("focus", refreshSilently);
    const interval = window.setInterval(refreshSilently, 10_000);
    return () => {
      window.removeEventListener("lanespot:occupancy-changed", refreshSilently);
      window.removeEventListener("focus", refreshSilently);
      window.clearInterval(interval);
    };
  }, [id]);

  async function handleConfirmAccurate() {
    if (!spot || confirmBusy) return;
    setConfirmBusy(true);
    try {
      const res = await submitConfirmation({
        spotId: spot.id,
        kind: "still_accurate",
        deviceId: getAnonymousDeviceId(),
      });
      setSpot((prev) =>
        prev
          ? {
              ...prev,
              confidence_level: res.confidence_level,
              confidence_label: res.confidence_label,
              confidence_score: res.confidence_score,
              drivers_today: res.drivers_today,
              days_since_check: res.days_since_check,
            }
          : prev
      );
      showToast({
        variant: "success",
        title: "Thanks for confirming",
        message: `Updated confidence: ${res.confidence_label}.`,
      });
    } catch (err: unknown) {
      if (err instanceof RateLimitError) {
        openDialog({
          variant: "rate_limit",
          title: "Please wait before confirming again",
          message: err.message,
        });
      } else {
        showToast({
          variant: "error",
          title: "Could not record confirmation",
          message:
            err instanceof Error ? err.message : "Please try again shortly.",
        });
      }
    } finally {
      setConfirmBusy(false);
    }
  }

  async function handleSomethingChanged() {
    if (!spot || confirmBusy) return;
    setConfirmBusy(true);
    try {
      await submitConfirmation({
        spotId: spot.id,
        kind: "changed",
        deviceId: getAnonymousDeviceId(),
      });
    } catch {
      // Never block opening the report form if rate-limited or offline
    } finally {
      setConfirmBusy(false);
      navigate(`/spot/${spot.id}/report`);
    }
  }

  async function handleParkHere() {
    if (!spot) return;
    if (parked && parked.spot_id === spot.id) {
      await clearParking();
      showToast({
        variant: "success",
        title: "Spot released",
        message: "This spot is no longer shown as occupied by you.",
      });
      return;
    }
    await startParking(spot);
    showToast({
      variant: "success",
      title: "Marked as occupied",
      message: `${spot.name} is now shown as occupied to everyone until you leave.`,
    });
  }

  async function handleShare() {
    if (!spot) return;
    const shareUrl = `${window.location.origin}/spot/${spot.id}?shared=1`;
    const shareText = `${spot.name} (${spot.status_label}, last checked ${formatRelativeTime(spot.last_checked_at)} — Demo data)`;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `Lane Spot · ${spot.name}`,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        // Fall through to copy link
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast({
        variant: "success",
        title: "Link copied",
        message: "Share link copied to clipboard.",
      });
    } catch {
      openDialog({
        variant: "success",
        title: "Share this lane",
        message: shareUrl,
        confirmLabel: "Close",
      });
    }
  }

  function handleCompareToggle() {
    if (!spot) return;
    const result = toggleCompare(spot.id, spot.name);
    if (result === "full") {
      showToast({
        variant: "rate_limit",
        title: "You can compare up to 2 lanes",
        message: "Remove one from the Compare bar below first.",
      });
    } else {
      showToast({
        variant: "success",
        title:
          result === "added" ? "Added to compare" : "Removed from compare",
        message: spot.name,
      });
    }
  }

  const isParkedHere = Boolean(spot && parked && parked.spot_id === spot.id);

  return (
    <main className="mx-auto max-w-3xl px-4 py-4">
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

        {spot && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleShare()}
              className="tap-target inline-flex items-center gap-1.5 rounded-xl border px-3 text-sm font-bold"
              style={{
                backgroundColor: "var(--color-bg-surface)",
                borderColor: "var(--color-border-card)",
                color: "var(--color-text-primary)",
              }}
            >
              <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Share</span>
            </button>

            <button
              type="button"
              aria-pressed={isSelected(spot.id)}
              onClick={handleCompareToggle}
              className="tap-target inline-flex items-center gap-1.5 rounded-xl border px-3 text-sm font-bold"
              style={
                isSelected(spot.id)
                  ? {
                      backgroundColor: "var(--color-accent)",
                      borderColor: "var(--color-accent)",
                      color: "var(--color-accent-text)",
                    }
                  : {
                      backgroundColor: "var(--color-bg-surface)",
                      borderColor: "var(--color-border-card)",
                      color: "var(--color-text-primary)",
                    }
              }
            >
              <Scale className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{isSelected(spot.id) ? "Comparing" : "Compare"}</span>
            </button>

            <button
              type="button"
              aria-pressed={isSaved(spot.id)}
              onClick={() => {
                const added = toggleSaved(spot.id);
                showToast({
                  variant: "success",
                  title: added ? "Saved lane" : "Removed from saved lanes",
                  message: spot.name,
                });
              }}
              className="tap-target inline-flex items-center gap-1.5 rounded-xl border px-3 text-sm font-bold"
              style={
                isSaved(spot.id)
                  ? {
                      backgroundColor: "var(--color-header-bg)",
                      borderColor: "var(--color-header-bg)",
                      color: "var(--color-demo-bg)",
                    }
                  : {
                      backgroundColor: "var(--color-bg-surface)",
                      borderColor: "var(--color-border-card)",
                      color: "var(--color-text-primary)",
                    }
              }
            >
              <Bookmark
                className="h-4 w-4 shrink-0"
                fill={isSaved(spot.id) ? "currentColor" : "none"}
                aria-hidden="true"
              />
              <span>{isSaved(spot.id) ? "Saved" : "Save"}</span>
            </button>
          </div>
        )}
      </nav>

      {/* Offline cached notice */}
      {offlineSyncedAt && (
        <aside
          role="status"
          className="mb-4 flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-bold"
          style={{
            backgroundColor: "var(--color-status-recent-bg)",
            borderColor: "var(--color-demo-banner-border)",
            color: "var(--color-status-recent-text)",
          }}
        >
          <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Offline cache · Last synced {formatRelativeTime(offlineSyncedAt)} (
            {formatAbsoluteTime(offlineSyncedAt)})
          </span>
        </aside>
      )}

      {/* Shared lane summary banner when opened from a shared link */}
      {isSharedView && spot && (
        <aside
          aria-label="Shared lane summary"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3"
          style={{
            backgroundColor: "var(--color-demo-banner-bg)",
            borderColor: "var(--color-demo-banner-border)",
            color: "var(--color-demo-text)",
          }}
        >
          <p className="m-0 text-base font-bold">
            Shared side lane: {spot.name} — {spot.status_label} · Last checked{" "}
            {formatRelativeTime(spot.last_checked_at)}
          </p>
          <DemoDataBadge />
        </aside>
      )}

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
            to="/explore"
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

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {spot.is_occupied && (
                <OccupiedBadge label={spot.occupancy_label || "Occupied"} />
              )}
              <StatusBadge status={spot.status} label={spot.status_label} />
              <RuleStateBadge
                kind={spot.rule_state_kind}
                minutesUntil={spot.rule_minutes_until}
                ruleText={spot.rule_state_text}
              />
              <FreshnessTierBadge
                tier={spot.freshness_tier}
                label={spot.freshness_label}
              />
              <ConfidenceBadge
                level={spot.confidence_level}
                label={spot.confidence_label}
              />
            </div>

            {spot.photo_url && (
              <figure className="mt-4 mb-0">
                <img
                  src={`${API_BASE_URL}${spot.photo_url}`}
                  alt={`On-site field-check photo of ${spot.name}`}
                  className="max-h-64 w-full rounded-2xl border object-cover"
                  style={{ borderColor: "var(--color-border-subtle)" }}
                />
                <figcaption
                  className="mt-1 text-xs font-medium"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  On-site photo captured during team field check
                </figcaption>
              </figure>
            )}

            <p className="mt-3 mb-0 inline-flex items-center gap-2 font-semibold">
              <Footprints className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>
                {formatWalkLabel(
                  spot.walking_distance_m,
                  spot.walking_time_min
                )}{" "}
                from {origin.name} (estimate)
              </span>
            </p>

            {/* Active admin notices during display window */}
            {spot.active_notices && spot.active_notices.length > 0 && (
              <div className="mt-4 space-y-2">
                {spot.active_notices.map((notice) => (
                  <aside
                    key={notice.id}
                    aria-label="Lane notice"
                    className="flex items-start gap-2 rounded-xl border px-4 py-3"
                    style={{
                      backgroundColor: "var(--color-demo-banner-bg)",
                      borderColor: "var(--color-demo-banner-border)",
                      color: "var(--color-demo-text)",
                    }}
                  >
                    <Megaphone
                      className="mt-0.5 h-5 w-5 shrink-0"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="m-0 font-extrabold">{notice.title}</p>
                      <p className="mt-0.5 mb-0 text-sm">{notice.body}</p>
                    </div>
                  </aside>
                ))}
              </div>
            )}

            {/* Occupied alert visible to everyone */}
            {spot.is_occupied && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2 rounded-xl border-2 px-4 py-3"
                style={{
                  backgroundColor: "var(--color-status-full-bg)",
                  borderColor: "var(--color-status-full-marker)",
                  color: "var(--color-status-full-text)",
                }}
              >
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="m-0 font-extrabold">
                    This parking spot is currently occupied
                  </p>
                  <p className="mt-0.5 mb-0 text-sm font-semibold">
                    {isParkedHere
                      ? "You marked yourself parked here — tap 'I left' when you pull out."
                      : spot.occupied_since
                        ? `${spot.occupancy_label} · since ${formatRelativeTime(spot.occupied_since)}. Try another nearby side lane.`
                        : "Reported full. Try another nearby side lane."}
                  </p>
                </div>
              </div>
            )}

            {/* Smart alternate when spot is reported_full or restricted_now */}
            {spot.alternate_spot && (
              <aside
                aria-labelledby="smart-alt-heading"
                className="mt-4 rounded-2xl border-2 p-4"
                style={{
                  backgroundColor: "var(--color-status-open-bg)",
                  borderColor: "var(--color-header-bg)",
                  color: "var(--color-status-open-text)",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2
                    id="smart-alt-heading"
                    className="m-0 inline-flex items-center gap-1.5 text-base font-extrabold"
                  >
                    <Compass className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Try next best lane</span>
                  </h2>
                  {spot.alternate_spot.is_demo && <DemoDataBadge />}
                </div>
                <p className="mt-2 mb-1 text-lg font-extrabold">
                  {spot.alternate_spot.name}
                </p>
                <p className="mt-0 mb-3 text-sm font-semibold">
                  {spot.alternate_spot.why_recommended}
                </p>
                <Link
                  to={`/spot/${spot.alternate_spot.id}`}
                  className="tap-target inline-flex items-center justify-center gap-2 rounded-xl px-4 text-sm font-extrabold no-underline"
                  style={{
                    backgroundColor: "var(--color-header-bg)",
                    color: "var(--color-header-text)",
                  }}
                >
                  <span>Open alternate lane</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Link>
              </aside>
            )}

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

            {/* Time-aware rules schedule */}
            {spot.time_rules && spot.time_rules.length > 0 && (
              <section
                aria-label="Time-aware lane rules"
                className="mt-5 rounded-xl border p-4"
                style={{
                  backgroundColor: "var(--color-bg-page)",
                  borderColor: "var(--color-border-subtle)",
                }}
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="m-0 inline-flex items-center gap-1.5 text-base font-bold">
                    <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Scheduled rules (Nagpur IST)</span>
                  </h2>
                  <DemoDataBadge />
                </div>
                <ul className="m-0 list-none space-y-2 p-0 text-sm">
                  {spot.time_rules.map((rule) => (
                    <li
                      key={rule.id}
                      className="rounded-lg border px-3 py-2"
                      style={{
                        backgroundColor: "var(--color-bg-surface)",
                        borderColor: "var(--color-border-subtle)",
                      }}
                    >
                      <span className="font-bold uppercase">{rule.days}</span> ·{" "}
                      <span className="font-semibold">
                        {rule.start_time}–{rule.end_time}
                      </span>
                      <p className="mt-0.5 mb-0">{rule.text}</p>
                    </li>
                  ))}
                </ul>
              </section>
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

              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
                <dt
                  className="font-semibold"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Reported pattern
                </dt>
                <dd className="m-0 sm:col-span-2">
                  <span className="font-semibold">
                    {spot.peak_pattern_label}
                  </span>
                </dd>
              </div>

              {spot.max_stay_minutes !== undefined &&
                spot.max_stay_minutes !== null && (
                  <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-3 sm:gap-4">
                    <dt
                      className="font-semibold"
                      style={{ color: "var(--color-text-secondary)" }}
                    >
                      Posted stay limit
                    </dt>
                    <dd className="m-0 font-semibold sm:col-span-2">
                      Up to{" "}
                      {spot.max_stay_minutes >= 60
                        ? `${Math.round(spot.max_stay_minutes / 60)} hr`
                        : `${spot.max_stay_minutes} min`}
                    </dd>
                  </div>
                )}
            </dl>

            {/* Spot tags with attribution */}
            {spot.tags && spot.tags.length > 0 && (
              <section
                aria-labelledby="spot-tags-heading"
                className="mt-5 rounded-2xl border p-4"
                style={{
                  backgroundColor: "var(--color-bg-page)",
                  borderColor: "var(--color-border-subtle)",
                }}
              >
                <h2
                  id="spot-tags-heading"
                  className="mt-0 mb-2 inline-flex items-center gap-1.5 text-base font-bold"
                >
                  <Tag className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Lane features &amp; tags</span>
                </h2>
                <ul className="m-0 list-none space-y-1.5 p-0 text-sm">
                  {spot.tags.map((t) => (
                    <li
                      key={t.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2"
                      style={{
                        backgroundColor: "var(--color-bg-surface)",
                        borderColor: "var(--color-border-subtle)",
                      }}
                    >
                      <strong className="text-base">{t.label}</strong>
                      <span style={{ color: "var(--color-text-secondary)" }}>
                        {t.attribution}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Rule history ("What changed") */}
            {spot.change_log && spot.change_log.length > 0 && (
              <section
                aria-labelledby="what-changed-heading"
                className="mt-5 rounded-2xl border p-4"
                style={{
                  backgroundColor: "var(--color-bg-page)",
                  borderColor: "var(--color-border-subtle)",
                }}
              >
                <h2
                  id="what-changed-heading"
                  className="mt-0 mb-2 inline-flex items-center gap-1.5 text-base font-bold"
                >
                  <History className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>What changed</span>
                </h2>
                <ul className="m-0 list-none space-y-2 p-0 text-sm">
                  {spot.change_log.map((ch) => (
                    <li
                      key={ch.id}
                      className="rounded-xl border px-3 py-2"
                      style={{
                        backgroundColor: "var(--color-bg-surface)",
                        borderColor: "var(--color-border-subtle)",
                      }}
                    >
                      <p className="m-0 font-bold">
                        {ch.field}:{" "}
                        {ch.old_value ? (
                          <>
                            <span
                              className="line-through"
                              style={{ color: "var(--color-text-secondary)" }}
                            >
                              {ch.old_value}
                            </span>{" "}
                            &rarr; {ch.new_value}
                          </>
                        ) : (
                          ch.new_value
                        )}
                      </p>
                      <p
                        className="mt-0.5 mb-0 text-xs"
                        style={{ color: "var(--color-text-secondary)" }}
                      >
                        {formatRelativeTime(ch.changed_at)} (
                        {formatAbsoluteTime(ch.changed_at)})
                        {ch.via_report_id
                          ? ` · via reviewed report #${ch.via_report_id}`
                          : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Quick driver confirmation */}
            <section
              aria-labelledby="confirm-heading"
              className="mt-6 rounded-2xl border p-4"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="confirm-heading" className="m-0 text-base font-bold">
                  Are you at this lane? Help keep info fresh
                </h2>
                <DemoDataBadge />
              </div>
              <p
                className="mt-1 mb-3 text-sm"
                style={{ color: "var(--color-text-secondary)" }}
              >
                Anonymous one-tap check (limit: once every 10 minutes per
                device).
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={confirmBusy}
                  onClick={() => void handleConfirmAccurate()}
                  className="tap-target inline-flex items-center justify-center gap-2 rounded-xl border px-4 text-base font-bold disabled:opacity-60"
                  style={{
                    backgroundColor: "var(--color-status-open-bg)",
                    borderColor: "var(--color-status-open-marker)",
                    color: "var(--color-status-open-text)",
                  }}
                >
                  {confirmBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <ThumbsUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>Still accurate</span>
                </button>

                <button
                  type="button"
                  disabled={confirmBusy}
                  onClick={() => void handleSomethingChanged()}
                  className="tap-target inline-flex items-center justify-center gap-2 rounded-xl border px-4 text-base font-bold disabled:opacity-60"
                  style={{
                    backgroundColor: "var(--color-bg-surface)",
                    borderColor: "var(--color-border-card)",
                    color: "var(--color-text-primary)",
                  }}
                >
                  <Flag className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Something changed</span>
                </button>
              </div>
            </section>

            {/* Honesty callout */}
            <aside
              aria-label="Availability disclaimer"
              className="mt-5 flex items-start gap-2 rounded-xl border px-4 py-3"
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

            {/* Lane entry guide (positioned right above directions button) */}
            {(spot.entry_hint || spot.entry_photo_url) && (
              <section
                aria-labelledby="entry-guide-heading"
                className="mt-6 rounded-2xl border p-4"
                style={{
                  backgroundColor: "var(--color-bg-page)",
                  borderColor: "var(--color-border-card)",
                }}
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h2
                    id="entry-guide-heading"
                    className="m-0 inline-flex items-center gap-1.5 text-base font-extrabold"
                  >
                    <Compass
                      className="h-5 w-5 shrink-0"
                      style={{ color: "var(--color-accent)" }}
                      aria-hidden="true"
                    />
                    <span>Lane entry guide</span>
                  </h2>
                  {spot.is_demo && <DemoDataBadge />}
                </div>
                {spot.entry_hint && (
                  <p className="m-0 text-base font-medium">{spot.entry_hint}</p>
                )}
                {spot.entry_photo_url && (
                  <figure className="mt-3 mb-0">
                    <img
                      src={`${API_BASE_URL}${spot.entry_photo_url}`}
                      alt={`Entry view of ${spot.name}`}
                      className="max-h-56 w-full rounded-xl border object-cover"
                      style={{ borderColor: "var(--color-border-subtle)" }}
                    />
                    <figcaption
                      className="mt-1 text-xs font-medium"
                      style={{ color: "var(--color-text-secondary)" }}
                    >
                      Lane entrance photo from team field check
                    </figcaption>
                  </figure>
                )}
              </section>
            )}

            {/* Primary Actions */}
            <div className="mt-4 space-y-3">
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lng}&travelmode=walking`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  markDirectionsOpened(spot.id, spot.name);
                  recordDirectionTap(spot.id);
                }}
                className="tap-target flex w-full items-center justify-center gap-2 rounded-xl px-6 py-4 text-lg font-extrabold no-underline"
                style={{
                  backgroundColor: "var(--color-accent)",
                  color: "var(--color-accent-text)",
                }}
              >
                <ExternalLink className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Open walking directions</span>
              </a>

              <button
                type="button"
                onClick={() => void handleParkHere()}
                className="tap-target flex w-full items-center justify-center gap-2 rounded-xl border px-6 py-3 text-base font-extrabold"
                style={
                  isParkedHere
                    ? {
                        backgroundColor: "var(--color-status-open-bg)",
                        borderColor: "var(--color-status-open-marker)",
                        color: "var(--color-status-open-text)",
                      }
                    : {
                        backgroundColor: "var(--color-header-bg)",
                        borderColor: "var(--color-header-bg)",
                        color: "var(--color-header-text)",
                      }
                }
              >
                {isParkedHere ? (
                  <>
                    <CheckCircle2
                      className="h-5 w-5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Parked here — tap when you leave</span>
                  </>
                ) : (
                  <>
                    <Car className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>I parked here (show as occupied)</span>
                  </>
                )}
              </button>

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
