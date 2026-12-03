import { NextRequest, NextResponse } from "next/server";
import { parseCoordinates } from "@/lib/geo";
import { checkRateLimit, getClientIpFromHeaders, hashClientIdentifier } from "@/lib/rate-limit";

const ALLOWED_SHORT_HOSTS = new Set(["maps.app.goo.gl", "goo.gl"]);

export async function POST(request: NextRequest) {
  try {
    const ipHash = hashClientIdentifier(getClientIpFromHeaders(request.headers));
    const rate = checkRateLimit({
      key: `resolve_url:${ipHash}`,
      maxRequests: 25,
      windowMs: 60 * 1000,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many URL resolution requests. Please wait a minute." },
        { status: 429 }
      );
    }

    const { url } = (await request.json()) as { url?: string };
    if (!url || typeof url !== "string") {
      return NextResponse.json({ error: "URL is required." }, { status: 400 });
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url.trim());
    } catch {
      return NextResponse.json({ error: "Invalid URL format." }, { status: 400 });
    }

    if (parsedUrl.protocol !== "https:" || !ALLOWED_SHORT_HOSTS.has(parsedUrl.hostname)) {
      return NextResponse.json(
        { error: "Only official Google Maps short URLs can be resolved." },
        { status: 400 }
      );
    }

    const response = await fetch(parsedUrl.toString(), {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent": "CholenChaKhai/1.0 (+https://github.com/drsumon200/cholen_cha_khai)",
      },
    });

    const resolvedUrl = response.url;
    const coordResult = parseCoordinates(resolvedUrl);

    return NextResponse.json({
      resolvedUrl,
      parsed: coordResult,
    });
  } catch (err) {
    console.error("POST /api/resolve-map-url error:", err);
    return NextResponse.json(
      { error: "Could not resolve short Google Maps link. Please paste the full URL or coordinates." },
      { status: 502 }
    );
  }
}
