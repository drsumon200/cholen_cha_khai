import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIpFromHeaders, hashClientIdentifier } from "@/lib/rate-limit";
import { createReportForStall } from "@/lib/stalls-service";
import { createReportSchema } from "@/lib/validation";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const ipHash = hashClientIdentifier(getClientIpFromHeaders(request.headers));
    const rate = checkRateLimit({
      key: `create_report:${ipHash}`,
      maxRequests: 10,
      windowMs: 60 * 60 * 1000,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many reports submitted recently. Please try again later." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const body = (await request.json()) as unknown;
    const parsed = createReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid report submission.", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await createReportForStall(
      id,
      parsed.data.report_reason,
      parsed.data.description
    );

    return NextResponse.json({ id: result.id }, { status: 201 });
  } catch (err) {
    console.error("POST /api/stalls/[id]/reports error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not submit report." },
      { status: 400 }
    );
  }
}
