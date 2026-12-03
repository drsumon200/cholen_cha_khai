import { NextResponse } from "next/server";
import { getPlatformStats } from "@/lib/stalls-service";

export async function GET() {
  try {
    const stats = await getPlatformStats();
    return NextResponse.json({ stats });
  } catch (err) {
    console.error("GET /api/stats error:", err);
    return NextResponse.json(
      { error: "Failed to load platform stats." },
      { status: 500 }
    );
  }
}
