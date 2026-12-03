import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  listModerationItems,
  moderateStallStatus,
  resolveReportStatus,
} from "@/lib/stalls-service";

function isAuthorized(request: NextRequest): boolean {
  const configuredToken = process.env.ADMIN_MODERATION_TOKEN?.trim();
  if (!configuredToken) return false;
  const provided = request.headers.get("x-admin-token")?.trim() || "";
  if (provided.length !== configuredToken.length) return false;
  return crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(configuredToken));
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const items = await listModerationItems();
  return NextResponse.json(items);
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as {
    stallId?: string;
    status?: "approved" | "rejected" | "closed";
    reportId?: string;
    reportStatus?: "reviewed" | "resolved" | "dismissed";
  };

  if (body.reportId && body.reportStatus) {
    if (!["reviewed", "resolved", "dismissed"].includes(body.reportStatus)) {
      return NextResponse.json({ error: "Invalid reportStatus." }, { status: 400 });
    }
    const ok = await resolveReportStatus(body.reportId, body.reportStatus);
    if (!ok) {
      return NextResponse.json({ error: "Report not found or update failed." }, { status: 404 });
    }
    return NextResponse.json({
      success: true,
      reportId: body.reportId,
      reportStatus: body.reportStatus,
    });
  }

  if (
    !body.stallId ||
    !body.status ||
    !["approved", "rejected", "closed"].includes(body.status)
  ) {
    return NextResponse.json(
      { error: "stallId and valid status (approved|rejected|closed) are required." },
      { status: 400 }
    );
  }

  const ok = await moderateStallStatus(body.stallId, body.status);
  if (!ok) {
    return NextResponse.json({ error: "Stall not found or update failed." }, { status: 404 });
  }

  return NextResponse.json({ success: true, stallId: body.stallId, status: body.status });
}
