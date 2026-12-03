import crypto from "crypto";
import { haversineDistanceMeters, nameSimilarity } from "@/lib/geo";
import {
  readLocalStore,
  saveLocalUpload,
  StoredStallRecord,
  writeLocalStore,
} from "@/lib/local-store";
import {
  calculateReviewOverall,
  DEFAULT_GLOBAL_MEAN,
  summarizeReviews,
} from "@/lib/rating";
import {
  getAdminSupabaseClient,
  getPublicSupabaseClient,
  hasServerSupabaseConfig,
} from "@/lib/supabase";
import {
  PlatformStats,
  ReportReason,
  SortOption,
  StallStatus,
  TeaStall,
  TeaStallDetail,
  TeaStallPhoto,
  TeaStallReview,
  TeaType,
} from "@/types/tea-stall";

export interface StallQueryFilters {
  lat?: number | null;
  lng?: number | null;
  radiusMeters?: number | null;
  search?: string | null;
  district?: string | null;
  teaType?: TeaType | null;
  maxPrice?: number | null;
  minRating?: number | null;
  sortBy?: SortOption;
  limit?: number;
  offset?: number;
}

export interface CreateStallInput {
  name: string;
  district: string;
  upazila: string;
  address: string;
  description: string | null;
  latitude: number;
  longitude: number;
  tea_price: number | null;
  tea_types: TeaType[];
  taste_rating?: number | null;
  price_rating?: number | null;
  environment_rating?: number | null;
  cleanliness_rating?: number | null;
  service_rating?: number | null;
  review_text?: string | null;
}

export interface CreateReviewInput {
  taste_rating: number;
  price_rating: number;
  environment_rating: number;
  cleanliness_rating: number;
  service_rating: number;
  review_text: string | null;
}

export function getModerationPolicy(): "queue" | "auto_approve" {
  return process.env.MODERATION_POLICY === "auto_approve" ? "auto_approve" : "queue";
}

function hydrateLocalStall(
  stall: StoredStallRecord,
  allReviews: TeaStallReview[],
  allPhotos: TeaStallPhoto[],
  globalMean: number,
  userLat?: number | null,
  userLng?: number | null
): TeaStall {
  const stallReviews = allReviews.filter((r) => r.tea_stall_id === stall.id);
  const stallPhotos = allPhotos.filter((p) => p.tea_stall_id === stall.id);
  const summary = summarizeReviews(stallReviews, globalMean);
  const distance_meters =
    userLat !== undefined &&
    userLat !== null &&
    userLng !== undefined &&
    userLng !== null
      ? haversineDistanceMeters(userLat, userLng, stall.latitude, stall.longitude)
      : undefined;

  return {
    ...stall,
    avg_rating: summary.avg_rating,
    weighted_rating: summary.weighted_rating,
    review_count: summary.review_count,
    rating_breakdown: summary.rating_breakdown,
    photos: stallPhotos,
    distance_meters,
  };
}

export async function listStalls(filters: StallQueryFilters = {}): Promise<TeaStall[]> {
  const sortBy = filters.sortBy ?? "highest_rated";
  const limit = Math.min(100, Math.max(1, filters.limit ?? 24));
  const offset = Math.max(0, filters.offset ?? 0);

  const supabase = getPublicSupabaseClient() ?? getAdminSupabaseClient();

  if (supabase && hasServerSupabaseConfig()) {
    const { data, error } = await supabase.rpc("get_stalls_catalog", {
      user_lat: filters.lat ?? null,
      user_lng: filters.lng ?? null,
      radius_meters: filters.radiusMeters ?? null,
      search_query: filters.search?.trim() || null,
      district_filter: filters.district?.trim() || null,
      tea_type_filter: filters.teaType || null,
      max_price: filters.maxPrice ?? null,
      min_rating: filters.minRating ?? null,
      sort_by: sortBy,
      page_limit: limit,
      page_offset: offset,
    });

    if (!error && Array.isArray(data)) {
      return data.map((row) => ({
        id: row.id,
        name: row.name,
        description: row.description,
        district: row.district,
        upazila: row.upazila,
        address: row.address,
        latitude: Number(row.latitude),
        longitude: Number(row.longitude),
        tea_price: row.tea_price,
        tea_types: (row.tea_types ?? []) as TeaType[],
        status: row.status as StallStatus,
        created_at: row.created_at,
        updated_at: row.updated_at,
        avg_rating: Number(row.avg_rating ?? 0),
        weighted_rating: Number(row.weighted_rating ?? 0),
        review_count: Number(row.review_count ?? 0),
        rating_breakdown: {
          taste: Number(row.taste_avg ?? 0),
          price: Number(row.price_avg ?? 0),
          environment: Number(row.environment_avg ?? 0),
          cleanliness: Number(row.cleanliness_avg ?? 0),
          service: Number(row.service_avg ?? 0),
        },
        photos: Array.isArray(row.photos) ? row.photos : [],
        distance_meters:
          row.distance_meters !== null && row.distance_meters !== undefined
            ? Math.round(Number(row.distance_meters))
            : undefined,
      }));
    }
    if (error) {
      console.error("Supabase get_stalls_catalog error:", error.message);
    }
  }

  // Fallback to local development store when Supabase isn't configured yet
  const db = await readLocalStore();
  const approvedStalls = db.tea_stalls.filter((s) => s.status === "approved");
  const approvedIds = new Set(approvedStalls.map((s) => s.id));
  const approvedReviews = db.reviews.filter((r) => approvedIds.has(r.tea_stall_id));
  const globalMean =
    approvedReviews.length > 0
      ? approvedReviews.reduce((acc, r) => acc + r.overall_rating, 0) / approvedReviews.length
      : DEFAULT_GLOBAL_MEAN;

  let hydrated = approvedStalls.map((s) =>
    hydrateLocalStall(s, db.reviews, db.photos, globalMean, filters.lat, filters.lng)
  );

  if (filters.radiusMeters && filters.lat != null && filters.lng != null) {
    hydrated = hydrated.filter(
      (s) => s.distance_meters !== undefined && s.distance_meters <= filters.radiusMeters!
    );
  }

  if (filters.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    hydrated = hydrated.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.district.toLowerCase().includes(q) ||
        s.upazila.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q) ||
        (s.description && s.description.toLowerCase().includes(q))
    );
  }

  if (filters.district && filters.district.trim()) {
    const d = filters.district.trim().toLowerCase();
    hydrated = hydrated.filter((s) => s.district.toLowerCase() === d);
  }

  if (filters.teaType) {
    hydrated = hydrated.filter((s) => s.tea_types.includes(filters.teaType!));
  }

  if (filters.maxPrice !== undefined && filters.maxPrice !== null) {
    hydrated = hydrated.filter((s) => s.tea_price !== null && s.tea_price <= filters.maxPrice!);
  }

  if (filters.minRating !== undefined && filters.minRating !== null) {
    hydrated = hydrated.filter((s) => s.avg_rating >= filters.minRating!);
  }

  hydrated.sort((a, b) => {
    switch (sortBy) {
      case "nearest":
        return (a.distance_meters ?? Number.MAX_SAFE_INTEGER) - (b.distance_meters ?? Number.MAX_SAFE_INTEGER);
      case "lowest_price":
        return (a.tea_price ?? 999999) - (b.tea_price ?? 999999);
      case "recently_added":
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      case "best_taste":
        return b.rating_breakdown.taste - a.rating_breakdown.taste;
      case "cleanest":
        return b.rating_breakdown.cleanliness - a.rating_breakdown.cleanliness;
      case "highest_rated":
      default:
        if (b.weighted_rating !== a.weighted_rating) {
          return b.weighted_rating - a.weighted_rating;
        }
        return b.review_count - a.review_count;
    }
  });

  return hydrated.slice(offset, offset + limit);
}

export async function getStallById(
  id: string,
  userLat?: number | null,
  userLng?: number | null
): Promise<TeaStallDetail | null> {
  const supabase = getPublicSupabaseClient() ?? getAdminSupabaseClient();

  if (supabase && hasServerSupabaseConfig()) {
    const { data: stall, error } = await supabase
      .from("tea_stalls")
      .select("*")
      .eq("id", id)
      .eq("status", "approved")
      .maybeSingle();

    if (error || !stall) return null;

    const [{ data: reviews }, { data: photos }] = await Promise.all([
      supabase
        .from("reviews")
        .select("*")
        .eq("tea_stall_id", id)
        .order("created_at", { ascending: false }),
      supabase
        .from("photos")
        .select("*")
        .eq("tea_stall_id", id)
        .order("created_at", { ascending: false }),
    ]);

    const typedReviews: TeaStallReview[] = (reviews ?? []).map((r) => ({
      id: r.id,
      tea_stall_id: r.tea_stall_id,
      taste_rating: r.taste_rating,
      price_rating: r.price_rating,
      environment_rating: r.environment_rating,
      cleanliness_rating: r.cleanliness_rating,
      service_rating: r.service_rating,
      overall_rating: calculateReviewOverall(r),
      review_text: r.review_text,
      created_at: r.created_at,
    }));

    const summary = summarizeReviews(typedReviews);
    const distance_meters =
      userLat != null && userLng != null
        ? haversineDistanceMeters(userLat, userLng, Number(stall.latitude), Number(stall.longitude))
        : undefined;

    return {
      id: stall.id,
      name: stall.name,
      description: stall.description,
      district: stall.district,
      upazila: stall.upazila,
      address: stall.address,
      latitude: Number(stall.latitude),
      longitude: Number(stall.longitude),
      tea_price: stall.tea_price,
      tea_types: (stall.tea_types ?? []) as TeaType[],
      status: stall.status as StallStatus,
      created_at: stall.created_at,
      updated_at: stall.updated_at,
      avg_rating: summary.avg_rating,
      weighted_rating: summary.weighted_rating,
      review_count: summary.review_count,
      rating_breakdown: summary.rating_breakdown,
      photos: (photos ?? []) as TeaStallPhoto[],
      reviews: typedReviews,
      distance_meters,
    };
  }

  const db = await readLocalStore();
  const stall = db.tea_stalls.find((s) => s.id === id && s.status === "approved");
  if (!stall) return null;

  const reviews = db.reviews
    .filter((r) => r.tea_stall_id === id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const hydrated = hydrateLocalStall(stall, db.reviews, db.photos, DEFAULT_GLOBAL_MEAN, userLat, userLng);
  return {
    ...hydrated,
    reviews,
  };
}

export async function getPlatformStats(): Promise<PlatformStats> {
  const supabase = getPublicSupabaseClient() ?? getAdminSupabaseClient();

  if (supabase && hasServerSupabaseConfig()) {
    const { data, error } = await supabase.rpc("get_platform_stats");
    if (!error && Array.isArray(data) && data[0]) {
      const row = data[0];
      return {
        total_stalls: Number(row.total_stalls ?? 0),
        total_contributions: Number(row.total_contributions ?? 0),
        districts_covered: Number(row.districts_covered ?? 0),
        total_ratings: Number(row.total_ratings ?? 0),
        backend_mode: "supabase",
      };
    }
  }

  const db = await readLocalStore();
  const approved = db.tea_stalls.filter((s) => s.status === "approved");
  const approvedIds = new Set(approved.map((s) => s.id));
  const districts = new Set(approved.map((s) => s.district.trim().toLowerCase()));

  return {
    total_stalls: approved.length,
    total_contributions: db.contributions.length,
    districts_covered: districts.size,
    total_ratings: db.reviews.filter((r) => approvedIds.has(r.tea_stall_id)).length,
    backend_mode: "local_dev",
  };
}

export class DuplicateStallError extends Error {
  existingStallId: string;
  existingStallName: string;

  constructor(existingStallId: string, existingStallName: string) {
    super(`Possible duplicate stall found near this location: ${existingStallName}`);
    this.name = "DuplicateStallError";
    this.existingStallId = existingStallId;
    this.existingStallName = existingStallName;
  }
}

export async function createStallSubmission(
  input: CreateStallInput,
  photo?: { buffer: Buffer; mimeType: string; originalName: string } | null
): Promise<{ id: string; status: StallStatus }> {
  const policy = getModerationPolicy();
  const initialStatus: StallStatus = policy === "auto_approve" ? "approved" : "pending";
  const admin = getAdminSupabaseClient();

  const hasFullRating =
    input.taste_rating != null &&
    input.price_rating != null &&
    input.environment_rating != null &&
    input.cleanliness_rating != null &&
    input.service_rating != null;

  if (admin && hasServerSupabaseConfig()) {
    // 1. Duplicate detection via PostGIS ST_DWithin
    const { data: nearby } = await admin.rpc("find_nearby_stalls_for_dedup", {
      target_lat: input.latitude,
      target_lng: input.longitude,
      radius_meters: 120,
    });

    if (Array.isArray(nearby)) {
      for (const candidate of nearby) {
        const dist = Number(candidate.distance_meters ?? 999);
        const sim = nameSimilarity(input.name, candidate.name ?? "");
        if (dist <= 20 || (dist <= 120 && sim >= 0.65)) {
          throw new DuplicateStallError(candidate.id, candidate.name);
        }
      }
    }

    // 2. Insert tea stall
    const { data: insertedStall, error: stallErr } = await admin
      .from("tea_stalls")
      .insert({
        name: input.name,
        district: input.district,
        upazila: input.upazila,
        address: input.address,
        description: input.description,
        latitude: input.latitude,
        longitude: input.longitude,
        tea_price: input.tea_price,
        tea_types: input.tea_types,
        status: initialStatus,
      })
      .select("id, status")
      .single();

    if (stallErr || !insertedStall) {
      throw new Error(stallErr?.message || "Failed to save tea stall");
    }

    const stallId = insertedStall.id as string;

    // 3. Contribution audit record
    await admin.from("contributions").insert({
      tea_stall_id: stallId,
      submission_status: initialStatus === "approved" ? "approved" : "pending",
    });

    // 4. Optional initial review
    if (hasFullRating) {
      await admin.from("reviews").insert({
        tea_stall_id: stallId,
        taste_rating: input.taste_rating!,
        price_rating: input.price_rating!,
        environment_rating: input.environment_rating!,
        cleanliness_rating: input.cleanliness_rating!,
        service_rating: input.service_rating!,
        review_text: input.review_text ?? null,
      });
    }

    // 5. Optional photo upload to Supabase Storage
    if (photo) {
      const ext =
        photo.mimeType === "image/png"
          ? "png"
          : photo.mimeType === "image/webp"
            ? "webp"
            : "jpg";
      const filePath = `${stallId}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadErr } = await admin.storage
        .from("stall-photos")
        .upload(filePath, photo.buffer, {
          contentType: photo.mimeType,
          upsert: false,
        });

      if (!uploadErr) {
        const { data: pubUrl } = admin.storage.from("stall-photos").getPublicUrl(filePath);
        if (pubUrl?.publicUrl) {
          await admin.from("photos").insert({
            tea_stall_id: stallId,
            image_url: pubUrl.publicUrl,
          });
        }
      }
    }

    return { id: stallId, status: initialStatus };
  }

  // Local dev fallback
  const db = await readLocalStore();
  for (const existing of db.tea_stalls) {
    if (existing.status === "rejected") continue;
    const dist = haversineDistanceMeters(
      input.latitude,
      input.longitude,
      existing.latitude,
      existing.longitude
    );
    const sim = nameSimilarity(input.name, existing.name);
    if (dist <= 20 || (dist <= 120 && sim >= 0.65)) {
      throw new DuplicateStallError(existing.id, existing.name);
    }
  }

  const now = new Date().toISOString();
  const stallId = crypto.randomUUID();
  db.tea_stalls.push({
    id: stallId,
    name: input.name,
    description: input.description,
    district: input.district,
    upazila: input.upazila,
    address: input.address,
    latitude: input.latitude,
    longitude: input.longitude,
    tea_price: input.tea_price,
    tea_types: input.tea_types,
    status: initialStatus,
    created_at: now,
    updated_at: now,
  });

  db.contributions.push({
    id: crypto.randomUUID(),
    tea_stall_id: stallId,
    submission_status: initialStatus === "approved" ? "approved" : "pending",
    submitted_at: now,
  });

  if (hasFullRating) {
    const ratings = {
      taste_rating: input.taste_rating!,
      price_rating: input.price_rating!,
      environment_rating: input.environment_rating!,
      cleanliness_rating: input.cleanliness_rating!,
      service_rating: input.service_rating!,
    };
    db.reviews.push({
      id: crypto.randomUUID(),
      tea_stall_id: stallId,
      ...ratings,
      overall_rating: calculateReviewOverall(ratings),
      review_text: input.review_text ?? null,
      created_at: now,
    });
  }

  if (photo) {
    const ext =
      photo.mimeType === "image/png"
        ? "png"
        : photo.mimeType === "image/webp"
          ? "webp"
          : "jpg";
    const imageUrl = await saveLocalUpload(`${stallId}-${crypto.randomUUID()}.${ext}`, photo.buffer);
    db.photos.push({
      id: crypto.randomUUID(),
      tea_stall_id: stallId,
      image_url: imageUrl,
      created_at: now,
    });
  }

  await writeLocalStore(db);
  return { id: stallId, status: initialStatus };
}

export async function createReviewForStall(
  stallId: string,
  input: CreateReviewInput
): Promise<TeaStallReview> {
  const admin = getAdminSupabaseClient();

  if (admin && hasServerSupabaseConfig()) {
    const { data: stall } = await admin
      .from("tea_stalls")
      .select("id, status")
      .eq("id", stallId)
      .eq("status", "approved")
      .maybeSingle();

    if (!stall) {
      throw new Error("Tea stall not found or not yet approved.");
    }

    const { data, error } = await admin
      .from("reviews")
      .insert({
        tea_stall_id: stallId,
        taste_rating: input.taste_rating,
        price_rating: input.price_rating,
        environment_rating: input.environment_rating,
        cleanliness_rating: input.cleanliness_rating,
        service_rating: input.service_rating,
        review_text: input.review_text,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(error?.message || "Failed to save review");
    }

    return {
      id: data.id,
      tea_stall_id: data.tea_stall_id,
      taste_rating: data.taste_rating,
      price_rating: data.price_rating,
      environment_rating: data.environment_rating,
      cleanliness_rating: data.cleanliness_rating,
      service_rating: data.service_rating,
      overall_rating: calculateReviewOverall(data),
      review_text: data.review_text,
      created_at: data.created_at,
    };
  }

  const db = await readLocalStore();
  const stall = db.tea_stalls.find((s) => s.id === stallId && s.status === "approved");
  if (!stall) {
    throw new Error("Tea stall not found or not yet approved.");
  }

  const review: TeaStallReview = {
    id: crypto.randomUUID(),
    tea_stall_id: stallId,
    taste_rating: input.taste_rating,
    price_rating: input.price_rating,
    environment_rating: input.environment_rating,
    cleanliness_rating: input.cleanliness_rating,
    service_rating: input.service_rating,
    overall_rating: calculateReviewOverall(input),
    review_text: input.review_text,
    created_at: new Date().toISOString(),
  };

  db.reviews.push(review);
  await writeLocalStore(db);
  return review;
}

export async function createReportForStall(
  stallId: string,
  reason: ReportReason,
  description: string | null
): Promise<{ id: string }> {
  const admin = getAdminSupabaseClient();

  if (admin && hasServerSupabaseConfig()) {
    const { data: stall } = await admin
      .from("tea_stalls")
      .select("id")
      .eq("id", stallId)
      .maybeSingle();

    if (!stall) throw new Error("Tea stall not found.");

    const { data, error } = await admin
      .from("reports")
      .insert({
        tea_stall_id: stallId,
        report_reason: reason,
        description,
      })
      .select("id")
      .single();

    if (error || !data) throw new Error(error?.message || "Failed to submit report");
    return { id: data.id };
  }

  const db = await readLocalStore();
  const stall = db.tea_stalls.find((s) => s.id === stallId);
  if (!stall) throw new Error("Tea stall not found.");

  const id = crypto.randomUUID();
  db.reports.push({
    id,
    tea_stall_id: stallId,
    report_reason: reason,
    description,
    status: "open",
    created_at: new Date().toISOString(),
  });
  await writeLocalStore(db);
  return { id };
}

export async function listModerationItems() {
  const admin = getAdminSupabaseClient();
  if (admin && hasServerSupabaseConfig()) {
    const [{ data: pendingStalls }, { data: openReports }] = await Promise.all([
      admin
        .from("tea_stalls")
        .select("*")
        .eq("status", "pending")
        .order("created_at", { ascending: true })
        .limit(50),
      admin
        .from("reports")
        .select("*")
        .eq("status", "open")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);
    return {
      pending_stalls: pendingStalls ?? [],
      open_reports: openReports ?? [],
    };
  }

  const db = await readLocalStore();
  return {
    pending_stalls: db.tea_stalls.filter((s) => s.status === "pending"),
    open_reports: db.reports.filter((r) => r.status === "open"),
  };
}

export async function moderateStallStatus(
  stallId: string,
  status: "approved" | "rejected" | "closed"
): Promise<boolean> {
  const admin = getAdminSupabaseClient();
  if (admin && hasServerSupabaseConfig()) {
    const { error } = await admin
      .from("tea_stalls")
      .update({ status })
      .eq("id", stallId);

    if (error) return false;
    if (status === "approved" || status === "rejected") {
      await admin
        .from("contributions")
        .update({ submission_status: status })
        .eq("tea_stall_id", stallId);
    }
    return true;
  }

  const db = await readLocalStore();
  const stall = db.tea_stalls.find((s) => s.id === stallId);
  if (!stall) return false;
  stall.status = status;
  stall.updated_at = new Date().toISOString();
  const contrib = db.contributions.find((c) => c.tea_stall_id === stallId);
  if (contrib && (status === "approved" || status === "rejected")) {
    contrib.submission_status = status;
  }
  await writeLocalStore(db);
  return true;
}

export async function resolveReportStatus(
  reportId: string,
  status: "reviewed" | "resolved" | "dismissed"
): Promise<boolean> {
  const admin = getAdminSupabaseClient();
  if (admin && hasServerSupabaseConfig()) {
    const { error } = await admin
      .from("reports")
      .update({ status })
      .eq("id", reportId);
    return !error;
  }

  const db = await readLocalStore();
  const report = db.reports.find((r) => r.id === reportId);
  if (!report) return false;
  report.status = status;
  await writeLocalStore(db);
  return true;
}
