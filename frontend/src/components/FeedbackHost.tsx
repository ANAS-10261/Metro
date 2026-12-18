import { useEffect } from "react";
import { AlertCircle, CheckCircle2, Clock, X } from "lucide-react";
import {
  useFeedback,
  type FeedbackVariant,
} from "../context/FeedbackContext";

function variantStyles(variant: FeedbackVariant) {
  if (variant === "success") {
    return {
      bg: "var(--color-status-open-bg)",
      border: "var(--color-status-open-marker)",
      text: "var(--color-status-open-text)",
      Icon: CheckCircle2,
    };
  }
  if (variant === "rate_limit") {
    return {
      bg: "var(--color-status-recent-bg)",
      border: "var(--color-demo-banner-border)",
      text: "var(--color-status-recent-text)",
      Icon: Clock,
    };
  }
  return {
    bg: "var(--color-status-full-bg)",
    border: "var(--color-status-full-marker)",
    text: "var(--color-status-full-text)",
    Icon: AlertCircle,
  };
}

/**
 * Global Toast stack + accessible Modal Dialog host
 * Supports success, error, and rate-limit ("Please wait 10 minutes before reporting this lane again").
 */
export function FeedbackHost() {
  const { toasts, dismissToast, dialog, closeDialog } = useFeedback();

  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeDialog();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dialog, closeDialog]);

  return (
    <>
      {/* Toast region */}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed right-4 bottom-4 left-4 z-[900] mx-auto flex max-w-md flex-col gap-2 sm:left-auto"
      >
        {toasts.map((toast) => {
          const { bg, border, text, Icon } = variantStyles(toast.variant);
          return (
            <div
              key={toast.id}
              role={toast.variant === "success" ? "status" : "alert"}
              className="pointer-events-auto flex items-start gap-3 rounded-2xl border p-4 shadow-lg"
              style={{
                backgroundColor: bg,
                borderColor: border,
                color: text,
              }}
            >
              <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="m-0 text-base font-bold leading-snug">
                  {toast.title}
                </p>
                {toast.message && (
                  <p className="mt-1 mb-0 text-sm leading-snug">
                    {toast.message}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="tap-target -mt-2 -mr-2 inline-flex items-center justify-center rounded-xl"
                style={{ color: text }}
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Modal Dialog */}
      {dialog && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center p-4"
          style={{ backgroundColor: "rgba(21, 34, 48, 0.6)" }}
          onClick={closeDialog}
        >
          {(() => {
            const { bg, border, text, Icon } = variantStyles(dialog.variant);
            return (
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="feedback-dialog-title"
                className="w-full max-w-md rounded-2xl border-2 p-6 shadow-xl"
                style={{
                  backgroundColor: "var(--color-bg-surface)",
                  borderColor: border,
                  color: "var(--color-text-primary)",
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start gap-3">
                  <span
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
                    style={{ backgroundColor: bg, color: text }}
                    aria-hidden="true"
                  >
                    <Icon className="h-6 w-6" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2
                      id="feedback-dialog-title"
                      className="m-0 text-xl font-bold leading-snug"
                    >
                      {dialog.title}
                    </h2>
                    <p
                      className="mt-2 mb-0 text-base"
                      style={{ color: "var(--color-text-secondary)" }}
                    >
                      {dialog.message}
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex justify-end">
                  <button
                    type="button"
                    autoFocus
                    onClick={closeDialog}
                    className="tap-target inline-flex w-full items-center justify-center rounded-xl px-6 text-base font-bold sm:w-auto"
                    style={{
                      backgroundColor: "var(--color-accent)",
                      color: "var(--color-accent-text)",
                    }}
                  >
                    {dialog.confirmLabel ?? "Got it"}
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </>
  );
}
