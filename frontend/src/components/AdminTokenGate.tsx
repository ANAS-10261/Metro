import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  AlertCircle,
  ClipboardCheck,
  Download,
  Flame,
  KeyRound,
  Loader2,
  Lock,
  QrCode,
  Shield,
} from "lucide-react";
import { API_BASE_URL } from "../lib/api";
import { useAdminToken } from "../context/AdminTokenContext";
import { DemoDataBadge } from "./DemoDataBanner";

interface AdminTokenGateProps {
  children: (adminToken: string) => ReactNode;
}

const ADMIN_NAV = [
  { to: "/admin", label: "Queue & Audit", icon: Shield },
  { to: "/admin/field-check", label: "Field check", icon: ClipboardCheck },
  { to: "/admin/qr", label: "QR signs", icon: QrCode },
  { to: "/admin/demand", label: "Demand map", icon: Flame },
];

export function AdminTokenGate({ children }: AdminTokenGateProps) {
  const { pathname } = useLocation();
  const { adminToken, isUnlocked, unlockWithToken, clearToken } =
    useAdminToken();
  const [input, setInput] = useState("");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");

  async function handleUnlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setChecking(true);
    setError("");
    try {
      const ok = await unlockWithToken(input);
      if (!ok) {
        setError("That admin token was not accepted. Check the token and try again.");
      }
    } catch {
      setError("Could not reach the backend API to check the admin token.");
    } finally {
      setChecking(false);
    }
  }

  if (!isUnlocked) {
    return (
      <main className="mx-auto max-w-xl px-4 py-8">
        <section
          aria-labelledby="admin-unlock-heading"
          className="rounded-3xl border p-6 sm:p-8"
          style={{
            backgroundColor: "var(--color-bg-surface)",
            borderColor: "var(--color-border-card)",
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <span
              className="flex h-12 w-12 items-center justify-center rounded-xl"
              style={{
                backgroundColor: "var(--color-header-bg)",
                color: "var(--color-demo-bg)",
              }}
              aria-hidden="true"
            >
              <KeyRound className="h-6 w-6" />
            </span>
            <DemoDataBadge />
          </div>

          <h1
            id="admin-unlock-heading"
            className="mt-4 mb-1 text-2xl font-extrabold"
          >
            Team &amp; authority tools
          </h1>
          <p
            className="mt-0 mb-4 text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Enter the admin token to access the review queue, field-check mode,
            printable QR signs, demand map, and audit log.
          </p>

          <p
            className="mt-0 mb-4 rounded-xl border px-3 py-2 text-sm font-medium"
            style={{
              backgroundColor: "var(--color-demo-banner-bg)",
              borderColor: "var(--color-demo-banner-border)",
              color: "var(--color-demo-text)",
            }}
          >
            Demo prototype token: <code>demo-nagpur-admin</code>
          </p>

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-xl border px-3 py-2 text-sm font-bold"
              style={{
                backgroundColor: "var(--color-status-full-bg)",
                borderColor: "var(--color-status-full-marker)",
                color: "var(--color-status-full-text)",
              }}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleUnlock} className="space-y-3">
            <div>
              <label
                htmlFor="admin-token-input"
                className="mb-1 block text-base font-bold"
              >
                Admin token
              </label>
              <input
                id="admin-token-input"
                type="password"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Enter admin token"
                autoComplete="off"
                className="tap-target w-full rounded-xl border px-4 text-base"
                style={{
                  backgroundColor: "var(--color-bg-page)",
                  borderColor: "var(--color-border-subtle)",
                  color: "var(--color-text-primary)",
                }}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={checking || !input.trim()}
                className="tap-target inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-6 text-base font-extrabold disabled:opacity-60"
                style={{
                  backgroundColor: "var(--color-accent)",
                  color: "var(--color-accent-text)",
                }}
              >
                {checking ? (
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                ) : (
                  <KeyRound className="h-5 w-5 shrink-0" aria-hidden="true" />
                )}
                <span>Unlock admin tools</span>
              </button>

              <button
                type="button"
                onClick={() => setInput("demo-nagpur-admin")}
                className="tap-target inline-flex items-center justify-center rounded-xl border px-4 text-sm font-bold"
                style={{
                  backgroundColor: "var(--color-bg-page)",
                  borderColor: "var(--color-border-card)",
                  color: "var(--color-text-primary)",
                }}
              >
                Fill demo token
              </button>
            </div>
          </form>
        </section>
      </main>
    );
  }

  return (
    <div>
      {/* Authority tools navigation bar (hidden when printing QR sheets) */}
      <div
        className="print:hidden border-b"
        style={{
          backgroundColor: "var(--color-bg-surface)",
          borderColor: "var(--color-border-subtle)",
        }}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2">
          <nav
            aria-label="Admin and authority tools"
            className="flex flex-wrap items-center gap-1"
          >
            {ADMIN_NAV.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? "page" : undefined}
                  className="tap-target inline-flex items-center gap-1.5 rounded-xl px-3 text-sm font-bold no-underline"
                  style={
                    active
                      ? {
                          backgroundColor: "var(--color-header-bg)",
                          color: "var(--color-header-text)",
                        }
                      : {
                          backgroundColor: "var(--color-bg-page)",
                          color: "var(--color-text-primary)",
                        }
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`${API_BASE_URL}/api/export/spots.csv`}
              download="parkease-dharampeth-spots.csv"
              className="tap-target inline-flex items-center gap-1 rounded-xl border px-3 text-sm font-bold no-underline"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>CSV</span>
            </a>

            <a
              href={`${API_BASE_URL}/api/export/spots.geojson`}
              download="parkease-dharampeth-spots.geojson"
              className="tap-target inline-flex items-center gap-1 rounded-xl border px-3 text-sm font-bold no-underline"
              style={{
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-subtle)",
                color: "var(--color-text-primary)",
              }}
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>GeoJSON</span>
            </a>

            <button
              type="button"
              onClick={clearToken}
              className="tap-target inline-flex items-center gap-1 rounded-xl border px-3 text-sm font-bold"
              style={{
                backgroundColor: "var(--color-bg-surface)",
                borderColor: "var(--color-border-card)",
                color: "var(--color-text-primary)",
              }}
            >
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Lock</span>
            </button>
          </div>
        </div>
      </div>

      {children(adminToken)}
    </div>
  );
}
