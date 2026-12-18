import { Link } from "react-router-dom";
import { ArrowLeft, Info, ShieldCheck } from "lucide-react";
import { DemoDataBadge } from "../components/DemoDataBanner";

export function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-4">
      <nav aria-label="Breadcrumb" className="mb-4">
        <Link
          to="/"
          className="tap-target inline-flex items-center gap-2 rounded-xl border px-4 text-base font-bold no-underline"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-subtle)",
            color: "var(--color-text-primary)",
          }}
        >
          <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>Back to home</span>
        </Link>
      </nav>

      <article
        className="space-y-4 rounded-3xl border p-6 sm:p-8"
        style={{
          backgroundColor: "var(--color-bg-surface)",
          borderColor: "var(--color-border-card)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="m-0 flex items-center gap-2 text-2xl font-extrabold">
            <ShieldCheck
              className="h-6 w-6 shrink-0"
              style={{ color: "var(--color-header-bg)" }}
              aria-hidden="true"
            />
            <span>गोपनीयता · Privacy</span>
          </h1>
          <DemoDataBadge />
        </div>

        <p
          className="m-0 text-base"
          style={{ color: "var(--color-text-secondary)" }}
        >
          ParkEase Nagpur (Lane Spot) is designed to collect zero personal data
          from drivers:
        </p>

        <ul className="space-y-2 pl-5 text-base">
          <li>
            <strong>No accounts, names, or phone numbers:</strong> You can
            browse lanes, save favorites, and submit reports without signing in.
          </li>
          <li>
            <strong>Anonymous device ID only:</strong> A random ID stored in
            your browser&apos;s local storage prevents duplicate reports within
            10 minutes and powers &ldquo;My reports&rdquo;.
          </li>
          <li>
            <strong>Optional browser location:</strong> Used only on your device
            to calculate walking distances. Declining falls back cleanly to
            Dharampeth chowk.
          </li>
        </ul>
      </article>
    </main>
  );
}

export function AboutPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-4">
      <nav aria-label="Breadcrumb" className="mb-4">
        <Link
          to="/"
          className="tap-target inline-flex items-center gap-2 rounded-xl border px-4 text-base font-bold no-underline"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-subtle)",
            color: "var(--color-text-primary)",
          }}
        >
          <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>Back to home</span>
        </Link>
      </nav>

      <article
        className="space-y-4 rounded-3xl border p-6 sm:p-8"
        style={{
          backgroundColor: "var(--color-bg-surface)",
          borderColor: "var(--color-border-card)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="m-0 flex items-center gap-2 text-2xl font-extrabold">
            <Info
              className="h-6 w-6 shrink-0"
              style={{ color: "var(--color-accent)" }}
              aria-hidden="true"
            />
            <span>आमच्याबद्दल · About ParkEase Nagpur</span>
          </h1>
          <DemoDataBadge />
        </div>

        <p
          className="m-0 text-base"
          style={{ color: "var(--color-text-secondary)" }}
        >
          Built as a focused hackathon prototype for{" "}
          <strong style={{ color: "var(--color-text-primary)" }}>
            Dharampeth, Nagpur
          </strong>
          . Main roads like WHC Road get choked when drivers circle for parking
          while quieter side lanes sit a 2-minute walk away.
        </p>

        <p
          className="m-0 text-base"
          style={{ color: "var(--color-text-secondary)" }}
        >
          Our principle is honesty first: every listing shows its source, last
          checked time, and plain-language rules. We never claim real-time
          availability or official clearance, and every driver update goes
          through human review before changing a spot.
        </p>
      </article>
    </main>
  );
}
