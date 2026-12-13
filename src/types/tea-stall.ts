export type Language = "bn" | "en";

export type TeaType =
  | "lal_cha"
  | "dudh_cha"
  | "malai_cha"
  | "ada_cha"
  | "lebu_cha"
  | "masala_cha"
  | "rong_cha"
  | "sat_ronga_cha"
  | "tulsi_cha"
  | "special_cha";

export type StallStatus = "pending" | "approved" | "rejected" | "closed";

export type ReportReason =
  | "wrong_location"
  | "duplicate"
  | "fake_review"
  | "permanently_closed"
  | "inappropriate_photo"
  | "other";

export interface TeaStallPhoto {
  id: string;
  tea_stall_id: string;
  image_url: string;
  created_at: string;
}

export interface TeaStallReview {
  id: string;
  tea_stall_id: string;
  taste_rating: number;
  price_rating: number;
  environment_rating: number;
  cleanliness_rating: number;
  service_rating: number;
  overall_rating: number;
  review_text: string | null;
  created_at: string;
}

export interface RatingBreakdown {
  taste: number;
  price: number;
  environment: number;
  cleanliness: number;
  service: number;
}

export type StallSource = "community" | "google_maps" | "directory";

export type SourceFilter = "all" | "public" | "google_maps";

export interface GoogleMapsReviewSnippet {
  author: string;
  rating: number;
  text: string;
  relative_time?: string;
}

export interface GoogleMapsMeta {
  place_id?: string | null;
  rating: number;
  review_count: number;
  maps_url?: string | null;
  reviews: GoogleMapsReviewSnippet[];
}

export interface TeaStall {
  id: string;
  name: string;
  description: string | null;
  district: string;
  upazila: string;
  address: string;
  latitude: number;
  longitude: number;
  tea_price: number | null;
  tea_types: TeaType[];
  status: StallStatus;
  created_at: string;
  updated_at: string;
  // Computed / joined fields
  avg_rating: number;
  weighted_rating: number;
  review_count: number;
  rating_breakdown: RatingBreakdown;
  photos: TeaStallPhoto[];
  distance_meters?: number;
  source?: StallSource;
  google_maps?: GoogleMapsMeta | null;
}

export interface TeaStallDetail extends TeaStall {
  reviews: TeaStallReview[];
}

export interface PlatformStats {
  total_stalls: number;
  total_contributions: number;
  districts_covered: number;
  total_ratings: number;
  backend_mode: "supabase" | "cloudflare_d1" | "local_dev";
}

export type SortOption =
  | "highest_rated"
  | "nearest"
  | "lowest_price"
  | "recently_added"
  | "best_taste"
  | "cleanest";

export type CoordinateFormat =
  | "decimal"
  | "dms"
  | "ddm"
  | "google_maps_url"
  | "google_maps_short_url"
  | "unknown";

export interface CoordinateParseResult {
  valid: boolean;
  withinBangladesh: boolean;
  latitude: number | null;
  longitude: number | null;
  format: CoordinateFormat;
  needsRemoteResolve?: boolean;
  swappedHint?: boolean;
  errorCode?:
    | "empty"
    | "unrecognized"
    | "out_of_range"
    | "outside_bangladesh"
    | "short_url";
}
