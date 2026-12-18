import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { ConfidenceLevel, RuleStateKind } from "../types/spot";

interface RuleStateBadgeProps {
  kind: RuleStateKind;
  minutesUntil: number | null;
  ruleText?: string | null;
  compact?: boolean;
}

/**
 * Displays time-aware rule_state with icon + text (never colour alone).
 */
export function RuleStateBadge({
  kind,
  minutesUntil,
  ruleText,
  compact = false,
}: RuleStateBadgeProps) {
  if (kind === "restricted_now") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold"
        style={{
          backgroundColor: "var(--color-status-full-bg)",
          color: "var(--color-status-full-text)",
        }}
      >
        <AlertOctagon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          Restricted now
          {!compact && ruleText ? ` · ${ruleText}` : ""}
        </span>
      </span>
    );
  }

  if (kind === "restriction_soon" && minutesUntil !== null) {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold"
        style={{
          backgroundColor: "var(--color-status-recent-bg)",
          color: "var(--color-status-recent-text)",
        }}
      >
        <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          Restriction starts in {minutesUntil} min
          {!compact && ruleText ? ` · ${ruleText}` : ""}
        </span>
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold"
      style={{
        backgroundColor: "var(--color-bg-surface-muted)",
        color: "var(--color-text-primary)",
      }}
    >
      <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>No restriction listed</span>
    </span>
  );
}

interface ConfidenceBadgeProps {
  level: ConfidenceLevel;
  label: string;
}

/**
 * Displays decayed confidence label with icon + text.
 */
export function ConfidenceBadge({ level, label }: ConfidenceBadgeProps) {
  if (level === "confirmed_today") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold"
        style={{
          backgroundColor: "var(--color-status-open-bg)",
          color: "var(--color-status-open-text)",
        }}
      >
        <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  if (level === "needs_recheck") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold"
        style={{
          backgroundColor: "var(--color-status-recent-bg)",
          color: "var(--color-status-recent-text)",
        }}
      >
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold"
      style={{
        backgroundColor: "var(--color-status-unknown-bg)",
        color: "var(--color-status-unknown-text)",
      }}
    >
      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
