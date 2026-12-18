import {
  DEMO_BUSY_STREET_STOP,
  type AdminDemandResponse,
  type AdminNoticesResponse,
  type AdminReportsResponse,
  type AdminStatsResponse,
  type AdminSuggestionsResponse,
  type AllowedVehicles,
  type AuditLogResponse,
  type ConfirmationKind,
  type CreateConfirmationResponse,
  type CreateOutcomeResponse,
  type CreateReportResponse,
  type CreateSuggestionResponse,
  type FieldCheckResponse,
  type LandmarksResponse,
  type MyReportsResponse,
  type OriginPoint,
  type OutcomeKind,
  type ParkingSpot,
  type ParseSearchResponse,
  type RecommendationsResponse,
  type ReliefTodayResponse,
  type ReportType,
  type ReviewReportResponse,
  type SelectedVehicle,
  type SpotDetailResponse,
  type SpotFilters,
  type SpotTagKey,
  type SpotsResponse,
} from "../types/spot";

export const API_BASE_URL =
  import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

export async function fetchSpots(
  filters: SpotFilters,
  origin: OriginPoint = DEMO_BUSY_STREET_STOP,
  signal?: AbortSignal,
  planAhead?: { at?: string; stayMinutes?: number | null }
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
  if (planAhead?.at) {
    params.set("at", planAhead.at);
  }
  if (planAhead?.stayMinutes) {
    params.set("stay_minutes", String(planAhead.stayMinutes));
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
    at?: string;
    stayMinutes?: number | null;
  },
  signal?: AbortSignal
): Promise<RecommendationsResponse> {
  const params = new URLSearchParams({
    lat: String(input.lat),
    lng: String(input.lng),
    vehicle: input.vehicle,
  });
  if (input.at) params.set("at", input.at);
  if (input.stayMinutes) params.set("stay_minutes", String(input.stayMinutes));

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
  signal?: AbortSignal,
  options?: { lat?: number; lng?: number; at?: string; stayMinutes?: number | null }
): Promise<SpotDetailResponse> {
  const params = new URLSearchParams({
    lat: String(options?.lat ?? DEMO_BUSY_STREET_STOP.lat),
    lng: String(options?.lng ?? DEMO_BUSY_STREET_STOP.lng),
  });
  if (options?.at) params.set("at", options.at);
  if (options?.stayMinutes) {
    params.set("stay_minutes", String(options.stayMinutes));
  }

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
  proposedTag?: SpotTagKey;
  note?: string;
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
      proposed_tag: input.proposedTag ?? null,
      note: input.note ?? null,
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

export class AdminAuthError extends Error {
  constructor(message = "Admin token is missing or invalid.") {
    super(message);
    this.name = "AdminAuthError";
  }
}

export async function verifyAdminToken(token: string): Promise<boolean> {
  const response = await fetch(`${API_BASE_URL}/api/admin/verify-token`, {
    headers: { "X-Admin-Token": token },
  });
  return response.ok;
}

export async function fetchAdminReports(
  token: string,
  signal?: AbortSignal
): Promise<AdminReportsResponse> {
  const response = await fetch(`${API_BASE_URL}/api/admin/reports`, {
    headers: { "X-Admin-Token": token },
    signal,
  });
  if (response.status === 401) throw new AdminAuthError();
  if (!response.ok) {
    throw new Error(`Failed to load admin reports (HTTP ${response.status})`);
  }
  return (await response.json()) as AdminReportsResponse;
}

export async function fetchAdminStats(
  token: string,
  signal?: AbortSignal
): Promise<AdminStatsResponse> {
  const response = await fetch(`${API_BASE_URL}/api/admin/stats`, {
    headers: { "X-Admin-Token": token },
    signal,
  });
  if (response.status === 401) throw new AdminAuthError();
  if (!response.ok) {
    throw new Error(`Failed to load admin stats (HTTP ${response.status})`);
  }
  return (await response.json()) as AdminStatsResponse;
}

export async function reviewAdminReport(
  token: string,
  reportId: number,
  action: "approve" | "reject"
): Promise<ReviewReportResponse> {
  const response = await fetch(
    `${API_BASE_URL}/api/admin/reports/${encodeURIComponent(String(reportId))}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Token": token,
      },
      body: JSON.stringify({ action }),
    }
  );

  if (response.status === 401) throw new AdminAuthError();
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

export async function submitFieldCheck(
  token: string,
  formData: FormData
): Promise<FieldCheckResponse> {
  const response = await fetch(`${API_BASE_URL}/api/admin/field-check`, {
    method: "POST",
    headers: { "X-Admin-Token": token },
    body: formData,
  });
  if (response.status === 401) throw new AdminAuthError();
  if (!response.ok) {
    let detail = `Field check failed (HTTP ${response.status}).`;
    try {
      const body = (await response.json()) as { detail?: string };
      if (body.detail) detail = body.detail;
    } catch {
      // Keep default message
    }
    throw new Error(detail);
  }
  return (await response.json()) as FieldCheckResponse;
}

export async function fetchAdminDemand(
  token: string,
  signal?: AbortSignal
): Promise<AdminDemandResponse> {
  const response = await fetch(`${API_BASE_URL}/api/admin/demand`, {
    headers: { "X-Admin-Token": token },
    signal,
  });
  if (response.status === 401) throw new AdminAuthError();
  if (!response.ok) {
    throw new Error(`Failed to load demand map (HTTP ${response.status})`);
  }
  return (await response.json()) as AdminDemandResponse;
}

export async function fetchAdminAuditLog(
  token: string,
  signal?: AbortSignal
): Promise<AuditLogResponse> {
  const response = await fetch(`${API_BASE_URL}/api/admin/audit-log`, {
    headers: { "X-Admin-Token": token },
    signal,
  });
  if (response.status === 401) throw new AdminAuthError();
  if (!response.ok) {
    throw new Error(`Failed to load audit log (HTTP ${response.status})`);
  }
  return (await response.json()) as AuditLogResponse;
}

export async function occupySpot(
  spotId: number,
  deviceId: string
): Promise<{ ok: boolean; is_occupied: boolean; message: string }> {
  const response = await fetch(
    `${API_BASE_URL}/api/spots/${encodeURIComponent(String(spotId))}/occupy`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ device_id: deviceId }),
    }
  );
  if (!response.ok) {
    throw new Error(`Could not mark spot occupied (HTTP ${response.status})`);
  }
  return (await response.json()) as {
    ok: boolean;
    is_occupied: boolean;
    message: string;
  };
}

export async function releaseSpot(
  spotId: number,
  deviceId: string
): Promise<{ ok: boolean; is_occupied: boolean; message: string }> {
  const response = await fetch(
    `${API_BASE_URL}/api/spots/${encodeURIComponent(String(spotId))}/release`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ device_id: deviceId }),
    }
  );
  if (!response.ok) {
    throw new Error(`Could not release spot (HTTP ${response.status})`);
  }
  return (await response.json()) as {
    ok: boolean;
    is_occupied: boolean;
    message: string;
  };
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


export async function parseNaturalSearch(
  query: string
): Promise<ParseSearchResponse> {
  const response = await fetch(`${API_BASE_URL}/api/search/parse`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  if (!response.ok) {
    throw new Error(`Could not parse search (HTTP ${response.status})`);
  }
  return (await response.json()) as ParseSearchResponse;
}

export async function fetchAdminNotices(
  token: string,
  signal?: AbortSignal
): Promise<AdminNoticesResponse> {
  const response = await fetch(`${API_BASE_URL}/api/admin/notices`, {
    headers: { "X-Admin-Token": token },
    signal,
  });
  if (response.status === 401) throw new AdminAuthError();
  if (!response.ok) {
    throw new Error(`Failed to load notices (HTTP ${response.status})`);
  }
  return (await response.json()) as AdminNoticesResponse;
}

export async function createAdminNotice(
  token: string,
  body: {
    title: string;
    body: string;
    affected_spot_ids: number[];
    starts_at: string;
    ends_at: string;
  }
): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE_URL}/api/admin/notices`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Admin-Token": token,
    },
    body: JSON.stringify(body),
  });
  if (response.status === 401) throw new AdminAuthError();
  if (!response.ok) {
    let detail = `Could not post notice (HTTP ${response.status}).`;
    try {
      const b = (await response.json()) as { detail?: string };
      if (b.detail) detail = b.detail;
    } catch {
      // Keep default
    }
    throw new Error(detail);
  }
  return (await response.json()) as { message: string };
}

export async function deleteAdminNotice(
  token: string,
  noticeId: number
): Promise<void> {
  const response = await fetch(
    `${API_BASE_URL}/api/admin/notices/${encodeURIComponent(String(noticeId))}`,
    {
      method: "DELETE",
      headers: { "X-Admin-Token": token },
    }
  );
  if (response.status === 401) throw new AdminAuthError();
  if (!response.ok) {
    throw new Error(`Could not delete notice (HTTP ${response.status})`);
  }
}

export async function fetchAdminSuggestions(
  token: string,
  signal?: AbortSignal
): Promise<AdminSuggestionsResponse> {
  const response = await fetch(`${API_BASE_URL}/api/admin/suggestions`, {
    headers: { "X-Admin-Token": token },
    signal,
  });
  if (response.status === 401) throw new AdminAuthError();
  if (!response.ok) {
    throw new Error(`Failed to load suggestions (HTTP ${response.status})`);
  }
  return (await response.json()) as AdminSuggestionsResponse;
}

export async function reviewAdminSuggestion(
  token: string,
  suggestionId: number,
  action: "approve" | "reject"
): Promise<{ message: string }> {
  const response = await fetch(
    `${API_BASE_URL}/api/admin/suggestions/${encodeURIComponent(String(suggestionId))}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Token": token,
      },
      body: JSON.stringify({ action }),
    }
  );
  if (response.status === 401) throw new AdminAuthError();
  if (!response.ok) {
    throw new Error(`Could not review suggestion (HTTP ${response.status})`);
  }
  return (await response.json()) as { message: string };
}

export async function fetchPartnerSpot(
  token: string,
  signal?: AbortSignal
): Promise<{ demo_data: boolean; spot: ParkingSpot }> {
  const response = await fetch(
    `${API_BASE_URL}/api/partner/${encodeURIComponent(token)}`,
    { signal }
  );
  if (response.status === 404) throw new SpotNotFoundError();
  if (!response.ok) {
    throw new Error(`Failed to load partner lane (HTTP ${response.status})`);
  }
  return (await response.json()) as { demo_data: boolean; spot: ParkingSpot };
}

export async function submitPartnerCheckin(
  token: string,
  kind: "still_accurate" | "changed",
  note: string
): Promise<{ ok: boolean; message: string; source?: string; review_status?: string }> {
  const response = await fetch(
    `${API_BASE_URL}/api/partner/${encodeURIComponent(token)}/checkin`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, note }),
    }
  );
  if (!response.ok) {
    throw new Error(`Could not save partner update (HTTP ${response.status})`);
  }
  return (await response.json()) as {
    ok: boolean;
    message: string;
    source?: string;
    review_status?: string;
  };
}

export function recordDirectionTap(spotId: number): void {
  fetch(`${API_BASE_URL}/api/metrics/direction-tap`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ spot_id: spotId }),
    keepalive: true,
  }).catch(() => {
    // Non-blocking analytics tap
  });
}

export async function fetchReliefToday(
  signal?: AbortSignal
): Promise<ReliefTodayResponse> {
  const response = await fetch(`${API_BASE_URL}/api/metrics/relief-today`, {
    signal,
  });
  if (!response.ok) {
    throw new Error(`Failed to load relief count (HTTP ${response.status})`);
  }
  return (await response.json()) as ReliefTodayResponse;
}
