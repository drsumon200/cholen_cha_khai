import { NextRequest, NextResponse } from "next/server";
import {
  checkReviewSubmissionGuard,
  CLIENT_COOKIE_NAME,
  getActorIdentifiers,
  recordReviewSubmissionEvent,
} from "@/lib/rate-limit";
import { createReviewForStall } from "@/lib/stalls-service";
import { createReviewSchema } from "@/lib/validation";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const cookieToken = request.cookies.get(CLIENT_COOKIE_NAME)?.value ?? null;
    const actor = getActorIdentifiers(request.headers, cookieToken);

    const body = (await request.json()) as unknown;
    const parsed = createReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid review input.", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const guard = await checkReviewSubmissionGuard({
      stallId: id,
      actorHashes: actor.actorHashes,
      reviewText: parsed.data.review_text,
    });

    if (!guard.allowed) {
      const res = NextResponse.json(
        {
          error: guard.message || "Too many reviews submitted recently. Please try again later.",
          code: guard.code,
          retryAfterSeconds: guard.retryAfterSeconds,
        },
        { status: 429, headers: { "Retry-After": String(guard.retryAfterSeconds) } }
      );
      if (actor.newCookieToken) {
        res.cookies.set(CLIENT_COOKIE_NAME, actor.newCookieToken, {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24 * 365,
        });
      }
      return res;
    }

    const review = await createReviewForStall(id, {
      taste_rating: parsed.data.taste_rating,
      price_rating: parsed.data.price_rating,
      environment_rating: parsed.data.environment_rating,
      cleanliness_rating: parsed.data.cleanliness_rating,
      service_rating: parsed.data.service_rating,
      review_text: parsed.data.review_text,
    });

    await recordReviewSubmissionEvent({
      stallId: id,
      actorHashes: actor.actorHashes,
      reviewText: parsed.data.review_text,
    });

    const res = NextResponse.json({ review }, { status: 201 });
    if (actor.newCookieToken) {
      res.cookies.set(CLIENT_COOKIE_NAME, actor.newCookieToken, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }
    return res;
  } catch (err) {
    console.error("POST /api/stalls/[id]/reviews error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not save review." },
      { status: 400 }
    );
  }
}
