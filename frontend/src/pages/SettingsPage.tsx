import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Contrast,
  Globe,
  Ruler,
  Settings as SettingsIcon,
  Sparkles,
  Type,
  WifiOff,
} from "lucide-react";
import { DemoDataBadge } from "../components/DemoDataBanner";
import { useFeedback } from "../context/FeedbackContext";
import {
  usePreferences,
  type AppLanguage,
  type DistanceUnit,
} from "../context/PreferencesContext";

const LANGUAGE_OPTIONS: { value: AppLanguage; label: string; sub: string }[] = [
  { value: "mr", label: "मराठी", sub: "Marathi + English" },
  { value: "hi", label: "हिंदी", sub: "Hindi + English" },
  { value: "en", label: "English", sub: "Plain English" },
];

export function SettingsPage() {
  const {
    language,
    textScale,
    highContrast,
    units,
    setLanguage,
    setTextScale,
    setHighContrast,
    setUnits,
  } = usePreferences();
  const { showToast, openDialog } = useFeedback();

  const effectivePx = Math.round(17 * textScale);

  function handleReplaySplash() {
    window.dispatchEvent(new CustomEvent("lanespot:replay-splash"));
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
            <SettingsIcon
              className="h-6 w-6 shrink-0"
              style={{ color: "var(--color-accent)" }}
              aria-hidden="true"
            />
            <span>सेटिंग्ज · Settings</span>
          </h1>
          <p
            className="mt-1 mb-0 text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Preferences are saved only on this browser.
          </p>
        </div>
        <DemoDataBadge />
      </header>

      <div className="space-y-4">
        {/* Language */}
        <section
          aria-labelledby="lang-heading"
          className="rounded-2xl border p-5"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-card)",
          }}
        >
          <h2
            id="lang-heading"
            className="mt-0 mb-3 flex items-center gap-2 text-lg font-bold"
          >
            <Globe
              className="h-5 w-5 shrink-0"
              style={{ color: "var(--color-accent)" }}
              aria-hidden="true"
            />
            <span>भाषा · Language</span>
          </h2>

          <div
            role="group"
            aria-labelledby="lang-heading"
            className="grid grid-cols-1 gap-2 sm:grid-cols-3"
          >
            {LANGUAGE_OPTIONS.map((opt) => {
              const active = language === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setLanguage(opt.value);
                    showToast({
                      variant: "success",
                      title: `Language set to ${opt.label}`,
                    });
                  }}
                  className="tap-target rounded-xl border px-4 py-3 text-left"
                  style={
                    active
                      ? {
                          backgroundColor: "var(--color-header-bg)",
                          borderColor: "var(--color-header-bg)",
                          color: "var(--color-header-text)",
                        }
                      : {
                          backgroundColor: "var(--color-bg-page)",
                          borderColor: "var(--color-border-subtle)",
                          color: "var(--color-text-primary)",
                        }
                  }
                >
                  <span className="block text-lg font-extrabold leading-tight">
                    {opt.label}
                  </span>
                  <span className="block text-xs opacity-90">{opt.sub}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Text size slider */}
        <section
          aria-labelledby="text-size-heading"
          className="rounded-2xl border p-5"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-card)",
          }}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2
              id="text-size-heading"
              className="m-0 flex items-center gap-2 text-lg font-bold"
            >
              <Type
                className="h-5 w-5 shrink-0"
                style={{ color: "var(--color-accent)" }}
                aria-hidden="true"
              />
              <span>अक्षर आकार · Text size</span>
            </h2>
            <span
              className="rounded-full px-3 py-1 text-sm font-bold"
              style={{
                backgroundColor: "var(--color-bg-surface-muted)",
                color: "var(--color-text-primary)",
              }}
            >
              {effectivePx}px ({Math.round(textScale * 100)}%)
            </span>
          </div>

          <label htmlFor="text-size-slider" className="sr-only">
            Adjust body text size from 17px to 21px
          </label>
          <input
            id="text-size-slider"
            type="range"
            min="1"
            max="1.25"
            step="0.05"
            value={textScale}
            onChange={(e) => setTextScale(Number(e.target.value))}
            className="tap-target w-full cursor-pointer"
            style={{ accentColor: "var(--color-header-bg)" }}
          />
          <div
            className="flex justify-between text-sm font-semibold"
            style={{ color: "var(--color-text-secondary)" }}
          >
            <span>Standard (17px)</span>
            <span>Large (19px)</span>
            <span>Extra large (21px)</span>
          </div>
        </section>

        {/* High-contrast toggle */}
        <section
          aria-labelledby="contrast-heading"
          className="rounded-2xl border p-5"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-card)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <h2
                id="contrast-heading"
                className="m-0 flex items-center gap-2 text-lg font-bold"
              >
                <Contrast
                  className="h-5 w-5 shrink-0"
                  style={{ color: "var(--color-accent)" }}
                  aria-hidden="true"
                />
                <span>उच्च कॉन्ट्रास्ट · High-contrast mode</span>
              </h2>
              <p
                className="mt-1 mb-0 text-base"
                style={{ color: "var(--color-text-secondary)" }}
              >
                Increases border strength and text contrast for bright Nagpur
                daylight.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={highContrast}
              onClick={() => {
                const next = !highContrast;
                setHighContrast(next);
                showToast({
                  variant: "success",
                  title: next
                    ? "High-contrast mode enabled"
                    : "Standard warm paper theme restored",
                });
              }}
              className="tap-target inline-flex items-center justify-center rounded-xl border-2 px-5 text-base font-extrabold"
              style={
                highContrast
                  ? {
                      backgroundColor: "var(--color-header-bg)",
                      borderColor: "var(--color-header-bg)",
                      color: "var(--color-header-text)",
                    }
                  : {
                      backgroundColor: "var(--color-bg-page)",
                      borderColor: "var(--color-border-card)",
                      color: "var(--color-text-primary)",
                    }
              }
            >
              {highContrast ? "On" : "Off"}
            </button>
          </div>
        </section>

        {/* Units */}
        <section
          aria-labelledby="units-heading"
          className="rounded-2xl border p-5"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-card)",
          }}
        >
          <h2
            id="units-heading"
            className="mt-0 mb-3 flex items-center gap-2 text-lg font-bold"
          >
            <Ruler
              className="h-5 w-5 shrink-0"
              style={{ color: "var(--color-accent)" }}
              aria-hidden="true"
            />
            <span>अंतर एकक · Distance units</span>
          </h2>

          <div
            role="group"
            aria-labelledby="units-heading"
            className="grid grid-cols-1 gap-2 sm:grid-cols-2"
          >
            {(
              [
                { value: "m", label: "Metres first (125 m · 2 min walk)" },
                { value: "min", label: "Walking minutes first (2 min walk)" },
              ] as { value: DistanceUnit; label: string }[]
            ).map((opt) => {
              const active = units === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setUnits(opt.value)}
                  className="tap-target rounded-xl border px-4 py-3 text-left text-base font-bold"
                  style={
                    active
                      ? {
                          backgroundColor: "var(--color-header-bg)",
                          borderColor: "var(--color-header-bg)",
                          color: "var(--color-header-text)",
                        }
                      : {
                          backgroundColor: "var(--color-bg-page)",
                          borderColor: "var(--color-border-subtle)",
                          color: "var(--color-text-primary)",
                        }
                  }
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Quick demo previews for Toast / Dialog / Splash / Offline */}
        <section
          aria-labelledby="preview-heading"
          className="rounded-2xl border p-5"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-subtle)",
          }}
        >
          <h2
            id="preview-heading"
            className="mt-0 mb-3 flex items-center gap-2 text-lg font-bold"
          >
            <Sparkles
              className="h-5 w-5 shrink-0"
              style={{ color: "var(--color-accent)" }}
              aria-hidden="true"
            />
            <span>Prototype state previews</span>
          </h2>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                showToast({
                  variant: "success",
                  title: "Report queued for review",
                  message: "The listing stays unchanged until reviewed.",
                })
              }
              className="tap-target rounded-xl border px-4 text-sm font-bold"
              style={{
                backgroundColor: "var(--color-status-open-bg)",
                borderColor: "var(--color-status-open-marker)",
                color: "var(--color-status-open-text)",
              }}
            >
              Success toast
            </button>

            <button
              type="button"
              onClick={() =>
                showToast({
                  variant: "error",
                  title: "Couldn't load side lanes",
                  message: "Check your connection, then try again.",
                })
              }
              className="tap-target rounded-xl border px-4 text-sm font-bold"
              style={{
                backgroundColor: "var(--color-status-full-bg)",
                borderColor: "var(--color-status-full-marker)",
                color: "var(--color-status-full-text)",
              }}
            >
              Error toast
            </button>

            <button
              type="button"
              onClick={() =>
                openDialog({
                  variant: "rate_limit",
                  title: "Report limit reached",
                  message:
                    "Please wait 10 minutes before reporting this lane again.",
                })
              }
              className="tap-target rounded-xl border px-4 text-sm font-bold"
              style={{
                backgroundColor: "var(--color-status-recent-bg)",
                borderColor: "var(--color-demo-banner-border)",
                color: "var(--color-status-recent-text)",
              }}
            >
              Rate-limit dialog
            </button>

            <button
              type="button"
              onClick={handleReplaySplash}
              className="tap-target rounded-xl border px-4 text-sm font-bold"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-card)",
                color: "var(--color-text-primary)",
              }}
            >
              Replay splash screen
            </button>

            <Link
              to="/offline"
              className="tap-target inline-flex items-center gap-1 rounded-xl border px-4 text-sm font-bold no-underline"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-card)",
                color: "var(--color-text-primary)",
              }}
            >
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Offline screen</span>
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
