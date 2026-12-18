import { Info } from "lucide-react";

interface DemoDataBadgeProps {
  className?: string;
}

/**
 * Compact yellow pill badge matching the Figma mockup.
 * Use on every spot card, detail header, and navigation header.
 */
export function DemoDataBadge({ className = "" }: DemoDataBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold leading-none ${className}`}
      style={{
        backgroundColor: "var(--color-demo-bg)",
        color: "var(--color-demo-text)",
      }}
    >
      <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>Demo data</span>
    </span>
  );
}

interface DemoDataBannerProps {
  message?: string;
}

/**
 * Shared full-width banner explaining that all prototype data is demo data
 * and does not represent live parking availability.
 */
export function DemoDataBanner({
  message = "All parking spots shown in this Dharampeth pilot are demo data. Statuses are time-stamped reports, not real-time availability or guaranteed spaces.",
}: DemoDataBannerProps) {
  return (
    <aside
      aria-label="Demo data notice"
      className="print:hidden border-b"
      style={{
        backgroundColor: "var(--color-demo-banner-bg)",
        borderColor: "var(--color-demo-banner-border)",
        color: "var(--color-demo-text)",
      }}
    >
      <div className="mx-auto flex max-w-3xl items-start gap-2 px-4 py-2">
        <Info className="mt-1 h-5 w-5 shrink-0" aria-hidden="true" />
        <p className="m-0 text-base font-medium leading-snug">
          <strong className="font-bold">Demo data:</strong> {message}
        </p>
      </div>
    </aside>
  );
}

export default DemoDataBanner;
