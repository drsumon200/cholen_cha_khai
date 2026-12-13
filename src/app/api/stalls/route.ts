import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIpFromHeaders, hashClientIdentifier } from "@/lib/rate-limit";
import {
  createStallSubmission,
  DuplicateStallError,
  listStalls,
} from "@/lib/stalls-service";
import { createStallSchema, VALID_TEA_TYPES } from "@/lib/validation";
import { SortOption, SourceFilter, TeaType } from "@/types/tea-stall";

const MAX_IMAGE_BYTES = 1024 * 1024; // 1 MB max after client-side compression
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const lat = sp.get("lat") ? Number(sp.get("lat")) : null;
    const lng = sp.get("lng") ? Number(sp.get("lng")) : null;
    const radiusMeters = sp.get("radius") ? Number(sp.get("radius")) : null;
    const search = sp.get("q");
    const division = sp.get("division");
    const district = sp.get("district");
    const rawTeaType = sp.get("teaType");
    const teaType =
      rawTeaType && VALID_TEA_TYPES.includes(rawTeaType as TeaType)
        ? (rawTeaType as TeaType)
        : null;
    const maxPrice = sp.get("maxPrice") ? Number(sp.get("maxPrice")) : null;
    const minRating = sp.get("minRating") ? Number(sp.get("minRating")) : null;
    const sortBy = (sp.get("sort") as SortOption) || "highest_rated";
    const rawSource = sp.get("source");
    const source: SourceFilter =
      rawSource === "public" || rawSource === "google_maps" ? rawSource : "all";
    const limit = sp.get("limit") ? Number(sp.get("limit")) : 24;
    const offset = sp.get("offset") ? Number(sp.get("offset")) : 0;

    const stalls = await listStalls({
      lat: Number.isFinite(lat) ? lat : null,
      lng: Number.isFinite(lng) ? lng : null,
      radiusMeters: Number.isFinite(radiusMeters) ? radiusMeters : null,
      search,
      division,
      district,
      teaType,
      maxPrice: Number.isFinite(maxPrice) ? maxPrice : null,
      minRating: Number.isFinite(minRating) ? minRating : null,
      sortBy,
      source,
      limit: Number.isFinite(limit) ? limit : 24,
      offset: Number.isFinite(offset) ? offset : 0,
    });

    return NextResponse.json({ stalls });
  } catch (err) {
    console.error("GET /api/stalls error:", err);
    return NextResponse.json(
      { error: "Failed to fetch tea stalls." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const ipHash = hashClientIdentifier(getClientIpFromHeaders(request.headers));
    const rate = checkRateLimit({
      key: `create_stall:${ipHash}`,
      maxRequests: 6,
      windowMs: 60 * 60 * 1000, // 6 submissions per hour
    });

    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: "Too many submissions from your connection. Please try again later.",
          retryAfterSeconds: rate.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const contentType = request.headers.get("content-type") || "";
    let rawBody: Record<string, unknown> = {};
    let photoFile: { buffer: Buffer; mimeType: string; originalName: string } | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const payloadStr = formData.get("payload");
      if (typeof payloadStr === "string") {
        rawBody = JSON.parse(payloadStr) as Record<string, unknown>;
      } else {
        rawBody = {
          name: formData.get("name"),
          district: formData.get("district"),
          upazila: formData.get("upazila"),
          address: formData.get("address"),
          description: formData.get("description"),
          latitude: Number(formData.get("latitude")),
          longitude: Number(formData.get("longitude")),
          tea_price: formData.get("tea_price") ? Number(formData.get("tea_price")) : null,
          tea_types: formData.getAll("tea_types"),
          website: formData.get("website") || "",
        };
      }

      const file = formData.get("photo");
      if (file instanceof File && file.size > 0) {
        if (file.size > MAX_IMAGE_BYTES) {
          return NextResponse.json(
            { error: "Photo exceeds the 1 MB compressed size limit." },
            { status: 400 }
          );
        }
        if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
          return NextResponse.json(
            { error: "Only JPG, PNG, and WebP photos are supported." },
            { status: 400 }
          );
        }
        const arrayBuffer = await file.arrayBuffer();
        photoFile = {
          buffer: Buffer.from(arrayBuffer),
          mimeType: file.type,
          originalName: file.name,
        };
      }
    } else {
      rawBody = (await request.json()) as Record<string, unknown>;
    }

    const parsed = createStallSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed.",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const result = await createStallSubmission(
      {
        ...parsed.data,
        tea_price: parsed.data.tea_price ?? null,
      },
      photoFile
    );
    return NextResponse.json(
      {
        id: result.id,
        status: result.status,
        message:
          result.status === "approved"
            ? "Tea stall published successfully."
            : "Tea stall submitted for moderation review.",
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof DuplicateStallError) {
      return NextResponse.json(
        {
          error: "A similar tea stall already exists very close to this location.",
          code: "DUPLICATE_STALL",
          existingStallId: err.existingStallId,
          existingStallName: err.existingStallName,
        },
        { status: 409 }
      );
    }
    console.error("POST /api/stalls error:", err);
    return NextResponse.json(
      { error: "Could not save tea stall. Please try again." },
      { status: 500 }
    );
  }
}
