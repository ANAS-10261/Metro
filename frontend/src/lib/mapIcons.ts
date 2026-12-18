import L from "leaflet";
import type { SpotStatus } from "../types/spot";

/**
 * Creates a distinct Leaflet DivIcon using shape + icon + colour (never colour alone):
 * - reported_open: green circle with checkmark
 * - reported_full: red square with X
 * - unconfirmed: slate diamond with question mark
 */
export function createSpotIcon(status: SpotStatus): L.DivIcon {
  if (status === "reported_open") {
    return L.divIcon({
      className: "parkease-leaflet-icon",
      iconSize: [34, 34],
      iconAnchor: [17, 17],
      popupAnchor: [0, -18],
      html: `
        <div class="parkease-marker parkease-marker--open" aria-label="Reported open">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        </div>
      `,
    });
  }

  if (status === "reported_full") {
    return L.divIcon({
      className: "parkease-leaflet-icon",
      iconSize: [34, 34],
      iconAnchor: [17, 17],
      popupAnchor: [0, -18],
      html: `
        <div class="parkease-marker parkease-marker--full" aria-label="Reported full">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </div>
      `,
    });
  }

  return L.divIcon({
    className: "parkease-leaflet-icon",
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
    html: `
      <div class="parkease-marker parkease-marker--unconfirmed" aria-label="Status unconfirmed">
        <svg class="parkease-marker__unrotate" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path>
          <line x1="12" y1="17" x2="12.01" y2="17"></line>
        </svg>
      </div>
    `,
  });
}

export function createOriginIcon(): L.DivIcon {
  return L.divIcon({
    className: "parkease-leaflet-icon",
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    popupAnchor: [0, -20],
    html: `
      <div class="parkease-marker parkease-marker--origin" aria-label="Demo busy-street stop">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"></path>
          <circle cx="12" cy="10" r="3"></circle>
        </svg>
      </div>
    `,
  });
}
