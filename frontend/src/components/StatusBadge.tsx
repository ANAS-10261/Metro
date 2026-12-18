import { CheckCircle2, HelpCircle, XCircle } from "lucide-react";
import type { SpotStatus } from "../types/spot";

interface StatusBadgeProps {
  status: SpotStatus;
  label: string;
}

/**
 * Accessible status indicator: always renders icon + text, never colour alone.
 */
export function StatusBadge({ status, label }: StatusBadgeProps) {
  if (status === "reported_open") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold"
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

  if (status === "reported_full") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold"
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
      className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold"
      style={{
        backgroundColor: "var(--color-status-unknown-bg)",
        color: "var(--color-status-unknown-text)",
      }}
    >
      <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
