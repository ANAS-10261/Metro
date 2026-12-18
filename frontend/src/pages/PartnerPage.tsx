import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Flag,
  Handshake,
  Loader2,
  ThumbsUp,
} from "lucide-react";
import {
  fetchPartnerSpot,
  SpotNotFoundError,
  submitPartnerCheckin,
} from "../lib/api";
import { formatRelativeTime } from "../lib/format";
import type { ParkingSpot } from "../types/spot";
import { DemoDataBadge } from "../components/DemoDataBanner";
import { StatusBadge } from "../components/StatusBadge";
import { useFeedback } from "../context/FeedbackContext";

export function PartnerPage() {
  const { token } = useParams<{ token: string }>();
  const { showToast } = useFeedback();

  const [spot, setSpot] = useState<ParkingSpot | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState("");

  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmationMsg, setConfirmationMsg] = useState("");

  useEffect(() => {
    if (!token) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setNotFound(false);

    fetchPartnerSpot(token, controller.signal)
      .then((res) => {
        setSpot(res.spot);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (err instanceof SpotNotFoundError) {
          setNotFound(true);
        } else {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load partner lane."
          );
        }
        setLoading(false);
      });

    return () => controller.abort();
  }, [token]);

  async function handleAction(kind: "still_accurate" | "changed") {
    if (!token || !spot || submitting) return;
    setSubmitting(true);
    setConfirmationMsg("");
    setError("");

    try {
      const res = await submitPartnerCheckin(token, kind, note);
      setConfirmationMsg(res.message);
      setNote("");
      showToast({
        variant: "success",
        title:
          kind === "still_accurate"
            ? "Confirmed by Local contact"
            : "Update queued for team review",
        message: res.message,
      });
      if (kind === "still_accurate") {
        setSpot((prev) =>
          prev
            ? {
                ...prev,
                source: "Local contact",
                last_checked_at: new Date().toISOString(),
              }
            : prev
        );
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Could not save your update."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-6">
      {loading && (
        <section className="rounded-3xl border p-6 text-center" style={{ backgroundColor: "var(--color-bg-surface)", borderColor: "var(--color-border-card)" }}>
          <Loader2 className="mx-auto h-8 w-8 animate-spin" style={{ color: "var(--color-accent)" }} aria-hidden="true" />
          <p className="mt-3 mb-0 font-semibold">Loading local contact check-in...</p>
        </section>
      )}

      {!loading && notFound && (
        <section role="alert" className="rounded-3xl border p-6 text-center" style={{ backgroundColor: "var(--color-bg-surface)", borderColor: "var(--color-border-card)" }}>
          <AlertCircle className="mx-auto h-10 w-10" style={{ color: "var(--color-status-full-marker)" }} aria-hidden="true" />
          <h1 className="mt-3 mb-1 text-2xl font-extrabold">Partner link not found</h1>
          <p className="mt-0 mb-4 text-base" style={{ color: "var(--color-text-secondary)" }}>
            This partner check-in link is invalid or expired.
          </p>
          <Link to="/explore" className="tap-target inline-flex items-center justify-center rounded-xl px-6 text-base font-bold no-underline" style={{ backgroundColor: "var(--color-accent)", color: "var(--color-accent-text)" }}>
            Open Dharampeth lanes
          </Link>
        </section>
      )}

      {!loading && !notFound && spot && (
        <article
          className="space-y-5 rounded-3xl border p-6"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-card)",
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold"
              style={{
                backgroundColor: "var(--color-header-bg)",
                color: "var(--color-header-text)",
              }}
            >
              <Handshake className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Partner check-in · Local contact</span>
            </span>
            {spot.is_demo && <DemoDataBadge />}
          </div>

          <div>
            <h1 className="m-0 text-2xl font-extrabold leading-snug">
              {spot.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StatusBadge status={spot.status} label={spot.status_label} />
              <span
                className="inline-flex items-center gap-1 text-sm font-semibold"
                style={{ color: "var(--color-text-secondary)" }}
              >
                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Last checked {formatRelativeTime(spot.last_checked_at)} ·
                  Source: {spot.source}
                </span>
              </span>
            </div>
            <p
              className="mt-3 mb-0 rounded-xl border p-3 text-base"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
              }}
            >
              <strong>Current rules:</strong> {spot.rules}
            </p>
          </div>

          {confirmationMsg && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-2xl border p-4 font-bold"
              style={{
                backgroundColor: "var(--color-status-open-bg)",
                borderColor: "var(--color-status-open-marker)",
                color: "var(--color-status-open-text)",
              }}
            >
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{confirmationMsg}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border p-4 font-bold"
              style={{
                backgroundColor: "var(--color-status-full-bg)",
                borderColor: "var(--color-status-full-marker)",
                color: "var(--color-status-full-text)",
              }}
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="partner-note" className="mb-1 block text-base font-bold">
              Short note (optional)
            </label>
            <textarea
              id="partner-note"
              rows={2}
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Construction cones placed today, or rules look the same"
              className="w-full rounded-xl border p-3 text-base"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            />
          </div>

          <div className="space-y-3">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleAction("still_accurate")}
              className="tap-target flex w-full items-center justify-center gap-2 rounded-xl px-6 py-4 text-lg font-extrabold disabled:opacity-60"
              style={{
                backgroundColor: "var(--color-header-bg)",
                color: "var(--color-header-text)",
              }}
            >
              <ThumbsUp className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Still accurate (set source: Local contact)</span>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleAction("changed")}
              className="tap-target flex w-full items-center justify-center gap-2 rounded-xl border px-6 py-4 text-base font-extrabold disabled:opacity-60"
              style={{
                backgroundColor: "var(--color-accent)",
                borderColor: "var(--color-accent)",
                color: "var(--color-accent-text)",
              }}
            >
              <Flag className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Something changed (send to team review)</span>
            </button>
          </div>

          <p className="m-0 text-center text-sm" style={{ color: "var(--color-text-secondary)" }}>
            Change reports always go to the team review queue before updating
            driver listings.
          </p>
        </article>
      )}
    </main>
  );
}
