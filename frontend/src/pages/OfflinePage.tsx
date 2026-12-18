import { Link } from "react-router-dom";
import { Bookmark, RotateCcw, WifiOff } from "lucide-react";
import { DemoDataBadge } from "../components/DemoDataBanner";
import { WarliOffline } from "../components/WarliIllustrations";

export function OfflinePage() {
  function handleRetry() {
    window.location.reload();
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <section
        aria-labelledby="offline-heading"
        className="rounded-3xl border p-6 text-center sm:p-8"
        style={{
          backgroundColor: "var(--color-bg-surface)",
          borderColor: "var(--color-border-card)",
        }}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-bold"
            style={{
              backgroundColor: "var(--color-status-recent-bg)",
              color: "var(--color-status-recent-text)",
            }}
          >
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Offline</span>
          </span>
          <DemoDataBadge />
        </div>

        <WarliOffline className="mx-auto h-40 w-auto" />

        <h1
          id="offline-heading"
          className="mt-4 mb-2 text-2xl font-extrabold sm:text-3xl"
        >
          इंटरनेट कनेक्शन नाही · You&apos;re offline
        </h1>
        <p
          className="mx-auto mt-0 mb-6 max-w-md text-base"
          style={{ color: "var(--color-text-secondary)" }}
        >
          Connect to mobile data or Wi-Fi to load the latest Dharampeth
          side-lane reports and OpenStreetMap tiles.
        </p>

        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={handleRetry}
            className="tap-target inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-base font-extrabold"
            style={{
              backgroundColor: "var(--color-accent)",
              color: "var(--color-accent-text)",
            }}
          >
            <RotateCcw className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Try again</span>
          </button>

          <Link
            to="/saved"
            className="tap-target inline-flex items-center justify-center gap-2 rounded-xl border px-6 py-3 text-base font-bold no-underline"
            style={{
              backgroundColor: "var(--color-bg-page)",
              borderColor: "var(--color-border-card)",
              color: "var(--color-text-primary)",
            }}
          >
            <Bookmark className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Saved lanes</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
