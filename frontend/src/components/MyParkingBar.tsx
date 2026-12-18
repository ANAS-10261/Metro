import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  Car,
  Clock,
  ExternalLink,
  X,
} from "lucide-react";
import { useFeedback } from "../context/FeedbackContext";
import { useParkTimer } from "../context/ParkTimerContext";
import { DemoDataBadge } from "./DemoDataBanner";

function formatElapsed(parkedAtIso: string, nowMs: number): string {
  const startMs = Date.parse(parkedAtIso);
  if (Number.isNaN(startMs)) return "0 min";
  const diffMin = Math.max(0, Math.floor((nowMs - startMs) / 60_000));
  if (diffMin < 60) return `${diffMin} min`;
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return mins === 0 ? `${hrs} hr` : `${hrs} hr ${mins} min`;
}

interface ReminderState {
  status: "active" | "within_30_min";
  minutesUntil: number;
  text: string;
  key: string;
}

function getActiveOrSoonReminder(
  windows: { start: string; end: string; text: string }[],
  nowMs: number
): ReminderState | null {
  for (const w of windows) {
    const startMs = Date.parse(w.start);
    const endMs = Date.parse(w.end);
    if (Number.isNaN(startMs) || Number.isNaN(endMs)) continue;
    if (nowMs >= startMs && nowMs < endMs) {
      return {
        status: "active",
        minutesUntil: 0,
        text: w.text,
        key: `${w.start}-active`,
      };
    }
    const minsUntil = Math.ceil((startMs - nowMs) / 60_000);
    if (minsUntil > 0 && minsUntil <= 30) {
      return {
        status: "within_30_min",
        minutesUntil: minsUntil,
        text: w.text,
        key: `${w.start}-soon`,
      };
    }
  }
  return null;
}

/**
 * Global "My parking" bar (stored purely in localStorage).
 * Shows elapsed time parked, walking directions back to car, and a 30-min
 * restriction reminder (Notification API if permitted, else in-app banner).
 */
export function MyParkingBar() {
  const { parked, clearParking } = useParkTimer();
  const { showToast } = useFeedback();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | "unsupported">(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }
    return Notification.permission;
  });
  const notifiedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!parked) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [parked]);

  const reminder = parked
    ? getActiveOrSoonReminder(parked.rule_windows, nowMs)
    : null;

  useEffect(() => {
    if (!parked || !reminder) return;
    if (notifiedKeyRef.current === reminder.key) return;
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      try {
        new Notification("ParkEase Nagpur — Parking reminder", {
          body:
            reminder.status === "active"
              ? `Restriction is active now at ${parked.spot_name}: ${reminder.text}`
              : `Restriction starts in ${reminder.minutesUntil} min at ${parked.spot_name}: ${reminder.text}`,
        });
        notifiedKeyRef.current = reminder.key;
      } catch {
        // Fallback to the always-visible in-app banner
      }
    }
  }, [parked, reminder]);

  if (!parked) return null;

  async function handleEnableAlerts() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      const result = await Notification.requestPermission();
      setNotifPerm(result);
      showToast({
        variant: result === "granted" ? "success" : "rate_limit",
        title:
          result === "granted"
            ? "Browser alerts enabled"
            : "Using in-app reminders instead",
      });
    } catch {
      // Ignore permission request errors
    }
  }

  async function handleEndParking() {
    await clearParking();
    showToast({
      variant: "success",
      title: "Spot released",
      message: "Your park timer ended and this spot is no longer marked occupied by you.",
    });
  }

  const backToCarUrl = `https://www.google.com/maps/dir/?api=1&destination=${parked.car_lat},${parked.car_lng}&travelmode=walking`;

  return (
    <aside
      aria-label="My parking timer"
      className="print:hidden border-b"
      style={{
        backgroundColor: "var(--color-status-open-bg)",
        borderColor: "var(--color-status-open-marker)",
        color: "var(--color-status-open-text)",
      }}
    >
      <div className="mx-auto max-w-7xl px-4 py-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: "var(--color-header-bg)",
                color: "var(--color-demo-bg)",
              }}
              aria-hidden="true"
            >
              <Car className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-base">My parking:</strong>
                <Link
                  to={`/spot/${parked.spot_id}`}
                  className="truncate font-bold underline"
                  style={{ color: "var(--color-status-open-text)" }}
                >
                  {parked.spot_name}
                </Link>
                <DemoDataBadge />
              </div>
              <p className="mt-0.5 mb-0 inline-flex items-center gap-1.5 text-sm font-semibold">
                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Parked for {formatElapsed(parked.parked_at, nowMs)} · Shown as occupied to everyone</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={backToCarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="tap-target inline-flex items-center justify-center gap-2 rounded-xl px-4 text-sm font-extrabold no-underline"
              style={{
                backgroundColor: "var(--color-accent)",
                color: "var(--color-accent-text)",
              }}
            >
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Directions back to car</span>
            </a>

            {notifPerm === "default" && parked.rule_windows.length > 0 && (
              <button
                type="button"
                onClick={() => void handleEnableAlerts()}
                className="tap-target inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-bold"
                style={{
                  backgroundColor: "var(--color-bg-surface)",
                  borderColor: "var(--color-status-open-marker)",
                  color: "var(--color-text-primary)",
                }}
              >
                <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Enable alerts</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleEndParking()}
              className="tap-target inline-flex items-center justify-center gap-1 rounded-xl border px-3 text-sm font-bold"
              style={{
                backgroundColor: "var(--color-bg-surface)",
                borderColor: "var(--color-status-open-marker)",
                color: "var(--color-text-primary)",
              }}
            >
              <X className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>I left</span>
            </button>
          </div>
        </div>

        {/* In-page restriction reminder when within 30 minutes (or active now) */}
        {reminder && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl border px-4 py-3 text-base font-bold"
            style={{
              backgroundColor:
                reminder.status === "active"
                  ? "var(--color-status-full-bg)"
                  : "var(--color-status-recent-bg)",
              borderColor:
                reminder.status === "active"
                  ? "var(--color-status-full-marker)"
                  : "var(--color-demo-banner-border)",
              color:
                reminder.status === "active"
                  ? "var(--color-status-full-text)"
                  : "var(--color-status-recent-text)",
            }}
          >
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0"
              aria-hidden="true"
            />
            <span>
              {reminder.status === "active"
                ? `Time restriction is active now: ${reminder.text}`
                : `Reminder: restriction starts in ${reminder.minutesUntil} min — ${reminder.text}`}
            </span>
          </div>
        )}
      </div>
    </aside>
  );
}
