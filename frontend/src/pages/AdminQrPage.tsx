import { useEffect, useState } from "react";
import { Loader2, Printer, QrCode } from "lucide-react";
import { API_BASE_URL, fetchSpots } from "../lib/api";
import { formatVehicles } from "../lib/format";
import { DEMO_BUSY_STREET_STOP, type ParkingSpot } from "../types/spot";
import { AdminTokenGate } from "../components/AdminTokenGate";
import { DemoDataBadge } from "../components/DemoDataBanner";

function AdminQrContent() {
  const [spots, setSpots] = useState<ParkingSpot[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    fetchSpots(
      { q: "", vehicle: "", maxDistance: "", rules: "all" },
      DEMO_BUSY_STREET_STOP,
      controller.signal
    )
      .then((res) => {
        setSpots(res.spots);
        setLoading(false);
      })
      .catch(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "http://127.0.0.1:5173";

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <header className="print:hidden mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="m-0 flex items-center gap-2 text-2xl font-extrabold sm:text-3xl">
            <QrCode
              className="h-6 w-6 shrink-0"
              style={{ color: "var(--color-accent)" }}
              aria-hidden="true"
            />
            <span>Printable QR lane signs</span>
          </h1>
          <p
            className="mt-1 mb-0 text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Each QR code opens the lane&apos;s rules, freshness, and anonymous
            report page directly.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="tap-target inline-flex items-center gap-2 rounded-xl px-5 text-base font-extrabold"
          style={{
            backgroundColor: "var(--color-accent)",
            color: "var(--color-accent-text)",
          }}
        >
          <Printer className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>Print all QR signs</span>
        </button>
      </header>

      {loading ? (
        <div className="p-8 text-center">
          <Loader2
            className="mx-auto h-8 w-8 animate-spin"
            style={{ color: "var(--color-accent)" }}
            aria-hidden="true"
          />
          <p className="mt-2 font-semibold">Generating QR signs...</p>
        </div>
      ) : (
        <section
          aria-label="Printable QR codes for all Dharampeth lanes"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2"
        >
          {spots.map((spot) => {
            const qrSrc = `${API_BASE_URL}/api/spots/${spot.id}/qr.png?base_url=${encodeURIComponent(origin)}`;
            const spotLink = `${origin}/spot/${spot.id}`;
            return (
              <article
                key={spot.id}
                className="break-inside-avoid rounded-2xl border p-5 text-center"
                style={{
                  backgroundColor: "var(--color-bg-surface)",
                  borderColor: "var(--color-border-card)",
                }}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span
                    className="text-xs font-extrabold uppercase"
                    style={{ color: "var(--color-header-bg)" }}
                  >
                    Lane Spot · Nagpur
                  </span>
                  {spot.is_demo && <DemoDataBadge />}
                </div>

                <h2 className="m-0 text-lg font-extrabold leading-snug">
                  {spot.name}
                </h2>
                <p
                  className="mt-1 mb-3 text-sm font-medium"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  {formatVehicles(spot.allowed_vehicles)} · ~
                  {spot.capacity_estimate} spaces (estimate)
                </p>

                <img
                  src={qrSrc}
                  alt={`QR code linking to ${spot.name}`}
                  className="mx-auto h-44 w-44 rounded-xl border p-2"
                  style={{
                    backgroundColor: "var(--color-bg-surface)",
                    borderColor: "var(--color-border-subtle)",
                  }}
                />

                <p className="mt-3 mb-1 text-sm font-bold">
                  Scan to check rules, freshness, or report an update
                </p>
                <p
                  className="m-0 break-all text-xs"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  {spotLink}
                </p>

                {spot.partner_token && (
                  <div
                    className="mt-3 border-t pt-2 text-xs"
                    style={{ borderColor: "var(--color-border-subtle)" }}
                  >
                    <span className="font-bold">Local contact link: </span>
                    <a
                      href={`${origin}/partner/${spot.partner_token}`}
                      className="break-all underline"
                      style={{ color: "var(--color-header-bg)" }}
                    >
                      /partner/{spot.partner_token}
                    </a>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}

export function AdminQrPage() {
  return <AdminTokenGate>{() => <AdminQrContent />}</AdminTokenGate>;
}
