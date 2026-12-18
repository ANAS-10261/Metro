import { useEffect, useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { DemoDataBadge } from "./DemoDataBanner";
import { ZeroMileMarkerIcon } from "./WarliIllustrations";
import { useFeedback } from "../context/FeedbackContext";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const SPLASH_SEEN_KEY = "lanespot_splash_seen_v1";
const INSTALL_DISMISSED_KEY = "lanespot_install_dismissed_v1";

export function SplashScreen() {
  const [visible, setVisible] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(SPLASH_SEEN_KEY) !== "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onReplay = () => {
      setVisible(true);
    };
    window.addEventListener("lanespot:replay-splash", onReplay);
    return () => window.removeEventListener("lanespot:replay-splash", onReplay);
  }, []);

  useEffect(() => {
    if (!visible) return;
    try {
      window.sessionStorage.setItem(SPLASH_SEEN_KEY, "1");
    } catch {
      // Ignore storage failures
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const timer = window.setTimeout(
      () => setVisible(false),
      prefersReduced ? 350 : 950
    );
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-label="ParkEase Nagpur Lane Spot splash screen"
      onClick={() => setVisible(false)}
      className="fixed inset-0 z-[1100] flex cursor-pointer flex-col items-center justify-center px-6 text-center"
      style={{
        backgroundColor: "var(--color-header-bg)",
        color: "var(--color-header-text)",
      }}
    >
      <span
        className="flex h-20 w-20 items-center justify-center rounded-3xl shadow-lg"
        style={{
          backgroundColor: "var(--color-accent)",
          color: "var(--color-accent-text)",
        }}
        aria-hidden="true"
      >
        <ZeroMileMarkerIcon className="h-12 w-12" />
      </span>

      <h1 className="mt-5 mb-1 text-3xl font-extrabold tracking-tight">
        Lane Spot · ParkEase Nagpur
      </h1>
      <p
        className="m-0 text-lg font-semibold"
        style={{ color: "var(--color-header-subtext)" }}
      >
        मुख्य रस्ता नको, गल्लीत जागा शोधा.
      </p>
      <p
        className="mt-1 mb-5 text-base"
        style={{ color: "var(--color-header-subtext)" }}
      >
        Dharampeth, Nagpur side-lane parking pilot
      </p>

      <DemoDataBadge />

      <button
        type="button"
        onClick={() => setVisible(false)}
        className="tap-target mt-6 rounded-xl px-5 text-sm font-bold underline"
        style={{ color: "var(--color-header-subtext)" }}
      >
        Tap anywhere to continue
      </button>
    </div>
  );
}

export function InstallPromptBanner() {
  const { showToast, openDialog } = useFeedback();
  const [deferredEvent, setDeferredEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(INSTALL_DISMISSED_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      setDeferredEvent(event as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (dismissed) return null;

  function handleDismiss() {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(INSTALL_DISMISSED_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  }

  async function handleInstall() {
    if (deferredEvent) {
      await deferredEvent.prompt();
      const choice = await deferredEvent.userChoice;
      setDeferredEvent(null);
      if (choice.outcome === "accepted") {
        showToast({
          variant: "success",
          title: "Added to home screen",
          message: "Lane Spot is ready for one-tap access near Dharampeth.",
        });
        handleDismiss();
      }
      return;
    }

    openDialog({
      variant: "success",
      title: "Add Lane Spot to your home screen",
      message:
        "In Chrome or Safari, open your browser menu and choose 'Add to Home screen' (or 'Install app') for quick access in Dharampeth.",
      confirmLabel: "Close",
    });
  }

  return (
    <aside
      aria-label="Add to home screen prompt"
      className="print:hidden mx-auto mt-4 max-w-6xl px-4"
    >
      <div
        className="flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between"
        style={{
          backgroundColor: "var(--color-bg-surface)",
          borderColor: "var(--color-border-card)",
        }}
      >
        <div className="flex items-start gap-3">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
            style={{
              backgroundColor: "var(--color-bg-surface-muted)",
              color: "var(--color-header-bg)",
            }}
            aria-hidden="true"
          >
            <Smartphone className="h-5 w-5" />
          </span>
          <div>
            <p className="m-0 text-base font-bold leading-snug">
              होम स्क्रीनवर जोडा · Add Lane Spot to your home screen
            </p>
            <p
              className="m-0 text-sm"
              style={{ color: "var(--color-text-secondary)" }}
            >
              Open Dharampeth side-lane options in one tap before reaching the
              busy road.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleInstall()}
            className="tap-target inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-extrabold sm:flex-none"
            style={{
              backgroundColor: "var(--color-accent)",
              color: "var(--color-accent-text)",
            }}
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Add to home screen</span>
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss install prompt"
            className="tap-target inline-flex items-center justify-center gap-1 rounded-xl border px-3 text-sm font-bold"
            style={{
              backgroundColor: "var(--color-bg-page)",
              borderColor: "var(--color-border-subtle)",
              color: "var(--color-text-primary)",
            }}
          >
            <X className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Not now</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
