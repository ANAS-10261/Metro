import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { AlertCircle, Flame, Loader2, ShieldCheck } from "lucide-react";
import { AdminAuthError, fetchAdminDemand } from "../lib/api";
import { formatRelativeTime } from "../lib/format";
import {
  DEMO_BUSY_STREET_STOP,
  type AdminDemandResponse,
} from "../types/spot";
import { AdminTokenGate } from "../components/AdminTokenGate";
import { DemoDataBadge } from "../components/DemoDataBanner";
import { useAdminToken } from "../context/AdminTokenContext";

function AdminDemandContent({ adminToken }: { adminToken: string }) {
  const { clearToken } = useAdminToken();
  const [data, setData] = useState<AdminDemandResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const mapElRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    fetchAdminDemand(adminToken, controller.signal)
      .then((res) => {
        setData(res);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (err instanceof AdminAuthError) {
          clearToken();
          return;
        }
        setError(
          err instanceof Error ? err.message : "Could not load demand map."
        );
        setLoading(false);
      });
    return () => controller.abort();
  }, [adminToken, clearToken]);

  useEffect(() => {
    const container = mapElRef.current;
    if (!container || !data) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(container, {
      center: [DEMO_BUSY_STREET_STOP.lat, DEMO_BUSY_STREET_STOP.lng],
      zoom: 15,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    const bounds = L.latLngBounds([
      [DEMO_BUSY_STREET_STOP.lat, DEMO_BUSY_STREET_STOP.lng],
    ]);

    const accentColor =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--color-accent")
        .trim() || "#e8650a";
    const fullColor =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--color-status-full-marker")
        .trim() || "#b91c1c";

    data.heatmap_points.forEach((pt) => {
      const radiusM = Math.min(180, 45 + pt.search_count * 24);
      L.circle([pt.lat, pt.lng], {
        radius: radiusM,
        color: pt.zero_result_count > 0 ? fullColor : accentColor,
        fillColor: pt.zero_result_count > 0 ? fullColor : accentColor,
        fillOpacity: Math.min(0.55, 0.2 + pt.search_count * 0.08),
        weight: 2,
      }).addTo(map);

      // Accessible numeric count badge so demand is never shown by colour alone
      const countIcon = L.divIcon({
        className: "parkease-leaflet-icon",
        iconSize: [34, 34],
        iconAnchor: [17, 17],
        html: `<div class="parkease-marker parkease-marker--full" style="border-radius:9999px;font-weight:800;font-size:13px;">${pt.search_count}</div>`,
      });
      const marker = L.marker([pt.lat, pt.lng], { icon: countIcon }).addTo(map);
      marker.bindPopup(
        `<div class="parkease-popup">
          <strong>${pt.search_count} low/zero-result searches</strong>
          <p class="parkease-popup__line">Zero-result: ${pt.zero_result_count}</p>
          <p class="parkease-popup__line">Rounded grid: ${pt.lat.toFixed(3)}, ${pt.lng.toFixed(3)}</p>
          <p class="parkease-popup__line">Queries: ${pt.sample_queries.join(", ")}</p>
        </div>`
      );
      bounds.extend([pt.lat, pt.lng]);
    });

    if (data.heatmap_points.length > 0) {
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
    }
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [data]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="m-0 flex items-center gap-2 text-2xl font-extrabold sm:text-3xl">
            <Flame
              className="h-6 w-6 shrink-0"
              style={{ color: "var(--color-accent)" }}
              aria-hidden="true"
            />
            <span>Unmet parking demand map</span>
          </h1>
          <p
            className="mt-1 mb-0 text-base"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Anonymous searches with zero or few results (&le; 2 lanes), helping
            survey teams pick where to map next.
          </p>
        </div>
        <DemoDataBadge />
      </header>

      <aside
        aria-label="Location privacy note"
        className="mb-5 flex items-start gap-2 rounded-2xl border px-4 py-3 text-sm font-medium"
        style={{
          backgroundColor: "var(--color-bg-surface)",
          borderColor: "var(--color-border-subtle)",
        }}
      >
        <ShieldCheck
          className="mt-0.5 h-5 w-5 shrink-0"
          style={{ color: "var(--color-header-bg)" }}
          aria-hidden="true"
        />
        <span>
          Privacy-preserving: all coordinates are rounded to 3 decimal places
          (~110 m grid) and contain no device IDs or personal information.
        </span>
      </aside>

      {loading && (
        <div className="p-8 text-center">
          <Loader2
            className="mx-auto h-8 w-8 animate-spin"
            style={{ color: "var(--color-accent)" }}
            aria-hidden="true"
          />
          <p className="mt-2 font-semibold">Loading anonymous search demand...</p>
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border p-4 font-bold"
          style={{
            backgroundColor: "var(--color-status-full-bg)",
            borderColor: "var(--color-status-full-marker)",
            color: "var(--color-status-full-text)",
          }}
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {!loading && !error && data && (
        <div className="space-y-6">
          <section aria-label="Demand heatmap">
            <div
              ref={mapElRef}
              className="h-[380px] w-full overflow-hidden rounded-2xl border"
              style={{ borderColor: "var(--color-border-card)" }}
            />
          </section>

          <section
            aria-labelledby="unmet-table-heading"
            className="rounded-2xl border p-5"
            style={{
              backgroundColor: "var(--color-bg-surface)",
              borderColor: "var(--color-border-card)",
            }}
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 id="unmet-table-heading" className="m-0 text-xl font-bold">
                Top unmet searches ({data.total_logged_searches} logged total)
              </h2>
              <DemoDataBadge />
            </div>

            {data.top_unmet_searches.length === 0 ? (
              <p className="m-0 text-base">No unmet searches logged yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] border-collapse text-left text-base">
                  <thead>
                    <tr
                      className="border-b"
                      style={{ borderColor: "var(--color-border-subtle)" }}
                    >
                      <th scope="col" className="py-2 pr-4 font-bold">
                        Search query
                      </th>
                      <th scope="col" className="py-2 pr-4 font-bold">
                        Searches
                      </th>
                      <th scope="col" className="py-2 pr-4 font-bold">
                        Zero-result
                      </th>
                      <th scope="col" className="py-2 pr-4 font-bold">
                        Avg results
                      </th>
                      <th scope="col" className="py-2 font-bold">
                        Last searched
                      </th>
                    </tr>
                  </thead>
                  <tbody
                    className="divide-y"
                    style={{ borderColor: "var(--color-border-subtle)" }}
                  >
                    {data.top_unmet_searches.map((row) => (
                      <tr key={row.query}>
                        <td className="py-3 pr-4 font-bold">{row.query}</td>
                        <td className="py-3 pr-4">{row.search_count}</td>
                        <td className="py-3 pr-4 font-semibold">
                          {row.zero_result_count}
                        </td>
                        <td className="py-3 pr-4">{row.avg_results}</td>
                        <td
                          className="py-3 text-sm"
                          style={{ color: "var(--color-text-secondary)" }}
                        >
                          {formatRelativeTime(row.last_searched_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

export function AdminDemandPage() {
  return (
    <AdminTokenGate>
      {(token) => <AdminDemandContent adminToken={token} />}
    </AdminTokenGate>
  );
}
