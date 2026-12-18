import { Link, useLocation } from "react-router-dom";
import {
  Bookmark,
  FileText,
  Info,
  PlusCircle,
  Search,
  Settings,
} from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";
import { useSavedLanes } from "../context/SavedLanesContext";
import { DemoDataBadge } from "./DemoDataBanner";
import { ZeroMileMarkerIcon } from "./WarliIllustrations";

export function AppHeader() {
  const { pathname } = useLocation();
  const { language } = usePreferences();
  const { savedIds } = useSavedLanes();

  const tagline =
    language === "hi"
      ? "मुख्य सड़क छोड़ें, पास की गली में पार्किंग खोजें।"
      : language === "en"
        ? "Don't crowd the main road. Discover side-lane parking around the corner."
        : "मुख्य रस्ता नको, गल्लीत जागा शोधा.";

  const navItems = [
    { to: "/explore", label: "Find parking", icon: Search },
    {
      to: "/saved",
      label: savedIds.length > 0 ? `Saved (${savedIds.length})` : "Saved",
      icon: Bookmark,
    },
    { to: "/my-reports", label: "My reports", icon: FileText },
    { to: "/suggest", label: "Suggest", icon: PlusCircle },
    { to: "/settings", label: "Settings", icon: Settings },
  ];

  return (
    <header
      className="print:hidden"
      style={{
        backgroundColor: "var(--color-header-bg)",
        color: "var(--color-header-text)",
      }}
    >
      <div className="mx-auto max-w-7xl px-4 pt-3 pb-2 sm:pt-4">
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
              <ZeroMileMarkerIcon className="h-6 w-6 sm:h-7 sm:w-7" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-lg font-extrabold leading-tight sm:text-xl">
                Lane Spot · ParkEase Nagpur
              </span>
              <span
                className="block truncate text-xs font-medium sm:text-sm"
                style={{ color: "var(--color-header-subtext)" }}
              >
                नागपूर · Dharampeth pilot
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
          className="mt-1 mb-2 text-sm font-medium leading-snug sm:text-base"
          style={{ color: "var(--color-header-subtext)" }}
        >
          {tagline}
        </p>

        {/* Primary app navigation */}
        <nav
          aria-label="Main navigation"
          className="-mx-1 flex items-center gap-1 overflow-x-auto pb-1"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                className="tap-target inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-bold no-underline"
                style={
                  active
                    ? {
                        backgroundColor: "var(--color-accent)",
                        color: "var(--color-accent-text)",
                      }
                    : {
                        backgroundColor: "rgba(255, 255, 255, 0.1)",
                        color: "var(--color-header-text)",
                      }
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
