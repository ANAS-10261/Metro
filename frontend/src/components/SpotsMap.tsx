import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import L from "leaflet";
import {
  DEMO_BUSY_STREET_STOP,
  type OriginPoint,
  type ParkingSpot,
} from "../types/spot";
import { formatPrice, formatRelativeTime } from "../lib/format";
import { createOriginIcon, createSpotIcon } from "../lib/mapIcons";

interface SpotsMapProps {
  spots: ParkingSpot[];
  origin?: OriginPoint;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function buildPopupHtml(spot: ParkingSpot): string {
  const price = formatPrice(spot.price_text, spot.price_verified);
  const checked = formatRelativeTime(spot.last_checked_at);

  return `
    <div class="parkease-popup">
      <div class="parkease-popup__header">
        <strong>${escapeHtml(spot.name)}</strong>
        ${spot.is_demo ? '<span class="parkease-popup__demo">Demo data</span>' : ""}
      </div>
      ${
        spot.is_occupied
          ? `<p class="parkease-popup__line" style="padding:4px 8px;border-radius:8px;background:var(--color-status-full-bg);color:var(--color-status-full-text);font-weight:800;">✕ ${escapeHtml(spot.occupancy_label || "Occupied")}</p>`
          : ""
      }
      <p class="parkease-popup__line">
        <strong>${spot.walking_time_min} min · ${spot.walking_distance_m} m walk</strong>
      </p>
      <p class="parkease-popup__line">
        Status: <strong>${escapeHtml(spot.status_label)}</strong>
      </p>
      <p class="parkease-popup__line">
        Last checked: ${escapeHtml(checked)} · Source: ${escapeHtml(spot.source)}
      </p>
      <p class="parkease-popup__line">
        Vehicles: ${escapeHtml(spot.allowed_vehicles)} · Price: ${escapeHtml(price)}
      </p>
      <button type="button" class="parkease-popup__btn" data-spot-id="${spot.id}">
        View spot details &rarr;
      </button>
    </div>
  `;
}

export function SpotsMap({
  spots,
  origin = DEMO_BUSY_STREET_STOP,
}: SpotsMapProps) {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [origin.lat, origin.lng],
      zoom: 16,
      scrollWheelZoom: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const handlePopupClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const button = target?.closest<HTMLButtonElement>("[data-spot-id]");
      if (button?.dataset.spotId) {
        navigate(`/spot/${button.dataset.spotId}`);
      }
    };

    container.addEventListener("click", handlePopupClick);

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            map.invalidateSize();
          })
        : null;
    resizeObserver?.observe(container);

    return () => {
      resizeObserver?.disconnect();
      container.removeEventListener("click", handlePopupClick);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, [navigate, origin.lat, origin.lng]);

  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    const originMarker = L.marker([origin.lat, origin.lng], {
      icon: createOriginIcon(),
      zIndexOffset: 500,
    }).addTo(layerGroup);

    originMarker.bindTooltip(origin.name, {
      permanent: true,
      direction: "bottom",
      offset: [0, 14],
      className: "parkease-origin-tooltip",
    });

    originMarker.bindPopup(
      `<div class="parkease-popup"><strong>${escapeHtml(origin.name)}</strong><p class="parkease-popup__line">Fixed reference stop on Dharampeth main road.</p></div>`
    );

    const bounds = L.latLngBounds([[origin.lat, origin.lng]]);

    spots.forEach((spot) => {
      const marker = L.marker([spot.lat, spot.lng], {
        icon: createSpotIcon(spot.status),
        title: `${spot.name} — ${spot.status_label}`,
      }).addTo(layerGroup);

      marker.bindPopup(buildPopupHtml(spot), { maxWidth: 260 });
      bounds.extend([spot.lat, spot.lng]);
    });

    if (spots.length > 0) {
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 16 });
    } else {
      map.setView([origin.lat, origin.lng], 16);
    }
  }, [spots, origin]);

  return (
    <section aria-label="Dharampeth side-lane parking map">
      <div
        ref={containerRef}
        className="h-[360px] w-full overflow-hidden rounded-2xl border sm:h-[420px]"
        style={{ borderColor: "var(--color-border-card)" }}
      />

      <ul
        aria-label="Map marker legend"
        className="mt-3 flex list-none flex-wrap gap-3 rounded-xl border p-3 text-sm"
        style={{
          backgroundColor: "var(--color-bg-surface)",
          borderColor: "var(--color-border-subtle)",
          color: "var(--color-text-primary)",
        }}
      >
        <li className="inline-flex items-center gap-2 font-medium">
          <span
            className="parkease-legend-swatch parkease-marker--origin"
            aria-hidden="true"
          >
            ●
          </span>
          <span>{origin.name}</span>
        </li>
        <li className="inline-flex items-center gap-2 font-medium">
          <span
            className="parkease-legend-swatch parkease-marker--open"
            aria-hidden="true"
          >
            ✓
          </span>
          <span>Reported open (circle)</span>
        </li>
        <li className="inline-flex items-center gap-2 font-medium">
          <span
            className="parkease-legend-swatch parkease-marker--full"
            aria-hidden="true"
          >
            ✕
          </span>
          <span>Occupied / Reported full (square)</span>
        </li>
        <li className="inline-flex items-center gap-2 font-medium">
          <span
            className="parkease-legend-swatch parkease-marker--unconfirmed"
            aria-hidden="true"
          >
            <span className="parkease-marker__unrotate">?</span>
          </span>
          <span>Status unconfirmed (diamond)</span>
        </li>
      </ul>
    </section>
  );
}
