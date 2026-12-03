import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIpFromHeaders, hashClientIdentifier } from "@/lib/rate-limit";
import { createReviewForStall } from "@/lib/stalls-service";
import { createReviewSchema } from "@/lib/validation";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const ipHash = hashClientIdentifier(getClientIpFromHeaders(request.headers));
    const rate = checkRateLimit({
      key: `create_review:${ipHash}`,
      maxRequests: 12,
      windowMs: 60 * 60 * 1000,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many reviews submitted recently. Please try again later." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const body = (await request.json()) as unknown;
    const parsed = createReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid review input.", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const review = await createReviewForStall(id, {
      taste_rating: parsed.data.taste_rating,
      price_rating: parsed.data.price_rating,
      environment_rating: parsed.data.environment_rating,
      cleanliness_rating: parsed.data.cleanliness_rating,
      service_rating: parsed.data.service_rating,
      review_text: parsed.data.review_text,
    });

    return NextResponse.json({ review }, { status: 201 });
  } catch (err) {
    console.error("POST /api/stalls/[id]/reviews error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not save review." },
      { status: 400 }
    );
  }
}
