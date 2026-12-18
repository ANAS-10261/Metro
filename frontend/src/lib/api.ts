import {
  DEMO_BUSY_STREET_STOP,
  type AdminReportsResponse,
  type AdminStatsResponse,
  type AllowedVehicles,
  type ConfirmationKind,
  type CreateConfirmationResponse,
  type CreateOutcomeResponse,
  type CreateReportResponse,
  type CreateSuggestionResponse,
  type LandmarksResponse,
  type MyReportsResponse,
  type OriginPoint,
  type OutcomeKind,
  type RecommendationsResponse,
  type ReportType,
  type ReviewReportResponse,
  type SelectedVehicle,
  type SpotDetailResponse,
  type SpotFilters,
  type SpotsResponse,
} from "../types/spot";

const API_BASE_URL =
  import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

export async function fetchSpots(
  filters: SpotFilters,
  origin: OriginPoint = DEMO_BUSY_STREET_STOP,
  signal?: AbortSignal
): Promise<SpotsResponse> {
  const params = new URLSearchParams();
  params.set("lat", String(origin.lat));
  params.set("lng", String(origin.lng));

  if (filters.q.trim()) {
    params.set("q", filters.q.trim());
  }
  if (filters.vehicle) {
    params.set("vehicle", filters.vehicle);
  }
  if (filters.maxDistance) {
    params.set("max_distance", filters.maxDistance);
  }
  if (filters.rules === "free_only" || filters.rules === "free_and_public") {
    params.set("free_only", "true");
  }
  if (filters.rules === "public_lane" || filters.rules === "free_and_public") {
    params.set("public_lane", "true");
  }

  const response = await fetch(`${API_BASE_URL}/api/spots?${params.toString()}`, {
    signal,
  });
  if (!response.ok) {
    throw new Error(`Failed to load side lanes (HTTP ${response.status})`);
  }

  return (await response.json()) as SpotsResponse;
}

export async function fetchRecommendations(
  input: {
    lat: number;
    lng: number;
    vehicle: SelectedVehicle;
  },
  signal?: AbortSignal
): Promise<RecommendationsResponse> {
  const params = new URLSearchParams({
    lat: String(input.lat),
    lng: String(input.lng),
    vehicle: input.vehicle,
  });

  const response = await fetch(
    `${API_BASE_URL}/api/recommendations?${params.toString()}`,
    { signal }
  );

  if (!response.ok) {
    throw new Error(
      `Failed to load recommendations (HTTP ${response.status})`
    );
  }

  return (await response.json()) as RecommendationsResponse;
}

export class SpotNotFoundError extends Error {
  constructor() {
    super("This parking spot could not be found.");
    this.name = "SpotNotFoundError";
  }
}

export async function fetchSpotById(
  id: string | number,
  signal?: AbortSignal
): Promise<SpotDetailResponse> {
  const params = new URLSearchParams({
    lat: String(DEMO_BUSY_STREET_STOP.lat),
    lng: String(DEMO_BUSY_STREET_STOP.lng),
  });

  const response = await fetch(
    `${API_BASE_URL}/api/spots/${encodeURIComponent(String(id))}?${params.toString()}`,
    { signal }
  );

  if (response.status === 404) {
    throw new SpotNotFoundError();
  }
  if (!response.ok) {
    throw new Error(`Failed to load spot details (HTTP ${response.status})`);
  }

  return (await response.json()) as SpotDetailResponse;
}

export class RateLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RateLimitError";
  }
}

export async function submitReport(input: {
  spotId: number;
  type: ReportType;
  deviceId: string;
}): Promise<CreateReportResponse> {
  const response = await fetch(`${API_BASE_URL}/api/reports`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      spot_id: input.spotId,
      type: input.type,
      device_id: input.deviceId,
    }),
  });

  if (response.status === 429) {
    let detail =
      "You already reported this lane recently. Please wait 10 minutes before reporting it again.";
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) detail = body.detail;
    } catch {
      // Keep default friendly message
    }
    throw new RateLimitError(detail);
  }

  if (!response.ok) {
    let detail = `Could not send report (HTTP ${response.status}).`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) detail = body.detail;
    } catch {
      // Keep default message
    }
    throw new Error(detail);
  }

  return (await response.json()) as CreateReportResponse;
}

export async function fetchAdminReports(
  signal?: AbortSignal
): Promise<AdminReportsResponse> {
  const response = await fetch(`${API_BASE_URL}/api/admin/reports`, { signal });
  if (!response.ok) {
    throw new Error(`Failed to load admin reports (HTTP ${response.status})`);
  }
  return (await response.json()) as AdminReportsResponse;
}

export async function fetchAdminStats(
  signal?: AbortSignal
): Promise<AdminStatsResponse> {
  const response = await fetch(`${API_BASE_URL}/api/admin/stats`, { signal });
  if (!response.ok) {
    throw new Error(`Failed to load admin stats (HTTP ${response.status})`);
  }
  return (await response.json()) as AdminStatsResponse;
}

export async function reviewAdminReport(
  reportId: number,
  action: "approve" | "reject"
): Promise<ReviewReportResponse> {
  const response = await fetch(
    `${API_BASE_URL}/api/admin/reports/${encodeURIComponent(String(reportId))}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ action }),
    }
  );

  if (!response.ok) {
    let detail = `Could not update report (HTTP ${response.status}).`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) detail = body.detail;
    } catch {
      // Keep default message
    }
    throw new Error(detail);
  }

  return (await response.json()) as ReviewReportResponse;
}

export async function fetchMyReports(
  deviceId: string,
  signal?: AbortSignal
): Promise<MyReportsResponse> {
  const params = new URLSearchParams({ device_id: deviceId });
  const response = await fetch(
    `${API_BASE_URL}/api/reports/mine?${params.toString()}`,
    { signal }
  );
  if (!response.ok) {
    throw new Error(`Failed to load your reports (HTTP ${response.status})`);
  }
  return (await response.json()) as MyReportsResponse;
}

export async function submitLaneSuggestion(input: {
  landmark: string;
  vehicleType: AllowedVehicles;
  rules: string;
  photoName: string | null;
  deviceId: string;
}): Promise<CreateSuggestionResponse> {
  const response = await fetch(`${API_BASE_URL}/api/suggestions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      landmark: input.landmark,
      vehicle_type: input.vehicleType,
      rules: input.rules,
      photo_name: input.photoName,
      device_id: input.deviceId,
    }),
  });

  if (!response.ok) {
    let detail = `Could not send suggestion (HTTP ${response.status}).`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) detail = body.detail;
    } catch {
      // Keep default message
    }
    throw new Error(detail);
  }

  return (await response.json()) as CreateSuggestionResponse;
}

export async function fetchLandmarks(
  signal?: AbortSignal
): Promise<LandmarksResponse> {
  const response = await fetch(`${API_BASE_URL}/api/landmarks`, { signal });
  if (!response.ok) {
    throw new Error(`Failed to load landmarks (HTTP ${response.status})`);
  }
  return (await response.json()) as LandmarksResponse;
}

export async function submitConfirmation(input: {
  spotId: number;
  kind: ConfirmationKind;
  deviceId: string;
}): Promise<CreateConfirmationResponse> {
  const response = await fetch(`${API_BASE_URL}/api/confirmations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      spot_id: input.spotId,
      kind: input.kind,
      device_id: input.deviceId,
    }),
  });

  if (response.status === 429) {
    let detail =
      "Please wait 10 minutes before confirming this lane again.";
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) detail = body.detail;
    } catch {
      // Keep default friendly message
    }
    throw new RateLimitError(detail);
  }

  if (!response.ok) {
    let detail = `Could not record confirmation (HTTP ${response.status}).`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) detail = body.detail;
    } catch {
      // Keep default message
    }
    throw new Error(detail);
  }

  return (await response.json()) as CreateConfirmationResponse;
}

export async function submitOutcome(input: {
  spotId: number;
  outcome: OutcomeKind;
  deviceId: string;
}): Promise<CreateOutcomeResponse> {
  const response = await fetch(`${API_BASE_URL}/api/outcomes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      spot_id: input.spotId,
      outcome: input.outcome,
      device_id: input.deviceId,
    }),
  });

  if (!response.ok) {
    throw new Error(`Could not save outcome (HTTP ${response.status})`);
  }

  return (await response.json()) as CreateOutcomeResponse;
}
