import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ClipboardCheck,
  Clock,
  Info,
  MapPin,
  Users,
} from "lucide-react";
import { DemoDataBadge } from "../components/DemoDataBanner";

export function VerifyPage() {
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
          <span>Back to side lanes</span>
        </Link>
      </nav>

      <article className="space-y-4">
        <header>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="m-0 text-2xl font-bold sm:text-3xl">
              How we verify
            </h1>
            <DemoDataBadge />
          </div>
          <p
            className="mt-2 mb-0 text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Here&apos;s what goes into each Dharampeth side-lane parking report
            — and what this app does not claim.
          </p>
        </header>

        <ol className="m-0 list-none space-y-3 p-0">
          <li
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: "var(--color-bg-surface)",
              borderColor: "var(--color-border-card)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="m-0 inline-flex items-center gap-2 text-lg font-bold">
                <MapPin
                  className="h-5 w-5 shrink-0"
                  style={{ color: "var(--color-accent)" }}
                  aria-hidden="true"
                />
                <span>1. Field checks by the team</span>
              </h2>
              <DemoDataBadge />
            </div>
            <p
              className="mt-2 mb-0 text-base"
              style={{ color: "var(--color-text-secondary)" }}
            >
              The team visits each side lane in Dharampeth to record access,
              visible signs, vehicle fit (2W / 4W), and an estimated space
              count.
            </p>
          </li>

          <li
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: "var(--color-bg-surface)",
              borderColor: "var(--color-border-card)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="m-0 inline-flex items-center gap-2 text-lg font-bold">
                <Users
                  className="h-5 w-5 shrink-0"
                  style={{ color: "var(--color-accent)" }}
                  aria-hidden="true"
                />
                <span>2. Local contacts confirming rules</span>
              </h2>
              <DemoDataBadge />
            </div>
            <p
              className="mt-2 mb-0 text-base"
              style={{ color: "var(--color-text-secondary)" }}
            >
              Nearby shopkeepers and local contacts help confirm parking rules,
              time limits, and pricing. Prices are only displayed when
              confirmed; otherwise the spot shows{" "}
              <strong style={{ color: "var(--color-text-primary)" }}>
                Not confirmed
              </strong>
              .
            </p>
          </li>

          <li
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: "var(--color-bg-surface)",
              borderColor: "var(--color-border-card)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="m-0 inline-flex items-center gap-2 text-lg font-bold">
                <ClipboardCheck
                  className="h-5 w-5 shrink-0"
                  style={{ color: "var(--color-accent)" }}
                  aria-hidden="true"
                />
                <span>3. Driver reports reviewed by a person</span>
              </h2>
              <DemoDataBadge />
            </div>
            <p
              className="mt-2 mb-0 text-base"
              style={{ color: "var(--color-text-secondary)" }}
            >
              Anonymous driver reports (with no name or phone number) go into a
              review queue. A person reviews each report before any listing
              changes, and rule/detail reports trigger a manual check.
            </p>
          </li>

          <li
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: "var(--color-bg-surface)",
              borderColor: "var(--color-border-card)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="m-0 inline-flex items-center gap-2 text-lg font-bold">
                <Clock
                  className="h-5 w-5 shrink-0"
                  style={{ color: "var(--color-accent)" }}
                  aria-hidden="true"
                />
                <span>4. Freshness shown on every listing</span>
              </h2>
              <DemoDataBadge />
            </div>
            <p
              className="mt-2 mb-0 text-base"
              style={{ color: "var(--color-text-secondary)" }}
            >
              Every lane shows its source and when it was last checked. Reports
              older than 3 days carry a clear warning:{" "}
              <strong style={{ color: "var(--color-text-primary)" }}>
                Old information, treat with care
              </strong>
              .
            </p>
          </li>
        </ol>

        {/* Plain honesty statement */}
        <aside
          aria-labelledby="our-promise-heading"
          className="rounded-2xl border p-5"
          style={{
            backgroundColor: "var(--color-demo-banner-bg)",
            borderColor: "var(--color-demo-banner-border)",
            color: "var(--color-demo-text)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="our-promise-heading"
              className="m-0 inline-flex items-center gap-2 text-lg font-bold"
            >
              <Info className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Our promise</span>
            </h2>
            <DemoDataBadge />
          </div>
          <p className="mt-2 mb-1 text-base font-bold">
            ParkEase Nagpur does not show real-time occupancy or instant space counts.
          </p>
          <p className="m-0 text-base">
            Statuses are time-stamped reports — never real-time sensors,
            guaranteed spaces, or official clearance. Lane conditions can
            change after a check, so always read posted local signs on arrival.
          </p>
        </aside>
      </article>
    </main>
  );
}
