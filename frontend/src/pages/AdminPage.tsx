import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Flag,
  Loader2,
  MapPin,
  RotateCcw,
  Shield,
  X,
  XCircle,
} from "lucide-react";
import {
  fetchAdminReports,
  fetchAdminStats,
  reviewAdminReport,
} from "../lib/api";
import { formatAbsoluteTime, formatRelativeTime } from "../lib/format";
import type { AdminReport, AdminStatsResponse } from "../types/spot";
import { DemoDataBadge } from "../components/DemoDataBanner";
import { StatusBadge } from "../components/StatusBadge";
import { useFeedback } from "../context/FeedbackContext";

type LoadState = "loading" | "ready" | "error";

export function AdminPage() {
  const { showToast } = useFeedback();
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [stats, setStats] = useState<AdminStatsResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [busyReportId, setBusyReportId] = useState<number | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string>("");
  const [actionError, setActionError] = useState<string>("");

  const loadAdminData = useCallback(async (signal?: AbortSignal) => {
    setLoadState("loading");
    setErrorMessage("");
    try {
      const [reportsRes, statsRes] = await Promise.all([
        fetchAdminReports(signal),
        fetchAdminStats(signal),
      ]);
      setReports(reportsRes.reports);
      setStats(statsRes);
      setLoadState("ready");
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Could not load Demo admin workspace."
      );
      setLoadState("error");
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadAdminData(controller.signal);
    return () => controller.abort();
  }, [loadAdminData]);

  async function handleReview(reportId: number, action: "approve" | "reject") {
    setBusyReportId(reportId);
    setActionFeedback("");
    setActionError("");

    try {
      const result = await reviewAdminReport(reportId, action);
      setActionFeedback(result.message);
      showToast({
        variant: "success",
        title: action === "approve" ? "Report approved" : "Report rejected",
        message: result.message,
      });
      const [reportsRes, statsRes] = await Promise.all([
        fetchAdminReports(),
        fetchAdminStats(),
      ]);
      setReports(reportsRes.reports);
      setStats(statsRes);
    } catch (err: unknown) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Could not review this report. Please try again."
      );
    } finally {
      setBusyReportId(null);
    }
  }

  const pendingReports = reports.filter((r) => r.review_status === "pending");
  const reviewedReports = reports.filter((r) => r.review_status !== "pending");

  return (
    <main className="mx-auto max-w-5xl px-4 py-4">
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center justify-between gap-2">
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

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-bold"
            style={{
              backgroundColor: "var(--color-header-bg)",
              color: "var(--color-header-text)",
            }}
          >
            <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Demo admin</span>
          </span>
          <span
            className="rounded-full px-3 py-1 text-sm font-semibold"
            style={{
              backgroundColor: "var(--color-bg-surface-muted)",
              color: "var(--color-text-primary)",
            }}
          >
            Dharampeth only
          </span>
        </div>
      </nav>

      {/* Header */}
      <header className="mb-6">
        <h1 className="m-0 text-2xl font-bold sm:text-3xl">
          Demo admin — Report review queue
        </h1>
        <p
          className="mt-1 mb-0 text-base"
          style={{ color: "var(--color-text-secondary)" }}
        >
          No login required for this hackathon prototype. Review anonymous
          driver reports before updating Dharampeth demo listings.
        </p>
      </header>

      {loadState === "loading" && (
        <section
          aria-label="Loading Demo admin"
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
          <h2 className="mt-3 mb-1 text-xl font-bold">
            Loading Demo admin queue
          </h2>
          <p
            className="m-0 text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Fetching pilot stats and pending reports...
          </p>
        </section>
      )}

      {loadState === "error" && (
        <section
          role="alert"
          className="rounded-2xl border p-6 text-center"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-card)",
          }}
        >
          <AlertCircle
            className="mx-auto h-10 w-10"
            style={{ color: "var(--color-status-full-marker)" }}
            aria-hidden="true"
          />
          <h2 className="mt-3 mb-1 text-xl font-bold">
            Couldn&apos;t load Demo admin
          </h2>
          <p
            className="mt-0 mb-4 text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            {errorMessage}
          </p>
          <button
            type="button"
            onClick={() => void loadAdminData()}
            className="tap-target inline-flex items-center justify-center gap-2 rounded-xl px-6 text-base font-bold"
            style={{
              backgroundColor: "var(--color-accent)",
              color: "var(--color-accent-text)",
            }}
          >
            <RotateCcw className="h-5 w-5" aria-hidden="true" />
            <span>Try again</span>
          </button>
        </section>
      )}

      {loadState === "ready" && stats && (
        <div className="space-y-6">
          {/* 4 Stat cards */}
          <section aria-label="Pilot overview statistics">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <article
                className="rounded-2xl border p-4"
                style={{
                  backgroundColor: "var(--color-bg-surface)",
                  borderColor: "var(--color-border-card)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1 text-sm font-bold"
                    style={{ color: "var(--color-text-secondary)" }}
                  >
                    <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Demo spots</span>
                  </span>
                  <DemoDataBadge />
                </div>
                <p className="mt-3 mb-1 text-3xl font-bold">
                  {stats.total_spots}
                </p>
                <p
                  className="m-0 text-sm"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Seeded Dharampeth lanes
                </p>
              </article>

              <article
                className="rounded-2xl border p-4"
                style={{
                  backgroundColor: "var(--color-bg-surface)",
                  borderColor: "var(--color-border-card)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1 text-sm font-bold"
                    style={{ color: "var(--color-text-secondary)" }}
                  >
                    <Car className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Est. capacity</span>
                  </span>
                  <DemoDataBadge />
                </div>
                <p className="mt-3 mb-1 text-3xl font-bold">
                  ~{stats.total_estimated_capacity}
                </p>
                <p
                  className="m-0 text-sm"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Total spaces (estimate)
                </p>
              </article>

              <article
                className="rounded-2xl border p-4"
                style={{
                  backgroundColor: "var(--color-bg-surface)",
                  borderColor: "var(--color-border-card)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1 text-sm font-bold"
                    style={{ color: "var(--color-text-secondary)" }}
                  >
                    <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Pending reports</span>
                  </span>
                  <DemoDataBadge />
                </div>
                <p className="mt-3 mb-1 text-3xl font-bold">
                  {stats.pending_reports}
                </p>
                <p
                  className="m-0 text-sm"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Needs a decision
                </p>
              </article>

              <article
                className="rounded-2xl border p-4"
                style={{
                  backgroundColor: "var(--color-bg-surface)",
                  borderColor: "var(--color-border-card)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1 text-sm font-bold"
                    style={{ color: "var(--color-text-secondary)" }}
                  >
                    <AlertTriangle
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Older than 3 days</span>
                  </span>
                  <DemoDataBadge />
                </div>
                <p className="mt-3 mb-1 text-3xl font-bold">
                  {stats.stale_spots_over_3_days}
                </p>
                <p
                  className="m-0 text-sm"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Spots needing fresh check
                </p>
              </article>
            </div>
          </section>

          {/* Action feedback banners */}
          {actionFeedback && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-2 rounded-2xl border p-4"
              style={{
                backgroundColor: "var(--color-status-open-bg)",
                borderColor: "var(--color-status-open-marker)",
                color: "var(--color-status-open-text)",
              }}
            >
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0"
                aria-hidden="true"
              />
              <p className="m-0 font-semibold">{actionFeedback}</p>
            </div>
          )}

          {actionError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border p-4"
              style={{
                backgroundColor: "var(--color-status-full-bg)",
                borderColor: "var(--color-status-full-marker)",
                color: "var(--color-status-full-text)",
              }}
            >
              <AlertCircle
                className="mt-0.5 h-5 w-5 shrink-0"
                aria-hidden="true"
              />
              <p className="m-0 font-semibold">{actionError}</p>
            </div>
          )}

          {/* Pending reports list */}
          <section
            aria-labelledby="pending-reports-heading"
            className="rounded-2xl border p-4 sm:p-6"
            style={{
              backgroundColor: "var(--color-bg-surface)",
              borderColor: "var(--color-border-card)",
            }}
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2
                  id="pending-reports-heading"
                  className="m-0 text-xl font-bold"
                >
                  Pending reports
                </h2>
                <p
                  className="mt-1 mb-0 text-sm"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Approving &ldquo;full&rdquo; or &ldquo;open&rdquo; updates the
                  spot&apos;s status and last-checked time. Approving other
                  types flags the spot for a manual details check.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="text-sm font-bold"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  {pendingReports.length}{" "}
                  {pendingReports.length === 1
                    ? "report to review"
                    : "reports to review"}
                </span>
                <DemoDataBadge />
              </div>
            </div>

            {pendingReports.length === 0 ? (
              <div
                className="rounded-xl border p-6 text-center"
                style={{
                  backgroundColor: "var(--color-bg-surface-muted)",
                  borderColor: "var(--color-border-subtle)",
                }}
              >
                <CheckCircle2
                  className="mx-auto h-8 w-8"
                  style={{ color: "var(--color-status-open-text)" }}
                  aria-hidden="true"
                />
                <p className="mt-2 mb-0 text-base font-bold">
                  All pending reports have been reviewed.
                </p>
              </div>
            ) : (
              <ul className="m-0 list-none space-y-3 p-0">
                {pendingReports.map((report) => {
                  const isBusy = busyReportId === report.id;
                  return (
                    <li
                      key={report.id}
                      className="rounded-xl border p-4"
                      style={{
                        backgroundColor: "var(--color-bg-page)",
                        borderColor: "var(--color-border-subtle)",
                      }}
                    >
                      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="text-sm font-bold"
                              style={{ color: "var(--color-text-secondary)" }}
                            >
                              #PE-{String(report.id).padStart(3, "0")}
                            </span>
                            <DemoDataBadge />
                            <span
                              className="inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-sm font-semibold"
                              style={{
                                backgroundColor:
                                  "var(--color-status-recent-bg)",
                                color: "var(--color-status-recent-text)",
                              }}
                            >
                              <Clock
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Pending</span>
                            </span>
                            <StatusBadge
                              status={report.spot_status}
                              label={report.spot_status_label}
                            />
                          </div>

                          <p className="m-0 text-lg font-bold">
                            <Link
                              to={`/spot/${report.spot_id}`}
                              className="underline"
                              style={{ color: "var(--color-text-primary)" }}
                            >
                              {report.spot_name}
                            </Link>
                          </p>

                          <p className="m-0 text-base">
                            Reported change:{" "}
                            <strong>{report.type_label}</strong>
                          </p>

                          <p
                            className="m-0 text-sm"
                            style={{ color: "var(--color-text-secondary)" }}
                          >
                            Received {formatRelativeTime(report.created_at)} (
                            {formatAbsoluteTime(report.created_at)})
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleReview(report.id, "approve")
                            }
                            className="tap-target inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-5 text-base font-bold disabled:opacity-60 md:flex-none"
                            style={{
                              backgroundColor: "var(--color-accent)",
                              color: "var(--color-accent-text)",
                            }}
                          >
                            {isBusy ? (
                              <Loader2
                                className="h-5 w-5 animate-spin shrink-0"
                                aria-hidden="true"
                              />
                            ) : (
                              <Check
                                className="h-5 w-5 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            <span>Approve</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleReview(report.id, "reject")
                            }
                            className="tap-target inline-flex flex-1 items-center justify-center gap-2 rounded-xl border px-5 text-base font-bold disabled:opacity-60 md:flex-none"
                            style={{
                              backgroundColor: "var(--color-bg-surface)",
                              borderColor: "var(--color-border-card)",
                              color: "var(--color-text-primary)",
                            }}
                          >
                            <X
                              className="h-5 w-5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Reject</span>
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Recently reviewed reports */}
          {reviewedReports.length > 0 && (
            <section
              aria-labelledby="reviewed-reports-heading"
              className="rounded-2xl border p-4 sm:p-6"
              style={{
                backgroundColor: "var(--color-bg-surface)",
                borderColor: "var(--color-border-subtle)",
              }}
            >
              <h2
                id="reviewed-reports-heading"
                className="mt-0 mb-3 text-lg font-bold"
              >
                Recently reviewed ({reviewedReports.length})
              </h2>
              <ul className="m-0 list-none space-y-2 p-0">
                {reviewedReports.map((report) => (
                  <li
                    key={report.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-base"
                    style={{
                      backgroundColor: "var(--color-bg-page)",
                      borderColor: "var(--color-border-subtle)",
                    }}
                  >
                    <div className="min-w-0 flex-1 break-words">
                      <strong>{report.spot_name}</strong> — {report.type_label}
                      {report.spot_needs_manual_check && (
                        <span
                          className="ml-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold"
                          style={{
                            backgroundColor: "var(--color-status-recent-bg)",
                            color: "var(--color-status-recent-text)",
                          }}
                        >
                          <Flag className="h-3 w-3" aria-hidden="true" />
                          <span>Manual details check flagged</span>
                        </span>
                      )}
                    </div>

                    {report.review_status === "approved" ? (
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold"
                        style={{
                          backgroundColor: "var(--color-status-open-bg)",
                          color: "var(--color-status-open-text)",
                        }}
                      >
                        <CheckCircle2
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Approved</span>
                      </span>
                    ) : (
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold"
                        style={{
                          backgroundColor: "var(--color-status-full-bg)",
                          color: "var(--color-status-full-text)",
                        }}
                      >
                        <XCircle
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Rejected</span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
