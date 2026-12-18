import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  Car,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  Flag,
  Loader2,
  MapPin,
  Megaphone,
  PlusCircle,
  RotateCcw,
  Shield,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import {
  AdminAuthError,
  createAdminNotice,
  deleteAdminNotice,
  fetchAdminAuditLog,
  fetchAdminNotices,
  fetchAdminReports,
  fetchAdminStats,
  fetchAdminSuggestions,
  reviewAdminReport,
  reviewAdminSuggestion,
} from "../lib/api";
import { formatAbsoluteTime, formatRelativeTime } from "../lib/format";
import type {
  AdminNotice,
  AdminReport,
  AdminStatsResponse,
  AdminSuggestion,
  AuditLogEntry,
} from "../types/spot";
import { AdminTokenGate } from "../components/AdminTokenGate";
import { DemoDataBadge } from "../components/DemoDataBanner";
import { StatusBadge } from "../components/StatusBadge";
import { useAdminToken } from "../context/AdminTokenContext";
import { useFeedback } from "../context/FeedbackContext";

type LoadState = "loading" | "ready" | "error";

function AdminQueueContent({ adminToken }: { adminToken: string }) {
  const { clearToken } = useAdminToken();
  const { showToast } = useFeedback();
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [stats, setStats] = useState<AdminStatsResponse | null>(null);
  const [auditEntries, setAuditEntries] = useState<AuditLogEntry[]>([]);
  const [notices, setNotices] = useState<AdminNotice[]>([]);
  const [suggestions, setSuggestions] = useState<AdminSuggestion[]>([]);
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeBody, setNoticeBody] = useState("");
  const [noticeSpotIds, setNoticeSpotIds] = useState("");
  const [noticeHours, setNoticeHours] = useState("24");
  const [postingNotice, setPostingNotice] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [busyReportId, setBusyReportId] = useState<number | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string>("");
  const [actionError, setActionError] = useState<string>("");

  const loadAdminData = useCallback(
    async (signal?: AbortSignal) => {
      setLoadState("loading");
      setErrorMessage("");
      try {
        const [reportsRes, statsRes, auditRes, noticesRes, sugRes] =
          await Promise.all([
            fetchAdminReports(adminToken, signal),
            fetchAdminStats(adminToken, signal),
            fetchAdminAuditLog(adminToken, signal),
            fetchAdminNotices(adminToken, signal),
            fetchAdminSuggestions(adminToken, signal),
          ]);
        setReports(reportsRes.reports);
        setStats(statsRes);
        setAuditEntries(auditRes.entries);
        setNotices(noticesRes.notices);
        setSuggestions(sugRes.suggestions);
        setLoadState("ready");
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (err instanceof AdminAuthError) {
          clearToken();
          return;
        }
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Could not load Demo admin workspace."
        );
        setLoadState("error");
      }
    },
    [adminToken, clearToken]
  );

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
      const result = await reviewAdminReport(adminToken, reportId, action);
      setActionFeedback(result.message);
      showToast({
        variant: "success",
        title: action === "approve" ? "Report approved" : "Report rejected",
        message: result.message,
      });
      const [reportsRes, statsRes, auditRes] = await Promise.all([
        fetchAdminReports(adminToken),
        fetchAdminStats(adminToken),
        fetchAdminAuditLog(adminToken),
      ]);
      setReports(reportsRes.reports);
      setStats(statsRes);
      setAuditEntries(auditRes.entries);
    } catch (err: unknown) {
      if (err instanceof AdminAuthError) {
        clearToken();
        return;
      }
      setActionError(
        err instanceof Error
          ? err.message
          : "Could not review this report. Please try again."
      );
    } finally {
      setBusyReportId(null);
    }
  }

  async function handlePostNotice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!noticeTitle.trim() || !noticeBody.trim()) return;
    setPostingNotice(true);
    setActionError("");
    try {
      const now = new Date();
      const hours = Math.max(1, Number(noticeHours) || 24);
      const ends = new Date(now.getTime() + hours * 3600_000);
      const parsedIds = noticeSpotIds
        .split(",")
        .map((v) => Number(v.trim()))
        .filter((n) => Number.isInteger(n) && n > 0);
      const res = await createAdminNotice(adminToken, {
        title: noticeTitle.trim(),
        body: noticeBody.trim(),
        affected_spot_ids: parsedIds,
        starts_at: now.toISOString(),
        ends_at: ends.toISOString(),
      });
      setNoticeTitle("");
      setNoticeBody("");
      setNoticeSpotIds("");
      showToast({ variant: "success", title: "Notice posted", message: res.message });
      const [noticesRes, auditRes] = await Promise.all([
        fetchAdminNotices(adminToken),
        fetchAdminAuditLog(adminToken),
      ]);
      setNotices(noticesRes.notices);
      setAuditEntries(auditRes.entries);
    } catch (err: unknown) {
      if (err instanceof AdminAuthError) {
        clearToken();
        return;
      }
      setActionError(err instanceof Error ? err.message : "Could not post notice.");
    } finally {
      setPostingNotice(false);
    }
  }

  async function handleDeleteNotice(noticeId: number) {
    try {
      await deleteAdminNotice(adminToken, noticeId);
      const [noticesRes, auditRes] = await Promise.all([
        fetchAdminNotices(adminToken),
        fetchAdminAuditLog(adminToken),
      ]);
      setNotices(noticesRes.notices);
      setAuditEntries(auditRes.entries);
      showToast({ variant: "success", title: "Notice removed" });
    } catch (err: unknown) {
      if (err instanceof AdminAuthError) clearToken();
    }
  }

  async function handleReviewSuggestion(id: number, action: "approve" | "reject") {
    try {
      const res = await reviewAdminSuggestion(adminToken, id, action);
      showToast({ variant: "success", title: res.message });
      const [sugRes, auditRes] = await Promise.all([
        fetchAdminSuggestions(adminToken),
        fetchAdminAuditLog(adminToken),
      ]);
      setSuggestions(sugRes.suggestions);
      setAuditEntries(auditRes.entries);
    } catch (err: unknown) {
      if (err instanceof AdminAuthError) clearToken();
    }
  }

  const pendingReports = reports.filter((r) => r.review_status === "pending");
  const reviewedReports = reports.filter((r) => r.review_status !== "pending");

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      {/* Header */}
      <header className="mb-6 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="m-0 flex items-center gap-2 text-2xl font-extrabold sm:text-3xl">
            <Shield
              className="h-6 w-6 shrink-0"
              style={{ color: "var(--color-accent)" }}
              aria-hidden="true"
            />
            <span>Demo admin — Report review queue &amp; audit log</span>
          </h1>
          <p
            className="mt-1 mb-0 text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Protected by admin token. Every approval, rejection, and field check
            is recorded in the audit log below.
          </p>
        </div>
        <DemoDataBadge />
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
            Fetching pilot stats, pending reports, and audit log...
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
                    <span>Spots</span>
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
                  Dharampeth pilot lanes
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
                          {report.note && (
                            <p
                              className="m-0 text-sm italic"
                              style={{ color: "var(--color-text-secondary)" }}
                            >
                              Note: &ldquo;{report.note}&rdquo;
                            </p>
                          )}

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

          {/* Notice Board Manager */}
          <section
            aria-labelledby="notice-board-heading"
            className="rounded-2xl border p-4 sm:p-6"
            style={{
              backgroundColor: "var(--color-bg-surface)",
              borderColor: "var(--color-border-card)",
            }}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2
                id="notice-board-heading"
                className="m-0 inline-flex items-center gap-2 text-xl font-bold"
              >
                <Megaphone
                  className="h-5 w-5 shrink-0"
                  style={{ color: "var(--color-accent)" }}
                  aria-hidden="true"
                />
                <span>Notice board ({notices.length})</span>
              </h2>
              <DemoDataBadge />
            </div>

            <form
              onSubmit={(e) => void handlePostNotice(e)}
              className="mb-4 grid grid-cols-1 gap-3 rounded-xl border p-4 sm:grid-cols-2"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
              }}
            >
              <div>
                <label htmlFor="notice-title" className="mb-1 block text-sm font-bold">
                  Notice title *
                </label>
                <input
                  id="notice-title"
                  type="text"
                  required
                  value={noticeTitle}
                  onChange={(e) => setNoticeTitle(e.target.value)}
                  placeholder="e.g., Street work near WHC Road"
                  className="tap-target w-full rounded-xl border px-3 text-base"
                  style={{
                    backgroundColor: "var(--color-bg-surface)",
                    borderColor: "var(--color-border-subtle)",
                    color: "var(--color-text-primary)",
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="notice-spots" className="mb-1 block text-sm font-bold">
                    Spot IDs (blank = all)
                  </label>
                  <input
                    id="notice-spots"
                    type="text"
                    value={noticeSpotIds}
                    onChange={(e) => setNoticeSpotIds(e.target.value)}
                    placeholder="e.g. 1, 2"
                    className="tap-target w-full rounded-xl border px-3 text-base"
                    style={{
                      backgroundColor: "var(--color-bg-surface)",
                      borderColor: "var(--color-border-subtle)",
                      color: "var(--color-text-primary)",
                    }}
                  />
                </div>
                <div>
                  <label htmlFor="notice-hours" className="mb-1 block text-sm font-bold">
                    Show for (hours)
                  </label>
                  <input
                    id="notice-hours"
                    type="number"
                    min="1"
                    max="168"
                    value={noticeHours}
                    onChange={(e) => setNoticeHours(e.target.value)}
                    className="tap-target w-full rounded-xl border px-3 text-base"
                    style={{
                      backgroundColor: "var(--color-bg-surface)",
                      borderColor: "var(--color-border-subtle)",
                      color: "var(--color-text-primary)",
                    }}
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="notice-body" className="mb-1 block text-sm font-bold">
                  Message *
                </label>
                <input
                  id="notice-body"
                  type="text"
                  required
                  value={noticeBody}
                  onChange={(e) => setNoticeBody(e.target.value)}
                  placeholder="Short driver-facing notice shown during the active window"
                  className="tap-target w-full rounded-xl border px-3 text-base"
                  style={{
                    backgroundColor: "var(--color-bg-surface)",
                    borderColor: "var(--color-border-subtle)",
                    color: "var(--color-text-primary)",
                  }}
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={postingNotice}
                  className="tap-target inline-flex items-center gap-2 rounded-xl px-5 text-sm font-extrabold"
                  style={{
                    backgroundColor: "var(--color-accent)",
                    color: "var(--color-accent-text)",
                  }}
                >
                  <Megaphone className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Post notice</span>
                </button>
              </div>
            </form>

            {notices.length > 0 && (
              <ul className="m-0 list-none space-y-2 p-0">
                {notices.map((n) => (
                  <li
                    key={n.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm"
                    style={{
                      backgroundColor: "var(--color-bg-page)",
                      borderColor: "var(--color-border-subtle)",
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <strong>{n.title}</strong>{" "}
                      <span
                        className="rounded-full px-2 py-0.5 text-xs font-bold"
                        style={{
                          backgroundColor: n.is_active_now
                            ? "var(--color-status-open-bg)"
                            : "var(--color-status-unknown-bg)",
                          color: n.is_active_now
                            ? "var(--color-status-open-text)"
                            : "var(--color-status-unknown-text)",
                        }}
                      >
                        {n.is_active_now ? "Active now" : "Inactive"}
                      </span>
                      <p className="m-0">{n.body}</p>
                      <p
                        className="m-0 text-xs"
                        style={{ color: "var(--color-text-secondary)" }}
                      >
                        Lanes:{" "}
                        {n.affected_spot_ids.length > 0
                          ? n.affected_spot_ids.map((i) => `#${i}`).join(", ")
                          : "All Dharampeth lanes"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteNotice(n.id)}
                      aria-label={`Delete notice ${n.title}`}
                      className="tap-target inline-flex items-center gap-1 rounded-xl border px-3 text-xs font-bold"
                      style={{
                        backgroundColor: "var(--color-bg-surface)",
                        borderColor: "var(--color-border-subtle)",
                      }}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Lane Suggestions Review (awards anonymous Lane Scout badge) */}
          {suggestions.length > 0 && (
            <section
              aria-labelledby="suggestions-heading"
              className="rounded-2xl border p-4 sm:p-6"
              style={{
                backgroundColor: "var(--color-bg-surface)",
                borderColor: "var(--color-border-subtle)",
              }}
            >
              <h2
                id="suggestions-heading"
                className="mt-0 mb-3 inline-flex items-center gap-2 text-xl font-bold"
              >
                <PlusCircle
                  className="h-5 w-5 shrink-0"
                  style={{ color: "var(--color-accent)" }}
                  aria-hidden="true"
                />
                <span>Lane suggestions ({suggestions.length})</span>
              </h2>
              <ul className="m-0 list-none space-y-2 p-0">
                {suggestions.map((sug) => (
                  <li
                    key={sug.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm"
                    style={{
                      backgroundColor: "var(--color-bg-page)",
                      borderColor: "var(--color-border-subtle)",
                    }}
                  >
                    <div>
                      <strong>{sug.landmark}</strong> ({sug.vehicle_type}) ·{" "}
                      <span>{sug.review_status}</span>
                      {sug.rules && <p className="m-0">{sug.rules}</p>}
                    </div>
                    {sug.review_status === "pending" && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void handleReviewSuggestion(sug.id, "approve")
                          }
                          className="tap-target rounded-xl px-4 text-xs font-extrabold"
                          style={{
                            backgroundColor: "var(--color-accent)",
                            color: "var(--color-accent-text)",
                          }}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleReviewSuggestion(sug.id, "reject")
                          }
                          className="tap-target rounded-xl border px-4 text-xs font-bold"
                          style={{
                            backgroundColor: "var(--color-bg-surface)",
                            borderColor: "var(--color-border-card)",
                          }}
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Audit log */}
          <section
            aria-labelledby="audit-log-heading"
            className="rounded-2xl border p-4 sm:p-6"
            style={{
              backgroundColor: "var(--color-bg-surface)",
              borderColor: "var(--color-border-card)",
            }}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2
                id="audit-log-heading"
                className="m-0 inline-flex items-center gap-2 text-xl font-bold"
              >
                <FileText
                  className="h-5 w-5 shrink-0"
                  style={{ color: "var(--color-accent)" }}
                  aria-hidden="true"
                />
                <span>Audit log ({auditEntries.length})</span>
              </h2>
              <DemoDataBadge />
            </div>

            {auditEntries.length === 0 ? (
              <p
                className="m-0 text-base"
                style={{ color: "var(--color-text-secondary)" }}
              >
                No admin actions recorded yet. Approve/reject a report or save a
                field check to see audit entries here.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                  <thead>
                    <tr
                      className="border-b"
                      style={{ borderColor: "var(--color-border-subtle)" }}
                    >
                      <th scope="col" className="py-2 pr-4 font-bold">
                        Action
                      </th>
                      <th scope="col" className="py-2 pr-4 font-bold">
                        Target
                      </th>
                      <th scope="col" className="py-2 pr-4 font-bold">
                        Details
                      </th>
                      <th scope="col" className="py-2 font-bold">
                        Timestamp
                      </th>
                    </tr>
                  </thead>
                  <tbody
                    className="divide-y"
                    style={{ borderColor: "var(--color-border-subtle)" }}
                  >
                    {auditEntries.map((entry) => (
                      <tr key={entry.id}>
                        <td className="py-2.5 pr-4 font-bold">
                          {entry.action}
                        </td>
                        <td className="py-2.5 pr-4">{entry.target}</td>
                        <td
                          className="py-2.5 pr-4"
                          style={{ color: "var(--color-text-secondary)" }}
                        >
                          {entry.details || "—"}
                        </td>
                        <td className="py-2.5 whitespace-nowrap">
                          {formatAbsoluteTime(entry.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

export function AdminPage() {
  return (
    <AdminTokenGate>
      {(token) => <AdminQueueContent adminToken={token} />}
    </AdminTokenGate>
  );
}
