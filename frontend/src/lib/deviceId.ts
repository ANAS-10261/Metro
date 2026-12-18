const STORAGE_KEY = "parkease_nagpur_anon_device_id";

let memoryFallbackId: string | null = null;

function generateAnonymousId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `anon-${crypto.randomUUID()}`;
  }

  const randomPart = Math.random().toString(36).slice(2, 12);
  const timePart = Date.now().toString(36);
  return `anon-${timePart}-${randomPart}`;
}

/**
 * Returns a persistent anonymous device ID from localStorage.
 * Wrapped in try/catch so restricted storage environments safely fall back
 * to an in-memory ID for the current session. No personal data is collected.
 */
export function getAnonymousDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(STORAGE_KEY);
    if (existing && existing.trim().length >= 4) {
      return existing;
    }

    const freshId = generateAnonymousId();
    window.localStorage.setItem(STORAGE_KEY, freshId);
    return freshId;
  } catch {
    if (!memoryFallbackId) {
      memoryFallbackId = generateAnonymousId();
    }
    return memoryFallbackId;
  }
}
