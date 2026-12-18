import { Link } from "react-router-dom";
import {
  ArrowLeft,
  BarChart3,
  Car,
  Clock,
  Flag,
  Info,
  MapPin,
  ThumbsUp,
} from "lucide-react";
import { DemoDataBadge } from "../components/DemoDataBanner";

interface ImpactMetric {
  title: string;
  howMeasured: string;
  icon: typeof Car;
}

const METRICS: ImpactMetric[] = [
  {
    title: "Vehicles parked on the main road",
    howMeasured:
      "Manual peak-hour roadside counts along the Dharampeth main road stretch before and during the pilot.",
    icon: Car,
  },
  {
    title: "Side-lane utilisation",
    howMeasured:
      "Share of mapped side-lane estimated spaces occupied during evening peak shopping hours (5 PM–9 PM).",
    icon: MapPin,
  },
  {
    title: "Average search time",
    howMeasured:
      "Timed pilot drives and short anonymous exit checks measuring minutes spent circling before parking.",
    icon: Clock,
  },
  {
    title: "Successful recommendations",
    howMeasured:
      "Share of walking-directions taps that are not followed by a 'lane is full' or 'access blocked' report within 15 minutes.",
    icon: ThumbsUp,
  },
  {
    title: "Community reports",
    howMeasured:
      "Weekly anonymous update reports submitted by drivers and median time for a reviewer to approve or reject them.",
    icon: Flag,
  },
];

interface SimulatedComparisonRow {
  metric: string;
  before: string;
  after: string;
}

const SIMULATED_BEFORE_AFTER: SimulatedComparisonRow[] = [
  {
    metric: "Vehicles parked along main road (peak hour)",
    before: "42 vehicles (Simulated)",
    after: "26 vehicles (Simulated)",
  },
  {
    metric: "Side-lane utilisation (mapped bays)",
    before: "30% (Simulated)",
    after: "68% (Simulated)",
  },
  {
    metric: "Average search time near Dharampeth",
    before: "9 min (Simulated)",
    after: "4 min (Simulated)",
  },
  {
    metric: "Successful recommendations",
    before: "Baseline N/A",
    after: "78% without full/blocked report (Simulated)",
  },
  {
    metric: "Community reports reviewed per week",
    before: "0 (Simulated)",
    after: "25 reports / week (Simulated)",
  },
];

export function ImpactPage() {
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

      <article className="space-y-6">
        <header>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="m-0 text-2xl font-bold sm:text-3xl">
              How we would measure impact
            </h1>
            <DemoDataBadge />
          </div>
          <p
            className="mt-2 mb-0 text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            In a real 4-week Dharampeth pilot, we would track five practical
            field metrics to test whether side-lane discovery actually reduces
            main-road crowding.
          </p>
        </header>

        {/* Metrics list */}
        <section aria-labelledby="metrics-heading">
          <h2 id="metrics-heading" className="mt-0 mb-3 text-xl font-bold">
            Pilot metrics
          </h2>
          <ul className="m-0 list-none space-y-3 p-0">
            {METRICS.map((item) => {
              const IconComponent = item.icon;
              return (
                <li
                  key={item.title}
                  className="rounded-2xl border p-4"
                  style={{
                    backgroundColor: "var(--color-bg-surface)",
                    borderColor: "var(--color-border-card)",
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="m-0 inline-flex items-center gap-2 text-lg font-bold">
                      <IconComponent
                        className="h-5 w-5 shrink-0"
                        style={{ color: "var(--color-accent)" }}
                        aria-hidden="true"
                      />
                      <span>{item.title}</span>
                    </h3>
                    <DemoDataBadge />
                  </div>
                  <p
                    className="mt-2 mb-0 text-base"
                    style={{ color: "var(--color-text-secondary)" }}
                  >
                    {item.howMeasured}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Simulated before/after illustration */}
        <section
          aria-labelledby="simulated-heading"
          className="rounded-2xl border p-4 sm:p-6"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-card)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="simulated-heading"
              className="m-0 inline-flex items-center gap-2 text-xl font-bold"
            >
              <BarChart3
                className="h-5 w-5 shrink-0"
                style={{ color: "var(--color-accent)" }}
                aria-hidden="true"
              />
              <span>Before / After Example</span>
            </h2>
            <span
              className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-bold"
              style={{
                backgroundColor: "var(--color-demo-bg)",
                color: "var(--color-demo-text)",
              }}
            >
              <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Simulated</span>
            </span>
          </div>

          <aside
            aria-label="Simulated results notice"
            className="mt-3 flex items-start gap-2 rounded-xl border px-4 py-3"
            style={{
              backgroundColor: "var(--color-demo-banner-bg)",
              borderColor: "var(--color-demo-banner-border)",
              color: "var(--color-demo-text)",
            }}
          >
            <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <p className="m-0 text-base font-bold">
              Simulated illustration, not measured results. These example
              numbers show the target direction of a Dharampeth pilot, not real
              field outcomes.
            </p>
          </aside>

          <div className="mt-4 space-y-3">
            {SIMULATED_BEFORE_AFTER.map((row) => (
              <div
                key={row.metric}
                className="rounded-xl border p-4"
                style={{
                  backgroundColor: "var(--color-bg-page)",
                  borderColor: "var(--color-border-subtle)",
                }}
              >
                <p className="m-0 text-base font-bold">{row.metric}</p>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div
                    className="rounded-lg border px-3 py-2"
                    style={{
                      backgroundColor: "var(--color-bg-surface)",
                      borderColor: "var(--color-border-subtle)",
                    }}
                  >
                    <span
                      className="block text-xs font-bold uppercase"
                      style={{ color: "var(--color-text-secondary)" }}
                    >
                      Before pilot
                    </span>
                    <span className="text-base font-semibold">
                      {row.before}
                    </span>
                  </div>

                  <div
                    className="rounded-lg border px-3 py-2"
                    style={{
                      backgroundColor: "var(--color-status-open-bg)",
                      borderColor: "var(--color-border-subtle)",
                      color: "var(--color-status-open-text)",
                    }}
                  >
                    <span className="block text-xs font-bold uppercase">
                      Target after pilot
                    </span>
                    <span className="text-base font-bold">{row.after}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </article>
    </main>
  );
}
