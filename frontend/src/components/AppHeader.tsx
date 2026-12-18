import { Link } from "react-router-dom";
import { Info, MapPin } from "lucide-react";
import { DemoDataBadge } from "./DemoDataBanner";

export function AppHeader() {
  return (
    <header
      style={{
        backgroundColor: "var(--color-header-bg)",
        color: "var(--color-header-text)",
      }}
    >
      <div className="mx-auto max-w-3xl px-4 py-3 sm:py-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to="/"
            className="tap-target inline-flex min-w-0 items-center gap-2 rounded-lg no-underline sm:gap-3"
            style={{ color: "var(--color-header-text)" }}
          >
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-bold sm:h-12 sm:w-12"
              style={{
                backgroundColor: "var(--color-accent)",
                color: "var(--color-accent-text)",
              }}
              aria-hidden="true"
            >
              <MapPin className="h-5 w-5 sm:h-6 sm:w-6" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-lg font-bold leading-tight sm:text-xl">
                ParkEase Nagpur
              </span>
              <span
                className="block truncate text-xs font-medium sm:text-sm"
                style={{ color: "var(--color-header-subtext)" }}
              >
                Dharampeth, Nagpur pilot
              </span>
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <DemoDataBadge />
            <Link
              to="/verify"
              aria-label="How we verify"
              title="How we verify"
              className="tap-target inline-flex items-center justify-center rounded-full"
              style={{ color: "var(--color-header-text)" }}
            >
              <Info className="h-6 w-6" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <p
          className="mt-2 mb-0 text-sm leading-snug sm:text-base"
          style={{ color: "var(--color-header-subtext)" }}
        >
          Don&apos;t crowd the main road. Discover the parking hidden just
          around the corner.
        </p>
      </div>
    </header>
  );
}
