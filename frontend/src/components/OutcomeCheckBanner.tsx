import { useState } from "react";
import {
  CheckCircle2,
  HelpCircle,
  Loader2,
  MapPin,
  X,
  XCircle,
} from "lucide-react";
import { submitOutcome } from "../lib/api";
import { getAnonymousDeviceId } from "../lib/deviceId";
import type { OutcomeKind } from "../types/spot";
import { useFeedback } from "../context/FeedbackContext";
import { useOutcomeCheck } from "../context/OutcomeCheckContext";
import { DemoDataBadge } from "./DemoDataBanner";

export function OutcomeCheckBanner() {
  const { pendingToAsk, clearPendingOutcome } = useOutcomeCheck();
  const { showToast } = useFeedback();
  const [submitting, setSubmitting] = useState(false);

  if (!pendingToAsk) return null;

  async function handleAnswer(outcome: OutcomeKind) {
    if (!pendingToAsk || submitting) return;
    setSubmitting(true);
    try {
      await submitOutcome({
        spotId: pendingToAsk.spot_id,
        outcome,
        deviceId: getAnonymousDeviceId(),
      });
      clearPendingOutcome();
      showToast({
        variant: "success",
        title: "Thanks for the quick check-in",
        message: "Recorded anonymously — no personal data saved.",
      });
    } catch {
      showToast({
        variant: "error",
        title: "Could not save outcome right now",
        message: "You can try again or tap Skip.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <aside
      aria-label="Parking outcome check"
      className="mx-auto mt-4 max-w-6xl px-4"
    >
      <div
        className="rounded-2xl border-2 p-4 sm:p-5"
        style={{
          backgroundColor: "var(--color-bg-surface)",
          borderColor: "var(--color-accent)",
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <MapPin
              className="mt-0.5 h-5 w-5 shrink-0"
              style={{ color: "var(--color-accent)" }}
              aria-hidden="true"
            />
            <div>
              <h2 className="m-0 text-lg font-extrabold leading-snug">
                Did you park at {pendingToAsk.spot_name}?
              </h2>
              <p
                className="mt-0.5 mb-0 text-sm"
                style={{ color: "var(--color-text-secondary)" }}
              >
                Anonymous one-tap feedback (no personal data) helps improve
                Dharampeth recommendations.
              </p>
            </div>
          </div>
          <DemoDataBadge />
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleAnswer("parked")}
            className="tap-target inline-flex items-center justify-center gap-1.5 rounded-xl px-4 text-base font-extrabold disabled:opacity-60"
            style={{
              backgroundColor: "var(--color-header-bg)",
              color: "var(--color-header-text)",
            }}
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>Yes</span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleAnswer("lane_full")}
            className="tap-target inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 text-base font-bold disabled:opacity-60"
            style={{
              backgroundColor: "var(--color-status-full-bg)",
              borderColor: "var(--color-status-full-marker)",
              color: "var(--color-status-full-text)",
            }}
          >
            <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Lane was full</span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleAnswer("not_found")}
            className="tap-target inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 text-base font-bold disabled:opacity-60"
            style={{
              backgroundColor: "var(--color-status-recent-bg)",
              borderColor: "var(--color-demo-banner-border)",
              color: "var(--color-status-recent-text)",
            }}
          >
            <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Couldn&apos;t find it</span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={clearPendingOutcome}
            className="tap-target inline-flex items-center justify-center gap-1 rounded-xl border px-4 text-base font-bold"
            style={{
              backgroundColor: "var(--color-bg-page)",
              borderColor: "var(--color-border-subtle)",
              color: "var(--color-text-primary)",
            }}
          >
            <X className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Skip</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
