import type { ParkingSpot } from "../types/spot";

const SPOTS_CACHE_KEY = "lanespot_nagpur_cached_spots_v1";
const SPOT_DETAIL_PREFIX = "lanespot_nagpur_cached_spot_";

export interface CachedSpotsPayload {
  syncedAt: string;
  spots: ParkingSpot[];
}

export function saveCachedSpots(spots: ParkingSpot[]): string {
  const syncedAt = new Date().toISOString();
  try {
    const payload: CachedSpotsPayload = { syncedAt, spots };
    window.localStorage.setItem(SPOTS_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Safely ignore storage errors
  }
  return syncedAt;
}

export function readCachedSpots(): CachedSpotsPayload | null {
  try {
    const raw = window.localStorage.getItem(SPOTS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedSpotsPayload>;
    if (typeof parsed.syncedAt === "string" && Array.isArray(parsed.spots)) {
      return { syncedAt: parsed.syncedAt, spots: parsed.spots };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCachedSpotDetail(spot: ParkingSpot): string {
  const syncedAt = new Date().toISOString();
  try {
    window.localStorage.setItem(
      `${SPOT_DETAIL_PREFIX}${spot.id}`,
      JSON.stringify({ syncedAt, spot })
    );
  } catch {
    // Ignore storage errors
  }
  return syncedAt;
}

export function readCachedSpotDetail(
  id: string | number
): { syncedAt: string; spot: ParkingSpot } | null {
  try {
    const raw = window.localStorage.getItem(`${SPOT_DETAIL_PREFIX}${id}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { syncedAt?: string; spot?: ParkingSpot };
    if (typeof parsed.syncedAt === "string" && parsed.spot) {
      return { syncedAt: parsed.syncedAt, spot: parsed.spot };
    }
    return null;
  } catch {
    return null;
  }
}
