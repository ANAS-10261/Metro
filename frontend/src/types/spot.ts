export type PermissionStatus =
  | "public_no_permit"
  | "private_permission_unconfirmed"
  | "restricted";

export type AllowedVehicles = "2W" | "4W" | "2W/4W";

export type SelectedVehicle = "2W" | "4W";

export type SpotStatus = "reported_open" | "reported_full" | "unconfirmed";

export type RuleKind = "no_parking" | "vehicle_limit" | "note";

export type RuleStateKind =
  | "restricted_now"
  | "restriction_soon"
  | "no_restriction_listed";

export type ConfidenceLevel = "confirmed_today" | "checked" | "needs_recheck";

export interface SpotTimeRule {
  id: number;
  days: string;
  start_time: string;
  end_time: string;
  kind: RuleKind;
  text: string;
}

export interface RuleWindow {
  start: string;
  end: string;
  kind: string;
  text: string;
}

export interface ParkingSpot {
  id: number;
  name: string;
  lat: number;
  lng: number;
  locality: string;
  permission_status: PermissionStatus;
  allowed_vehicles: AllowedVehicles;
  capacity_estimate: number;
  rules: string;
  price_text: string;
  price_verified: boolean;
  status: SpotStatus;
  status_label: string;
  source: string;
  last_checked_at: string;
  is_demo: boolean;
  needs_manual_check?: boolean;
  walking_distance_m: number;
  walking_time_min: number;
  rule_state: string;
  rule_state_kind: RuleStateKind;
  rule_minutes_until: number | null;
  rule_state_text: string | null;
  rule_active_until: string | null;
  rule_windows: RuleWindow[];
  time_rules?: SpotTimeRule[];
  confidence_level: ConfidenceLevel;
  confidence_label: string;
  confidence_score: number;
  drivers_today: number;
  days_since_check: number;
}

export interface OriginPoint {
  name: string;
  lat: number;
  lng: number;
}

export interface SpotsResponse {
  origin: OriginPoint;
  demo_data: boolean;
  count: number;
  spots: ParkingSpot[];
}

export interface SpotDetailResponse {
  origin: OriginPoint;
  demo_data: boolean;
  spot: ParkingSpot;
}

export interface RecommendedSpot extends ParkingSpot {
  score: number;
  why_recommended: string;
}

export interface RecommendationsResponse {
  origin: OriginPoint;
  vehicle: SelectedVehicle;
  demo_data: boolean;
  count: number;
  recommendations: RecommendedSpot[];
}

export type ReportType =
  | "full"
  | "access_blocked"
  | "rule_changed"
  | "details_incorrect"
  | "open";

export type ReviewStatus = "pending" | "approved" | "rejected";

export interface ReportRecord {
  id: number;
  spot_id: number;
  spot_name: string;
  type: ReportType;
  type_label: string;
  device_id: string;
  created_at: string;
  review_status: ReviewStatus;
}

export interface CreateReportResponse {
  demo_data: boolean;
  message: string;
  report: ReportRecord;
}

export interface AdminReport extends ReportRecord {
  spot_status: SpotStatus;
  spot_status_label: string;
  spot_needs_manual_check: boolean;
}

export interface AdminReportsResponse {
  demo_data: boolean;
  count: number;
  pending_count: number;
  reports: AdminReport[];
}

export interface AdminStatsResponse {
  demo_data: boolean;
  total_spots: number;
  total_estimated_capacity: number;
  pending_reports: number;
  stale_spots_over_3_days: number;
  manual_check_flagged_spots: number;
}

export interface ReviewReportResponse {
  demo_data: boolean;
  message: string;
  report: AdminReport;
  spot_updated: {
    status_changed: boolean;
    flagged_for_manual_check: boolean;
    new_spot_status: SpotStatus;
  };
}

export interface MyReportItem {
  id: number;
  spot_id: number;
  spot_name: string;
  type: ReportType;
  type_label: string;
  created_at: string;
  review_status: ReviewStatus;
  review_status_label: "In review" | "Reviewed" | "Not accepted";
}

export interface MyReportsResponse {
  demo_data: boolean;
  count: number;
  reports: MyReportItem[];
}

export interface CreateSuggestionResponse {
  demo_data: boolean;
  message: string;
  suggestion: {
    id: number;
    landmark: string;
    vehicle_type: AllowedVehicles;
    rules: string;
    photo_name: string | null;
    created_at: string;
    review_status: ReviewStatus;
  };
}

export interface DemoLandmark {
  id: string;
  name: string;
  name_mr: string;
  lat: number;
  lng: number;
}

export interface LandmarksResponse {
  demo_data: boolean;
  note: string;
  landmarks: DemoLandmark[];
}

export type ConfirmationKind = "still_accurate" | "changed";

export interface CreateConfirmationResponse {
  demo_data: boolean;
  message: string;
  confirmation: {
    id: number;
    spot_id: number;
    kind: ConfirmationKind;
    created_at: string;
  };
  confidence_level: ConfidenceLevel;
  confidence_label: string;
  confidence_score: number;
  drivers_today: number;
  days_since_check: number;
}

export type OutcomeKind = "parked" | "lane_full" | "not_found";

export interface CreateOutcomeResponse {
  demo_data: boolean;
  message: string;
  outcome: {
    id: number;
    spot_id: number;
    outcome: OutcomeKind;
    created_at: string;
  };
}

export type RulesFilter = "all" | "free_only" | "public_lane" | "free_and_public";

export interface SpotFilters {
  q: string;
  vehicle: "" | "2W" | "4W";
  maxDistance: "" | "200" | "350" | "500";
  rules: RulesFilter;
}

export const DEMO_BUSY_STREET_STOP: OriginPoint = {
  name: "Demo busy-street stop",
  lat: 21.1422,
  lng: 79.0626,
};
