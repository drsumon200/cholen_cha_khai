import { NextRequest, NextResponse } from "next/server";
import { getStallById } from "@/lib/stalls-service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const sp = request.nextUrl.searchParams;
    const lat = sp.get("lat") ? Number(sp.get("lat")) : null;
    const lng = sp.get("lng") ? Number(sp.get("lng")) : null;

    const stall = await getStallById(
      id,
      Number.isFinite(lat) ? lat : null,
      Number.isFinite(lng) ? lng : null
    );

    if (!stall) {
      return NextResponse.json({ error: "Tea stall not found." }, { status: 404 });
    }

    return NextResponse.json({ stall });
  } catch (err) {
    console.error("GET /api/stalls/[id] error:", err);
    return NextResponse.json({ error: "Failed to load tea stall." }, { status: 500 });
  }
}
