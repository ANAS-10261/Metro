import { useEffect, useRef } from "react";
import L from "leaflet";
import { Footprints } from "lucide-react";
import type { OriginPoint, ParkingSpot } from "../types/spot";
import { createOriginIcon, createSpotIcon } from "../lib/mapIcons";

interface WalkingRouteMapProps {
  origin: OriginPoint;
  spot: ParkingSpot;
}

/**
 * Compact Leaflet map showing the straight walking-distance line between
 * "Demo busy-street stop" and the selected side-lane parking spot.
 */
export function WalkingRouteMap({ origin, spot }: WalkingRouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const map = L.map(containerRef.current, {
      center: [spot.lat, spot.lng],
      zoom: 16,
      zoomControl: false,
      scrollWheelZoom: false,
      dragging: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    const originLatLng: L.LatLngExpression = [origin.lat, origin.lng];
    const spotLatLng: L.LatLngExpression = [spot.lat, spot.lng];

    const routeColor =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--color-text-primary")
        .trim() || "currentColor";

    const routeLine = L.polyline([originLatLng, spotLatLng], {
      color: routeColor,
      weight: 4,
      dashArray: "8, 8",
      opacity: 0.85,
    }).addTo(map);

    L.marker(originLatLng, {
      icon: createOriginIcon(),
      title: origin.name,
    })
      .addTo(map)
      .bindTooltip(origin.name, {
        permanent: true,
        direction: "bottom",
        offset: [0, 14],
        className: "parkease-origin-tooltip",
      });

    L.marker(spotLatLng, {
      icon: createSpotIcon(spot.status),
      title: `${spot.name} — ${spot.status_label}`,
    }).addTo(map);

    map.fitBounds(routeLine.getBounds(), { padding: [52, 52], maxZoom: 17 });

    return () => {
      map.remove();
    };
  }, [origin.lat, origin.lng, origin.name, spot.lat, spot.lng, spot.name, spot.status, spot.status_label]);

  return (
    <div className="relative overflow-hidden rounded-2xl border" style={{ borderColor: "var(--color-border-card)" }}>
      <div
        ref={containerRef}
        className="h-[240px] w-full"
        aria-label={`Walking route map from ${origin.name} to ${spot.name}`}
      />
      <div
        className="pointer-events-none absolute top-3 left-3 z-[400] inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-bold shadow-sm"
        style={{
          backgroundColor: "var(--color-bg-surface)",
          borderColor: "var(--color-border-subtle)",
          color: "var(--color-text-primary)",
        }}
      >
        <Footprints className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          {spot.walking_time_min} min · {spot.walking_distance_m} m walk
          (estimate)
        </span>
      </div>
    </div>
  );
}
