import {
  AlertOctagon,
  AlertTriangle,
  Ban,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ShieldCheck,
  Users,
} from "lucide-react";
import type {
  ConfidenceLevel,
  FreshnessTier,
  RuleStateKind,
} from "../types/spot";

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


interface FreshnessTierBadgeProps {
  tier: FreshnessTier;
  label: string;
}

/**
 * Displays spot freshness tier with icon + text (never colour alone):
 * - "Field-checked this week"
 * - "Checked this month"
 * - "Older, re-check needed"
 */
export function FreshnessTierBadge({ tier, label }: FreshnessTierBadgeProps) {
  if (tier === "field_checked_this_week") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold"
        style={{
          backgroundColor: "var(--color-status-open-bg)",
          color: "var(--color-status-open-text)",
        }}
      >
        <ClipboardCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  if (tier === "older_recheck_needed") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold"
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
        backgroundColor: "var(--color-bg-surface-muted)",
        color: "var(--color-text-primary)",
      }}
    >
      <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}


interface OccupiedBadgeProps {
  label?: string | null;
}

/**
 * Prominent icon + text badge shown to everyone when a parking spot is occupied.
 */
export function OccupiedBadge({ label }: OccupiedBadgeProps) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-extrabold"
      style={{
        backgroundColor: "var(--color-status-full-bg)",
        borderColor: "var(--color-status-full-marker)",
        color: "var(--color-status-full-text)",
      }}
    >
      <Ban className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{label || "Occupied"}</span>
    </span>
  );
}
