import crypto from "crypto";
import {
  DISTRICT_DIRECTORY_STALL_MAP,
  DISTRICT_DIRECTORY_STALLS,
} from "@/data/bangladesh-district-stalls";
import {
  GOOGLE_MAPS_STALL_MAP,
  GOOGLE_MAPS_STALLS,
  toHydratedGoogleMapsStall,
} from "@/data/google-maps-stalls";
import { getDistrictsByDivision } from "@/lib/bangladesh-locations";
import { D1DatabaseBinding, getCloudflareD1 } from "@/lib/d1";
import { haversineDistanceMeters, nameSimilarity } from "@/lib/geo";
import {
  LocalDatabaseSchema,
  readLocalStore,
  saveLocalUpload,
  StoredContributionRecord,
  StoredReportRecord,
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
  SourceFilter,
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
  division?: string | null;
  district?: string | null;
  teaType?: TeaType | null;
  maxPrice?: number | null;
  minRating?: number | null;
  sortBy?: SortOption;
  source?: SourceFilter;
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

async function readD1Store(d1: D1DatabaseBinding): Promise<LocalDatabaseSchema> {
  const [stallsRes, reviewsRes, photosRes, reportsRes, contribsRes] = await Promise.all([
    d1.prepare("SELECT * FROM tea_stalls").all<Record<string, unknown>>(),
    d1.prepare("SELECT * FROM reviews").all<TeaStallReview>(),
    d1.prepare("SELECT * FROM photos").all<TeaStallPhoto>(),
    d1.prepare("SELECT * FROM reports").all<StoredReportRecord>(),
    d1.prepare("SELECT * FROM contributions").all<StoredContributionRecord>(),
  ]);

  const tea_stalls: StoredStallRecord[] = (stallsRes.results ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name),
    description: row.description ? String(row.description) : null,
    district: String(row.district),
    upazila: String(row.upazila),
    address: String(row.address),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    tea_price: row.tea_price !== null && row.tea_price !== undefined ? Number(row.tea_price) : null,
    tea_types: (() => {
      try {
        return JSON.parse(String(row.tea_types || "[]")) as TeaType[];
      } catch {
        return [];
      }
    })(),
    status: String(row.status) as StallStatus,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  }));

  return {
    tea_stalls,
    reviews: reviewsRes.results ?? [],
    photos: photosRes.results ?? [],
    reports: reportsRes.results ?? [],
    contributions: contribsRes.results ?? [],
  };
}

async function readActiveStore(): Promise<{
  db: LocalDatabaseSchema;
  mode: "cloudflare_d1" | "local_dev";
  d1: D1DatabaseBinding | null;
}> {
  const d1 = await getCloudflareD1();
  if (d1) {
    return { db: await readD1Store(d1), mode: "cloudflare_d1", d1 };
  }
  return { db: await readLocalStore(), mode: "local_dev", d1: null };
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

function attachSourceMetadata(stall: TeaStall): TeaStall {
  const gm = GOOGLE_MAPS_STALL_MAP.get(stall.id);
  if (gm) {
    return {
      ...stall,
      source: "google_maps",
      google_maps: gm.google_maps,
    };
  }
  if (DISTRICT_DIRECTORY_STALL_MAP.has(stall.id)) {
    return {
      ...stall,
      source: "directory",
      google_maps: null,
    };
  }
  return {
    ...stall,
    source: stall.source ?? "community",
    google_maps: stall.google_maps ?? null,
  };
}

function applyStallFiltersAndSort(
  stalls: TeaStall[],
  filters: StallQueryFilters,
  sortBy: SortOption
): TeaStall[] {
  const source = filters.source ?? "all";
  let result = stalls.map(attachSourceMetadata);

  if (source === "public") {
    result = result.filter((s) => s.source === "community" || s.review_count > 0);
  } else if (source === "google_maps") {
    result = result.filter((s) => s.google_maps != null || s.source === "directory");
  }

  if (filters.radiusMeters && filters.lat != null && filters.lng != null) {
    result = result.filter(
      (s) => s.distance_meters !== undefined && s.distance_meters <= filters.radiusMeters!
    );
  }

  if (filters.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    result = result.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.district.toLowerCase().includes(q) ||
        s.upazila.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q) ||
        (s.description && s.description.toLowerCase().includes(q))
    );
  }

  if (filters.division && filters.division.trim()) {
    const divDistricts = new Set(
      getDistrictsByDivision(filters.division).map((d) => d.nameBn.toLowerCase())
    );
    result = result.filter((s) => divDistricts.has(s.district.toLowerCase()));
  }

  if (filters.district && filters.district.trim()) {
    const d = filters.district.trim().toLowerCase();
    result = result.filter((s) => s.district.toLowerCase() === d);
  }

  if (filters.teaType) {
    result = result.filter((s) => s.tea_types.includes(filters.teaType!));
  }

  if (filters.maxPrice !== undefined && filters.maxPrice !== null) {
    result = result.filter((s) => s.tea_price !== null && s.tea_price <= filters.maxPrice!);
  }

  if (filters.minRating !== undefined && filters.minRating !== null) {
    result = result.filter((s) => {
      const effectiveRating =
        source === "google_maps"
          ? (s.google_maps?.rating ?? 0)
          : s.review_count > 0
            ? s.avg_rating
            : (s.google_maps?.rating ?? 0);
      return effectiveRating >= filters.minRating!;
    });
  }

  result.sort((a, b) => {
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
      default: {
        const scoreA =
          source === "google_maps"
            ? (a.google_maps?.rating ?? 0)
            : source === "public"
              ? a.weighted_rating
              : a.review_count > 0
                ? a.weighted_rating
                : (a.google_maps?.rating ?? 0) * 0.95;
        const scoreB =
          source === "google_maps"
            ? (b.google_maps?.rating ?? 0)
            : source === "public"
              ? b.weighted_rating
              : b.review_count > 0
                ? b.weighted_rating
                : (b.google_maps?.rating ?? 0) * 0.95;
        if (scoreB !== scoreA) {
          return scoreB - scoreA;
        }
        const countA = source === "google_maps" ? (a.google_maps?.review_count ?? 0) : a.review_count;
        const countB = source === "google_maps" ? (b.google_maps?.review_count ?? 0) : b.review_count;
        return countB - countA;
      }
    }
  });

  return result;
}

function mergeGoogleMapsStalls(
  dbStalls: TeaStall[],
  userLat?: number | null,
  userLng?: number | null
): TeaStall[] {
  const existingIds = new Set(dbStalls.map((s) => s.id));
  const merged = dbStalls.map(attachSourceMetadata);

  for (const gm of GOOGLE_MAPS_STALLS) {
    if (existingIds.has(gm.id)) continue;
    existingIds.add(gm.id);
    const distanceMeters =
      userLat !== undefined &&
      userLat !== null &&
      userLng !== undefined &&
      userLng !== null
        ? haversineDistanceMeters(userLat, userLng, gm.latitude, gm.longitude)
        : undefined;
    merged.push(toHydratedGoogleMapsStall(gm, distanceMeters));
  }

  for (const dir of DISTRICT_DIRECTORY_STALLS) {
    if (existingIds.has(dir.id)) continue;
    existingIds.add(dir.id);
    const distanceMeters =
      userLat !== undefined &&
      userLat !== null &&
      userLng !== undefined &&
      userLng !== null
        ? haversineDistanceMeters(userLat, userLng, dir.latitude, dir.longitude)
        : undefined;
    merged.push({ ...dir, distance_meters: distanceMeters });
  }

  return merged;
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
      const dbMapped: TeaStall[] = data.map((row) => ({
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
      const merged = mergeGoogleMapsStalls(dbMapped, filters.lat, filters.lng);
      return applyStallFiltersAndSort(merged, filters, sortBy).slice(offset, offset + limit);
    }
    if (error) {
      console.error("Supabase get_stalls_catalog error:", error.message);
    }
  }

  // Cloudflare D1 or local development store fallback when Supabase isn't configured
  const { db } = await readActiveStore();
  const approvedStalls = db.tea_stalls.filter((s) => s.status === "approved");
  const approvedIds = new Set(approvedStalls.map((s) => s.id));
  const approvedReviews = db.reviews.filter((r) => approvedIds.has(r.tea_stall_id));
  const globalMean =
    approvedReviews.length > 0
      ? approvedReviews.reduce((acc, r) => acc + r.overall_rating, 0) / approvedReviews.length
      : DEFAULT_GLOBAL_MEAN;

  const dbHydrated = approvedStalls.map((s) =>
    hydrateLocalStall(s, db.reviews, db.photos, globalMean, filters.lat, filters.lng)
  );
  const merged = mergeGoogleMapsStalls(dbHydrated, filters.lat, filters.lng);
  return applyStallFiltersAndSort(merged, filters, sortBy).slice(offset, offset + limit);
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

    if (error || !stall) {
      const gm = GOOGLE_MAPS_STALL_MAP.get(id);
      if (gm) {
        const dist =
          userLat != null && userLng != null
            ? haversineDistanceMeters(userLat, userLng, gm.latitude, gm.longitude)
            : undefined;
        return {
          ...toHydratedGoogleMapsStall(gm, dist),
          reviews: [],
        };
      }
      const dir = DISTRICT_DIRECTORY_STALL_MAP.get(id);
      if (!dir) return null;
      const dist =
        userLat != null && userLng != null
          ? haversineDistanceMeters(userLat, userLng, dir.latitude, dir.longitude)
          : undefined;
      return { ...dir, distance_meters: dist, reviews: [] };
    }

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
      ...attachSourceMetadata({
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
        distance_meters,
      }),
      reviews: typedReviews,
    };
  }

  const { db } = await readActiveStore();
  const stall = db.tea_stalls.find((s) => s.id === id && s.status === "approved");
  if (!stall) {
    const gm = GOOGLE_MAPS_STALL_MAP.get(id);
    if (gm) {
      const dist =
        userLat != null && userLng != null
          ? haversineDistanceMeters(userLat, userLng, gm.latitude, gm.longitude)
          : undefined;
      return {
        ...toHydratedGoogleMapsStall(gm, dist),
        reviews: [],
      };
    }
    const dir = DISTRICT_DIRECTORY_STALL_MAP.get(id);
    if (!dir) return null;
    const dist =
      userLat != null && userLng != null
        ? haversineDistanceMeters(userLat, userLng, dir.latitude, dir.longitude)
        : undefined;
    return { ...dir, distance_meters: dist, reviews: [] };
  }

  const reviews = db.reviews
    .filter((r) => r.tea_stall_id === id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const hydrated = attachSourceMetadata(
    hydrateLocalStall(stall, db.reviews, db.photos, DEFAULT_GLOBAL_MEAN, userLat, userLng)
  );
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

  const { db, mode } = await readActiveStore();
  const approved = db.tea_stalls.filter((s) => s.status === "approved");
  const approvedIds = new Set(approved.map((s) => s.id));
  const districts = new Set(approved.map((s) => s.district.trim().toLowerCase()));

  return {
    total_stalls: approved.length,
    total_contributions: db.contributions.length,
    districts_covered: districts.size,
    total_ratings: db.reviews.filter((r) => approvedIds.has(r.tea_stall_id)).length,
    backend_mode: mode,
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

  // Cloudflare D1 or Local dev fallback
  const { db, d1 } = await readActiveStore();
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
  const contribId = crypto.randomUUID();
  const contribStatus = initialStatus === "approved" ? "approved" : "pending";

  const initialReview = hasFullRating
    ? {
        id: crypto.randomUUID(),
        tea_stall_id: stallId,
        taste_rating: input.taste_rating!,
        price_rating: input.price_rating!,
        environment_rating: input.environment_rating!,
        cleanliness_rating: input.cleanliness_rating!,
        service_rating: input.service_rating!,
        overall_rating: calculateReviewOverall({
          taste_rating: input.taste_rating!,
          price_rating: input.price_rating!,
          environment_rating: input.environment_rating!,
          cleanliness_rating: input.cleanliness_rating!,
          service_rating: input.service_rating!,
        }),
        review_text: input.review_text ?? null,
        created_at: now,
      }
    : null;

  let photoUrl: string | null = null;
  if (photo) {
    if (d1) {
      // Store compact Data URI directly in D1 when no object storage is configured
      if (photo.buffer.byteLength <= 600_000) {
        photoUrl = `data:${photo.mimeType};base64,${photo.buffer.toString("base64")}`;
      }
    } else {
      const ext =
        photo.mimeType === "image/png"
          ? "png"
          : photo.mimeType === "image/webp"
            ? "webp"
            : "jpg";
      photoUrl = await saveLocalUpload(`${stallId}-${crypto.randomUUID()}.${ext}`, photo.buffer);
    }
  }

  if (d1) {
    await d1
      .prepare(
        `INSERT INTO tea_stalls (id, name, description, district, upazila, address, latitude, longitude, tea_price, tea_types, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        stallId,
        input.name,
        input.description,
        input.district,
        input.upazila,
        input.address,
        input.latitude,
        input.longitude,
        input.tea_price,
        JSON.stringify(input.tea_types),
        initialStatus,
        now,
        now
      )
      .run();

    await d1
      .prepare(
        `INSERT INTO contributions (id, tea_stall_id, submission_status, submitted_at)
         VALUES (?, ?, ?, ?)`
      )
      .bind(contribId, stallId, contribStatus, now)
      .run();

    if (initialReview) {
      await d1
        .prepare(
          `INSERT INTO reviews (id, tea_stall_id, taste_rating, price_rating, environment_rating, cleanliness_rating, service_rating, overall_rating, review_text, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          initialReview.id,
          stallId,
          initialReview.taste_rating,
          initialReview.price_rating,
          initialReview.environment_rating,
          initialReview.cleanliness_rating,
          initialReview.service_rating,
          initialReview.overall_rating,
          initialReview.review_text,
          now
        )
        .run();
    }

    if (photoUrl) {
      await d1
        .prepare(`INSERT INTO photos (id, tea_stall_id, image_url, created_at) VALUES (?, ?, ?, ?)`)
        .bind(crypto.randomUUID(), stallId, photoUrl, now)
        .run();
    }

    return { id: stallId, status: initialStatus };
  }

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
    id: contribId,
    tea_stall_id: stallId,
    submission_status: contribStatus,
    submitted_at: now,
  });

  if (initialReview) {
    db.reviews.push(initialReview);
  }

  if (photoUrl) {
    db.photos.push({
      id: crypto.randomUUID(),
      tea_stall_id: stallId,
      image_url: photoUrl,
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
  const gmStall = GOOGLE_MAPS_STALL_MAP.get(stallId) ?? DISTRICT_DIRECTORY_STALL_MAP.get(stallId);

  if (admin && hasServerSupabaseConfig()) {
    const { data: stall } = await admin
      .from("tea_stalls")
      .select("id, status")
      .eq("id", stallId)
      .eq("status", "approved")
      .maybeSingle();

    if (!stall) {
      if (gmStall) {
        await admin.from("tea_stalls").upsert({
          id: gmStall.id,
          name: gmStall.name,
          description: gmStall.description,
          district: gmStall.district,
          upazila: gmStall.upazila,
          address: gmStall.address,
          latitude: gmStall.latitude,
          longitude: gmStall.longitude,
          tea_price: gmStall.tea_price,
          tea_types: gmStall.tea_types,
          status: "approved",
        });
      } else {
        throw new Error("Tea stall not found or not yet approved.");
      }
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

  const { db, d1 } = await readActiveStore();
  let stall = db.tea_stalls.find((s) => s.id === stallId && s.status === "approved");
  if (!stall) {
    if (gmStall) {
      const now = new Date().toISOString();
      const inserted: StoredStallRecord = {
        id: gmStall.id,
        name: gmStall.name,
        description: gmStall.description,
        district: gmStall.district,
        upazila: gmStall.upazila,
        address: gmStall.address,
        latitude: gmStall.latitude,
        longitude: gmStall.longitude,
        tea_price: gmStall.tea_price,
        tea_types: gmStall.tea_types,
        status: "approved",
        created_at: now,
        updated_at: now,
      };
      if (d1) {
        await d1
          .prepare(
            `INSERT OR IGNORE INTO tea_stalls (id, name, description, district, upazila, address, latitude, longitude, tea_price, tea_types, status, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            inserted.id,
            inserted.name,
            inserted.description,
            inserted.district,
            inserted.upazila,
            inserted.address,
            inserted.latitude,
            inserted.longitude,
            inserted.tea_price,
            JSON.stringify(inserted.tea_types),
            inserted.status,
            inserted.created_at,
            inserted.updated_at
          )
          .run();
      } else {
        db.tea_stalls.push(inserted);
      }
      stall = inserted;
    } else {
      throw new Error("Tea stall not found or not yet approved.");
    }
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

  if (d1) {
    await d1
      .prepare(
        `INSERT INTO reviews (id, tea_stall_id, taste_rating, price_rating, environment_rating, cleanliness_rating, service_rating, overall_rating, review_text, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        review.id,
        review.tea_stall_id,
        review.taste_rating,
        review.price_rating,
        review.environment_rating,
        review.cleanliness_rating,
        review.service_rating,
        review.overall_rating,
        review.review_text,
        review.created_at
      )
      .run();
    return review;
  }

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

  const { db, d1 } = await readActiveStore();
  const stall = db.tea_stalls.find((s) => s.id === stallId);
  if (!stall) throw new Error("Tea stall not found.");

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  if (d1) {
    await d1
      .prepare(
        `INSERT INTO reports (id, tea_stall_id, report_reason, description, status, created_at)
         VALUES (?, ?, ?, ?, 'open', ?)`
      )
      .bind(id, stallId, reason, description, now)
      .run();
    return { id };
  }

  db.reports.push({
    id,
    tea_stall_id: stallId,
    report_reason: reason,
    description,
    status: "open",
    created_at: now,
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

  const { db } = await readActiveStore();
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

  const { db, d1 } = await readActiveStore();
  const stall = db.tea_stalls.find((s) => s.id === stallId);
  if (!stall) return false;
  const now = new Date().toISOString();

  if (d1) {
    await d1
      .prepare(`UPDATE tea_stalls SET status = ?, updated_at = ? WHERE id = ?`)
      .bind(status, now, stallId)
      .run();
    if (status === "approved" || status === "rejected") {
      await d1
        .prepare(`UPDATE contributions SET submission_status = ? WHERE tea_stall_id = ?`)
        .bind(status, stallId)
        .run();
    }
    return true;
  }

  stall.status = status;
  stall.updated_at = now;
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

  const { db, d1 } = await readActiveStore();
  const report = db.reports.find((r) => r.id === reportId);
  if (!report) return false;

  if (d1) {
    await d1
      .prepare(`UPDATE reports SET status = ? WHERE id = ?`)
      .bind(status, reportId)
      .run();
    return true;
  }

  report.status = status;
  await writeLocalStore(db);
  return true;
}
