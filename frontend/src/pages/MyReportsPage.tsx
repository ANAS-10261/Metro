import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  PlusCircle,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { fetchMyReports } from "../lib/api";
import { getAnonymousDeviceId } from "../lib/deviceId";
import { formatAbsoluteTime, formatRelativeTime } from "../lib/format";
import type {
  MyReportItem,
  MySuggestionItem,
  ReviewStatus,
  ScoutBadge,
} from "../types/spot";
import { DemoDataBadge } from "../components/DemoDataBanner";

function ReviewStatusBadge({
  status,
  label,
}: {
  status: ReviewStatus;
  label: MyReportItem["review_status_label"];
}) {
  if (status === "approved") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-bold"
        style={{
          backgroundColor: "var(--color-status-open-bg)",
          color: "var(--color-status-open-text)",
        }}
      >
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  if (status === "rejected") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-bold"
        style={{
          backgroundColor: "var(--color-status-full-bg)",
          color: "var(--color-status-full-text)",
        }}
      >
        <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-bold"
      style={{
        backgroundColor: "var(--color-status-recent-bg)",
        color: "var(--color-status-recent-text)",
      }}
    >
      <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function MyReportsPage() {
  const [reports, setReports] = useState<MyReportItem[]>([]);
  const [suggestions, setSuggestions] = useState<MySuggestionItem[]>([]);
  const [scoutBadge, setScoutBadge] = useState<ScoutBadge | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");

  useEffect(() => {
    const controller = new AbortController();
    const deviceId = getAnonymousDeviceId();
    setLoading(true);
    setError("");

    fetchMyReports(deviceId, controller.signal)
      .then((res) => {
        setReports(res.reports);
        setSuggestions(res.suggestions ?? []);
        setScoutBadge(res.scout_badge ?? null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Could not load your reports."
        );
        setLoading(false);
      });

    return () => controller.abort();
  }, []);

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

      <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="m-0 flex items-center gap-2 text-2xl font-extrabold sm:text-3xl">
            <FileText
              className="h-6 w-6 shrink-0"
              style={{ color: "var(--color-accent)" }}
              aria-hidden="true"
            />
            <span>माझे अहवाल · My reports</span>
          </h1>
          <p
            className="mt-1 mb-0 text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Track whether updates sent from this browser are In review,
            Reviewed, or Not accepted.
          </p>
        </div>
        <DemoDataBadge />
      </header>

      {/* Private Lane Scout badge (anonymous per device — no names, no public leaderboard) */}
      {!loading && scoutBadge && (
        <section
          aria-label="Lane Scout badge"
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 p-4"
          style={{
            backgroundColor: "var(--color-status-open-bg)",
            borderColor: "var(--color-header-bg)",
            color: "var(--color-status-open-text)",
          }}
        >
          <div className="flex items-center gap-3">
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: "var(--color-header-bg)",
                color: "var(--color-demo-bg)",
              }}
              aria-hidden="true"
            >
              <Award className="h-6 w-6" />
            </span>
            <div>
              <p className="m-0 text-lg font-extrabold">{scoutBadge.title}</p>
              <p className="m-0 text-sm font-semibold">
                {scoutBadge.approved_suggestions} approved lane{" "}
                {scoutBadge.approved_suggestions === 1
                  ? "suggestion"
                  : "suggestions"}{" "}
                from this device · Private only (no names or public leaderboard)
              </p>
            </div>
          </div>
          <DemoDataBadge />
        </section>
      )}

      {/* No personal data notice */}
      <aside
        aria-label="Anonymous tracking notice"
        className="mb-5 flex items-start gap-2 rounded-2xl border px-4 py-3 text-base"
        style={{
          backgroundColor: "var(--color-bg-surface)",
          borderColor: "var(--color-border-subtle)",
          color: "var(--color-text-primary)",
        }}
      >
        <ShieldCheck
          className="mt-0.5 h-5 w-5 shrink-0"
          style={{ color: "var(--color-header-bg)" }}
          aria-hidden="true"
        />
        <p className="m-0">
          <strong>No personal data collected.</strong> These reports are linked
          only to an anonymous browser ID stored on this device.
        </p>
      </aside>

      {loading && (
        <section
          aria-label="Loading your reports"
          className="rounded-2xl border p-6 text-center"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-card)",
          }}
        >
          <Loader2
            className="mx-auto h-8 w-8 animate-spin"
            style={{ color: "var(--color-accent)" }}
            aria-hidden="true"
          />
          <p className="mt-3 mb-0 font-semibold">Checking your reports...</p>
        </section>
      )}

      {!loading && error && (
        <section
          role="alert"
          className="flex items-start gap-2 rounded-2xl border p-4"
          style={{
            backgroundColor: "var(--color-status-full-bg)",
            borderColor: "var(--color-status-full-marker)",
            color: "var(--color-status-full-text)",
          }}
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p className="m-0 font-semibold">{error}</p>
        </section>
      )}

      {!loading && !error && reports.length === 0 && (
        <section
          aria-label="No reports submitted from this browser"
          className="rounded-3xl border p-6 text-center sm:p-8"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-card)",
          }}
        >
          <h2 className="mt-0 mb-1 text-xl font-extrabold">
            You haven&apos;t sent any reports from this device yet
          </h2>
          <p
            className="mx-auto mt-0 mb-5 max-w-md text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Open any Dharampeth side lane and tap &ldquo;Report an update&rdquo;
            to help keep lane rules and status fresh for other drivers.
          </p>
          <Link
            to="/explore"
            className="tap-target inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-base font-extrabold no-underline"
            style={{
              backgroundColor: "var(--color-accent)",
              color: "var(--color-accent-text)",
            }}
          >
            <Search className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>पार्किंग शोधा · Find parking</span>
          </Link>
        </section>
      )}

      {!loading && !error && reports.length > 0 && (
        <ul className="m-0 list-none space-y-3 p-0">
          {reports.map((report) => (
            <li
              key={report.id}
              className="rounded-2xl border p-4"
              style={{
                backgroundColor: "var(--color-bg-surface)",
                borderColor: "var(--color-border-card)",
              }}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1 space-y-1">
                  <Link
                    to={`/spot/${report.spot_id}`}
                    className="text-lg font-bold underline"
                    style={{ color: "var(--color-text-primary)" }}
                  >
                    {report.spot_name}
                  </Link>
                  <p className="m-0 text-base">
                    Reported: <strong>{report.type_label}</strong>
                  </p>
                  <p
                    className="m-0 text-sm"
                    style={{ color: "var(--color-text-secondary)" }}
                  >
                    Sent {formatRelativeTime(report.created_at)} (
                    {formatAbsoluteTime(report.created_at)})
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <ReviewStatusBadge
                    status={report.review_status}
                    label={report.review_status_label}
                  />
                  <DemoDataBadge />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {!loading && !error && suggestions.length > 0 && (
        <section aria-labelledby="my-suggestions-heading" className="mt-6">
          <h2
            id="my-suggestions-heading"
            className="mt-0 mb-3 flex items-center gap-2 text-xl font-bold"
          >
            <PlusCircle
              className="h-5 w-5 shrink-0"
              style={{ color: "var(--color-accent)" }}
              aria-hidden="true"
            />
            <span>My lane suggestions ({suggestions.length})</span>
          </h2>
          <ul className="m-0 list-none space-y-2 p-0">
            {suggestions.map((sug) => (
              <li
                key={sug.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-4"
                style={{
                  backgroundColor: "var(--color-bg-surface)",
                  borderColor: "var(--color-border-subtle)",
                }}
              >
                <div>
                  <p className="m-0 font-bold">{sug.landmark}</p>
                  <p
                    className="m-0 text-sm"
                    style={{ color: "var(--color-text-secondary)" }}
                  >
                    {sug.vehicle_type} · Sent{" "}
                    {formatRelativeTime(sug.created_at)}
                  </p>
                </div>
                <ReviewStatusBadge
                  status={sug.review_status}
                  label={sug.review_status_label}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
