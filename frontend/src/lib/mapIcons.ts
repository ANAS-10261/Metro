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
    iconSize: [42, 42],
    iconAnchor: [21, 21],
    popupAnchor: [0, -21],
    html: `
      <div class="parkease-marker parkease-marker--origin" aria-label="Zero Mile Dharampeth stop">
        <svg width="24" height="24" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <polygon points="16,3 20,10 19,23 13,23 12,10" fill="currentColor"></polygon>
          <rect x="9" y="23" width="14" height="3" rx="1" fill="currentColor"></rect>
          <rect x="6" y="26" width="20" height="3" rx="1" fill="currentColor"></rect>
          <circle cx="16" cy="14" r="2.4" stroke="var(--color-header-bg)" stroke-width="2" fill="none"></circle>
        </svg>
      </div>
    `,
  });
}
