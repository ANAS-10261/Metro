export type PermissionStatus =
  | "public_no_permit"
  | "private_permission_unconfirmed"
  | "restricted";

export type AllowedVehicles = "2W" | "4W" | "2W/4W";

export type SelectedVehicle = "2W" | "4W";

export type SpotStatus = "reported_open" | "reported_full" | "unconfirmed";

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
