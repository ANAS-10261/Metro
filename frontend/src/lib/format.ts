import type { AllowedVehicles, PermissionStatus } from "../types/spot";

export function formatRelativeTime(isoTimestamp: string): string {
  const then = Date.parse(isoTimestamp);
  if (Number.isNaN(then)) {
    return "Time unknown";
  }

  const diffMs = Math.max(0, Date.now() - then);
  const diffMin = Math.floor(diffMs / 60_000);

  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin} min ago`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    return diffHours === 1 ? "1 hr ago" : `${diffHours} hr ago`;
  }

  const diffDays = Math.floor(diffHours / 24);
  return diffDays === 1 ? "1 day ago" : `${diffDays} days ago`;
}

export function isStaleReport(isoTimestamp: string): boolean {
  const then = Date.parse(isoTimestamp);
  if (Number.isNaN(then)) return true;
  return Date.now() - then >= 24 * 60 * 60 * 1000;
}

export function isOlderThanThreeDays(isoTimestamp: string): boolean {
  const then = Date.parse(isoTimestamp);
  if (Number.isNaN(then)) return true;
  return Date.now() - then > 3 * 24 * 60 * 60 * 1000;
}

export function formatAbsoluteTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return "Date unknown";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatPermissionPlainWords(status: PermissionStatus): string {
  switch (status) {
    case "public_no_permit":
      return "Public side lane — no permit reported as needed, but check local signs on arrival";
    case "private_permission_unconfirmed":
      return "Private or semi-private area — permission is not confirmed; check with the property caretaker";
    case "restricted":
      return "Restricted lane — time or vehicle limits apply; check posted signs carefully";
  }
}

export function formatVehicles(vehicles: AllowedVehicles): string {
  switch (vehicles) {
    case "2W":
      return "2-wheelers (2W)";
    case "4W":
      return "Cars (4W)";
    case "2W/4W":
      return "2W & 4W";
  }
}

export function formatPermissionStatus(status: PermissionStatus): string {
  switch (status) {
    case "public_no_permit":
      return "Public lane (no permit)";
    case "private_permission_unconfirmed":
      return "Private (permission unconfirmed)";
    case "restricted":
      return "Restricted";
  }
}

export function formatPrice(priceText: string, priceVerified: boolean): string {
  return priceVerified ? priceText : "Not confirmed";
}
