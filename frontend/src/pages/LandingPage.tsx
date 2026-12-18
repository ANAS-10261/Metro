import { Link } from "react-router-dom";
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Compass,
  FileText,
  Flag,
  MapPin,
  Navigation,
  Search,
  ShieldCheck,
} from "lucide-react";
import { DemoDataBadge } from "../components/DemoDataBanner";
import {
  WarliMainVsSideLane,
  ZeroMileMarkerIcon,
} from "../components/WarliIllustrations";

export function LandingPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
      {/* Hero: Mobile 390 stacked, Desktop 1440 two-column */}
      <section
        aria-labelledby="hero-heading"
        className="grid grid-cols-1 items-center gap-8 rounded-3xl border p-6 sm:p-8 lg:grid-cols-12"
        style={{
          backgroundColor: "var(--color-bg-surface)",
          borderColor: "var(--color-border-card)",
        }}
      >
        <div className="space-y-4 lg:col-span-6">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold"
              style={{
                backgroundColor: "var(--color-header-bg)",
                color: "var(--color-header-text)",
              }}
            >
              <ZeroMileMarkerIcon className="h-4 w-4 shrink-0" />
              <span>नागपूर · Dharampeth Pilot</span>
            </span>
            <DemoDataBadge />
          </div>

          <h1
            id="hero-heading"
            className="m-0 text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl"
          >
            मुख्य रस्ता नको, गल्लीत जागा शोधा.
          </h1>

          <p
            className="m-0 text-lg font-medium sm:text-xl"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Don&apos;t crowd the main road. Discover the side-lane parking
            hidden just around the corner—with clear rules, source, and
            freshness.
          </p>

          <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap">
            <Link
              to="/explore"
              className="tap-target inline-flex items-center justify-center gap-2 rounded-xl px-6 py-4 text-lg font-extrabold no-underline"
              style={{
                backgroundColor: "var(--color-accent)",
                color: "var(--color-accent-text)",
              }}
            >
              <Search className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>पार्किंग शोधा · Find parking</span>
            </Link>

            <Link
              to="/location"
              className="tap-target inline-flex items-center justify-center gap-2 rounded-xl border px-5 py-3 text-base font-bold no-underline"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-card)",
                color: "var(--color-text-primary)",
              }}
            >
              <Compass className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Choose starting point</span>
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6">
          <WarliMainVsSideLane className="h-auto w-full" />
        </div>
      </section>

      {/* Trust strip */}
      <section
        aria-label="Trust commitments"
        className="mt-6 rounded-2xl border p-4 sm:p-5"
        style={{
          backgroundColor: "var(--color-header-bg)",
          borderColor: "var(--color-header-bg)",
          color: "var(--color-header-text)",
        }}
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <p className="m-0 flex items-center gap-2 text-lg font-bold">
            <ShieldCheck
              className="h-6 w-6 shrink-0"
              style={{ color: "var(--color-demo-bg)" }}
              aria-hidden="true"
            />
            <span>Every listing shows source and last checked</span>
          </p>

          <ul className="m-0 flex list-none flex-wrap gap-3 p-0 text-sm font-semibold">
            <li className="inline-flex items-center gap-1.5">
              <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Named source</span>
            </li>
            <li className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Age warnings (&gt;3 days)</span>
            </li>
            <li className="inline-flex items-center gap-1.5">
              <ClipboardCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Human-reviewed reports</span>
            </li>
          </ul>
        </div>
      </section>

      {/* How it works (3 steps) */}
      <section aria-labelledby="how-it-works-heading" className="mt-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="how-it-works-heading"
              className="m-0 text-2xl font-extrabold"
            >
              कसे काम करते · How it works
            </h2>
            <p
              className="mt-1 mb-0 text-base"
              style={{ color: "var(--color-text-secondary)" }}
            >
              Three quick steps off the crowded main road.
            </p>
          </div>
          <DemoDataBadge />
        </div>

        <ol className="m-0 grid list-none grid-cols-1 gap-4 p-0 md:grid-cols-3">
          <li
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: "var(--color-bg-surface)",
              borderColor: "var(--color-border-card)",
            }}
          >
            <span
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl font-extrabold"
              style={{
                backgroundColor: "var(--color-bg-surface-muted)",
                color: "var(--color-header-bg)",
              }}
              aria-hidden="true"
            >
              <Search className="h-5 w-5" />
            </span>
            <h3 className="mt-3 mb-1 text-xl font-bold">1. Find</h3>
            <p
              className="m-0 text-base"
              style={{ color: "var(--color-text-secondary)" }}
            >
              Pick two-wheeler or car near Dharampeth chowk and see the top 3
              side-lane options within a short walk.
            </p>
          </li>

          <li
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: "var(--color-bg-surface)",
              borderColor: "var(--color-border-card)",
            }}
          >
            <span
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl font-extrabold"
              style={{
                backgroundColor: "var(--color-bg-surface-muted)",
                color: "var(--color-header-bg)",
              }}
              aria-hidden="true"
            >
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <h3 className="mt-3 mb-1 text-xl font-bold">
              2. Check rules and freshness
            </h3>
            <p
              className="m-0 text-base"
              style={{ color: "var(--color-text-secondary)" }}
            >
              Read plain-language lane rules, confirmed price (or &ldquo;Not
              confirmed&rdquo;), source, and when it was last checked.
            </p>
          </li>

          <li
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: "var(--color-bg-surface)",
              borderColor: "var(--color-border-card)",
            }}
          >
            <span
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl font-extrabold"
              style={{
                backgroundColor: "var(--color-bg-surface-muted)",
                color: "var(--color-header-bg)",
              }}
              aria-hidden="true"
            >
              <Navigation className="h-5 w-5" />
            </span>
            <h3 className="mt-3 mb-1 text-xl font-bold">3. Go or report</h3>
            <p
              className="m-0 text-base"
              style={{ color: "var(--color-text-secondary)" }}
            >
              Open walking directions to the lane—or send an anonymous update if
              the lane is full or a rule changed.
            </p>
          </li>
        </ol>
      </section>

      {/* Pilot-area card (Dharampeth) */}
      <section
        aria-labelledby="pilot-area-heading"
        className="mt-10 rounded-3xl border p-6 sm:p-8"
        style={{
          backgroundColor: "var(--color-bg-surface)",
          borderColor: "var(--color-border-card)",
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: "var(--color-header-bg)",
                color: "var(--color-demo-bg)",
              }}
              aria-hidden="true"
            >
              <MapPin className="h-6 w-6" />
            </span>
            <div>
              <h2
                id="pilot-area-heading"
                className="m-0 text-2xl font-extrabold"
              >
                Pilot area: धरमपेठ · Dharampeth, Nagpur
              </h2>
              <p
                className="mt-1 mb-0 text-base"
                style={{ color: "var(--color-text-secondary)" }}
              >
                Focused on one busy commercial corridor around Dharampeth main
                road (near Zero Mile). All 10 lanes shown right now are clearly
                labelled demo data for this prototype.
              </p>
            </div>
          </div>
          <DemoDataBadge />
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            to="/explore"
            className="tap-target inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-base font-bold no-underline"
            style={{
              backgroundColor: "var(--color-accent)",
              color: "var(--color-accent-text)",
            }}
          >
            <Search className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Explore Dharampeth lanes</span>
          </Link>

          <Link
            to="/suggest"
            className="tap-target inline-flex items-center justify-center gap-2 rounded-xl border px-5 py-3 text-base font-bold no-underline"
            style={{
              backgroundColor: "var(--color-bg-page)",
              borderColor: "var(--color-border-card)",
              color: "var(--color-text-primary)",
            }}
          >
            <Flag className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Suggest a side lane</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
