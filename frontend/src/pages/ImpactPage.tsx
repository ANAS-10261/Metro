import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  BarChart3,
  Car,
  Clock,
  Flag,
  Info,
  MapPin,
  Navigation,
  ThumbsUp,
} from "lucide-react";
import { fetchReliefToday } from "../lib/api";
import type { ReliefTodayResponse } from "../types/spot";
import { DemoDataBadge } from "../components/DemoDataBanner";

interface ImpactBarCard {
  id: string;
  title: string;
  marathiTitle: string;
  icon: typeof Car;
  beforeLabel: string;
  beforePct: number;
  afterLabel: string;
  afterPct: number;
  method: string;
}

const THREE_IMPACT_CARDS: ImpactBarCard[] = [
  {
    id: "main-road",
    title: "Vehicles parked on the main road",
    marathiTitle: "मुख्य रस्त्यावरील वाहने",
    icon: Car,
    beforeLabel: "Before: 42 vehicles (Simulated)",
    beforePct: 84,
    afterLabel: "After: 26 vehicles (Simulated)",
    afterPct: 52,
    method:
      "Peak-hour roadside count along Dharampeth WHC Road before vs. during a 4-week pilot.",
  },
  {
    id: "side-lane",
    title: "Side-lane utilisation",
    marathiTitle: "गल्लीतील पार्किंग वापर",
    icon: MapPin,
    beforeLabel: "Before: 30% used (Simulated)",
    beforePct: 30,
    afterLabel: "After: 68% used (Simulated)",
    afterPct: 68,
    method:
      "Share of mapped side-lane estimated capacity used during evening peak hours (5 PM–9 PM).",
  },
  {
    id: "search-time",
    title: "Average search time",
    marathiTitle: "पार्किंग शोधण्याचा वेळ",
    icon: Clock,
    beforeLabel: "Before: 9 min (Simulated)",
    beforePct: 90,
    afterLabel: "After: 4 min (Simulated)",
    afterPct: 40,
    method:
      "Timed pilot drives from entering Dharampeth main road to parking in a side lane.",
  },
];

export function ImpactPage() {
  const [relief, setRelief] = useState<ReliefTodayResponse | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchReliefToday(controller.signal)
      .then((res) => setRelief(res))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  return (
    <main className="mx-auto max-w-4xl px-4 py-4">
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

      <article className="space-y-6">
        <header>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="m-0 text-2xl font-extrabold sm:text-3xl">
              परिणाम मोजमाप · How we would measure impact
            </h1>
            <DemoDataBadge />
          </div>
          <p
            className="mt-2 mb-0 text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Every bar below is an illustrative example showing how a 4-week
            Dharampeth pilot would be evaluated—not measured field results.
          </p>
        </header>

        {/* Relief counter (shown ONLY on the Impact page) */}
        <section
          aria-labelledby="relief-counter-heading"
          className="rounded-2xl border-2 p-5"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-header-bg)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="relief-counter-heading"
              className="m-0 inline-flex items-center gap-2 text-lg font-extrabold"
            >
              <Navigation
                className="h-5 w-5 shrink-0"
                style={{ color: "var(--color-accent)" }}
                aria-hidden="true"
              />
              <span>Directions opened today (taps, not confirmed parkings)</span>
            </h2>
            <DemoDataBadge />
          </div>
          <p className="mt-3 mb-1 text-4xl font-extrabold">
            {relief ? relief.directions_opened_today : "—"}
          </p>
          <p
            className="m-0 text-sm"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Counts anonymous taps on &ldquo;Open walking directions&rdquo;
            {relief ? ` on ${relief.date_ist} (Nagpur IST)` : ""}. This measures
            interest only—not confirmed parkings.
          </p>
        </section>

        {/* Prominent honesty notice */}
        <aside
          aria-label="Simulated results notice"
          className="flex items-start gap-2 rounded-2xl border px-4 py-3"
          style={{
            backgroundColor: "var(--color-demo-banner-bg)",
            borderColor: "var(--color-demo-banner-border)",
            color: "var(--color-demo-text)",
          }}
        >
          <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p className="m-0 text-base font-bold">
            Simulated illustration, not measured results. These three cards show
            hypothetical before/after targets for a Dharampeth pilot.
          </p>
        </aside>

        {/* 3 Visual Before/After Bar Cards */}
        <section
          aria-label="Simulated before and after impact illustrations"
          className="grid grid-cols-1 gap-4 lg:grid-cols-3"
        >
          {THREE_IMPACT_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <article
                key={card.id}
                className="flex flex-col justify-between rounded-2xl border p-5"
                style={{
                  backgroundColor: "var(--color-bg-surface)",
                  borderColor: "var(--color-border-card)",
                }}
              >
                <div>
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold"
                    style={{
                      backgroundColor: "var(--color-demo-bg)",
                      color: "var(--color-demo-text)",
                    }}
                  >
                    <BarChart3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Simulated illustration, not measured</span>
                  </span>

                  <h2 className="mt-3 mb-0 flex items-start gap-2 text-lg font-extrabold leading-snug">
                    <Icon
                      className="mt-0.5 h-5 w-5 shrink-0"
                      style={{ color: "var(--color-accent)" }}
                      aria-hidden="true"
                    />
                    <span>{card.title}</span>
                  </h2>
                  <p
                    className="mt-0.5 mb-4 text-sm font-medium"
                    style={{ color: "var(--color-text-secondary)" }}
                  >
                    {card.marathiTitle}
                  </p>

                  {/* Before / After visual bars */}
                  <div className="space-y-3">
                    <div>
                      <div className="mb-1 flex justify-between text-sm font-semibold">
                        <span>{card.beforeLabel}</span>
                      </div>
                      <div
                        className="h-4 w-full overflow-hidden rounded-full"
                        style={{
                          backgroundColor: "var(--color-bg-surface-muted)",
                        }}
                        role="img"
                        aria-label={card.beforeLabel}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${card.beforePct}%`,
                            backgroundColor: "var(--color-accent)",
                          }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 flex justify-between text-sm font-bold">
                        <span>{card.afterLabel}</span>
                      </div>
                      <div
                        className="h-4 w-full overflow-hidden rounded-full"
                        style={{
                          backgroundColor: "var(--color-bg-surface-muted)",
                        }}
                        role="img"
                        aria-label={card.afterLabel}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${card.afterPct}%`,
                            backgroundColor: "var(--color-header-bg)",
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <p
                  className="mt-4 mb-0 border-t pt-3 text-sm"
                  style={{
                    borderColor: "var(--color-border-subtle)",
                    color: "var(--color-text-secondary)",
                  }}
                >
                  {card.method}
                </p>
              </article>
            );
          })}
        </section>

        {/* Supporting operational metrics */}
        <section
          aria-labelledby="extra-metrics-heading"
          className="rounded-2xl border p-5"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-subtle)",
          }}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="extra-metrics-heading" className="m-0 text-xl font-bold">
              Additional pilot quality metrics
            </h2>
            <DemoDataBadge />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div
              className="rounded-xl border p-4"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
              }}
            >
              <h3 className="m-0 inline-flex items-center gap-2 text-base font-bold">
                <ThumbsUp
                  className="h-4 w-4 shrink-0"
                  style={{ color: "var(--color-header-bg)" }}
                  aria-hidden="true"
                />
                <span>Successful recommendations</span>
              </h3>
              <p
                className="mt-1 mb-0 text-sm"
                style={{ color: "var(--color-text-secondary)" }}
              >
                Share of walking-directions taps not followed by a &ldquo;lane
                is full&rdquo; or &ldquo;access blocked&rdquo; report within 15
                minutes.
              </p>
            </div>

            <div
              className="rounded-xl border p-4"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
              }}
            >
              <h3 className="m-0 inline-flex items-center gap-2 text-base font-bold">
                <Flag
                  className="h-4 w-4 shrink-0"
                  style={{ color: "var(--color-header-bg)" }}
                  aria-hidden="true"
                />
                <span>Community reports</span>
              </h3>
              <p
                className="mt-1 mb-0 text-sm"
                style={{ color: "var(--color-text-secondary)" }}
              >
                Weekly anonymous update reports submitted and median time for a
                person to review them in the admin queue.
              </p>
            </div>
          </div>
        </section>
      </article>
    </main>
  );
}
