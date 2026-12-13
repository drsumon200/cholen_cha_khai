import crypto from "crypto";
import { getCloudflareD1 } from "@/lib/d1";
import { readLocalStore, StoredRateLimitEvent, writeLocalStore } from "@/lib/local-store";
import { getAdminSupabaseClient, hasServerSupabaseConfig } from "@/lib/supabase";

interface BucketEntry {
  timestamps: number[];
}

const store = new Map<string, BucketEntry>();
const reviewEventsMemory: StoredRateLimitEvent[] = [];
let d1RateTableReady = false;

export const CLIENT_COOKIE_NAME = "cck_cid";
export const REVIEW_PER_STALL_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours per stall
export const REVIEW_MIN_COOLDOWN_MS = 60 * 1000; // 60 seconds between any two reviews
export const REVIEW_BURST_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
export const REVIEW_BURST_MAX = 2; // max 2 reviews in 10 minutes
export const REVIEW_HOURLY_WINDOW_MS = 60 * 60 * 1000; // 1 hour
export const REVIEW_HOURLY_MAX = 5; // max 5 reviews per hour

function getRateLimitSecret(): string {
  return process.env.RATE_LIMIT_SECRET || "cholen-cha-khai-default-salt";
}

export function hashClientIdentifier(rawIp: string): string {
  return crypto
    .createHmac("sha256", getRateLimitSecret())
    .update(rawIp)
    .digest("hex")
    .slice(0, 24);
}

export function hashReviewContent(reviewText: string | null | undefined): string | null {
  const normalized = reviewText?.trim().toLowerCase().replace(/\s+/g, " ");
  if (!normalized || normalized.length < 4) return null;
  return crypto
    .createHmac("sha256", getRateLimitSecret())
    .update(`review:${normalized}`)
    .digest("hex")
    .slice(0, 24);
}

export function getClientIpFromHeaders(headers: Headers): string {
  const cfIp = headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return headers.get("x-real-ip")?.trim() || "127.0.0.1";
}

export function createSignedClientToken(): string {
  const rawId = crypto.randomUUID();
  const sig = crypto
    .createHmac("sha256", getRateLimitSecret())
    .update(`cid:${rawId}`)
    .digest("hex")
    .slice(0, 16);
  return `${rawId}.${sig}`;
}

export function verifySignedClientToken(token: string | null | undefined): string | null {
  if (!token) return null;
  const dotIdx = token.lastIndexOf(".");
  if (dotIdx <= 0) return null;
  const rawId = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!rawId || !sig) return null;

  const expected = crypto
    .createHmac("sha256", getRateLimitSecret())
    .update(`cid:${rawId}`)
    .digest("hex")
    .slice(0, 16);

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  return rawId;
}

export function getActorIdentifiers(
  headers: Headers,
  cookieToken?: string | null
): {
  ipHash: string;
  clientHash: string | null;
  actorHashes: string[];
  newCookieToken: string | null;
} {
  const ipHash = hashClientIdentifier(getClientIpFromHeaders(headers));
  const verifiedCid = verifySignedClientToken(cookieToken);
  if (verifiedCid) {
    const clientHash = hashClientIdentifier(`cid:${verifiedCid}`);
    const actorHashes = clientHash === ipHash ? [ipHash] : [ipHash, clientHash];
    return { ipHash, clientHash, actorHashes, newCookieToken: null };
  }
  return {
    ipHash,
    clientHash: null,
    actorHashes: [ipHash],
    newCookieToken: createSignedClientToken(),
  };
}

export function checkRateLimit(params: {
  key: string;
  maxRequests: number;
  windowMs: number;
}): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  const windowStart = now - params.windowMs;

  const entry = store.get(params.key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts) => ts > windowStart);

  if (entry.timestamps.length >= params.maxRequests) {
    const oldest = entry.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + params.windowMs - now) / 1000));
    store.set(params.key, entry);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  entry.timestamps.push(now);
  store.set(params.key, entry);

  // Periodic lightweight cleanup to keep memory bounded
  if (store.size > 5000) {
    for (const [k, v] of store.entries()) {
      if (v.timestamps.every((ts) => ts <= windowStart)) {
        store.delete(k);
      }
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, params.maxRequests - entry.timestamps.length),
    retryAfterSeconds: 0,
  };
}

export type ReviewGuardCode =
  | "STALL_REVIEW_COOLDOWN"
  | "REVIEW_COOLDOWN"
  | "RATE_LIMITED"
  | "DUPLICATE_REVIEW";

export interface ReviewGuardResult {
  allowed: boolean;
  code?: ReviewGuardCode;
  message?: string;
  retryAfterSeconds: number;
}

export function evaluateReviewEvents(
  events: StoredRateLimitEvent[],
  stallId: string,
  contentHash: string | null,
  nowMs = Date.now()
): ReviewGuardResult {
  const cutoff24h = nowMs - REVIEW_PER_STALL_WINDOW_MS;
  const recent24h = events
    .map((e) => ({ ...e, ts: new Date(e.created_at).getTime() }))
    .filter((e) => Number.isFinite(e.ts) && e.ts > cutoff24h)
    .sort((a, b) => a.ts - b.ts);

  // 1. Per-stall limit: max 1 review per stall per 24 hours
  const sameStallEvents = recent24h.filter((e) => e.target_id === stallId);
  if (sameStallEvents.length > 0) {
    const latestSameStall = sameStallEvents[sameStallEvents.length - 1]!;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((latestSameStall.ts + REVIEW_PER_STALL_WINDOW_MS - nowMs) / 1000)
    );
    return {
      allowed: false,
      code: "STALL_REVIEW_COOLDOWN",
      message: "You have already reviewed this tea stall recently. Please try again later.",
      retryAfterSeconds,
    };
  }

  // 2. Duplicate text check on the same stall (safety net)
  if (contentHash) {
    const duplicate = recent24h.find(
      (e) => e.target_id === stallId && e.content_hash === contentHash
    );
    if (duplicate) {
      return {
        allowed: false,
        code: "DUPLICATE_REVIEW",
        message: "Duplicate review detected for this tea stall.",
        retryAfterSeconds: 3600,
      };
    }
  }

  // 3. Minimum cooldown between any two reviews (prevents back-to-back spam)
  const latestOverall = recent24h[recent24h.length - 1];
  if (latestOverall && nowMs - latestOverall.ts < REVIEW_MIN_COOLDOWN_MS) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((latestOverall.ts + REVIEW_MIN_COOLDOWN_MS - nowMs) / 1000)
    );
    return {
      allowed: false,
      code: "REVIEW_COOLDOWN",
      message: "Please wait a moment before submitting another review.",
      retryAfterSeconds,
    };
  }

  // 4. Short burst limit (max 2 reviews in 10 minutes)
  const burstWindowStart = nowMs - REVIEW_BURST_WINDOW_MS;
  const burstEvents = recent24h.filter((e) => e.ts > burstWindowStart);
  if (burstEvents.length >= REVIEW_BURST_MAX) {
    const oldestBurst = burstEvents[0]!;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldestBurst.ts + REVIEW_BURST_WINDOW_MS - nowMs) / 1000)
    );
    return {
      allowed: false,
      code: "RATE_LIMITED",
      message: "Too many reviews submitted in a short time. Please try again later.",
      retryAfterSeconds,
    };
  }

  // 5. Hourly limit (max 5 reviews per hour)
  const hourlyWindowStart = nowMs - REVIEW_HOURLY_WINDOW_MS;
  const hourlyEvents = recent24h.filter((e) => e.ts > hourlyWindowStart);
  if (hourlyEvents.length >= REVIEW_HOURLY_MAX) {
    const oldestHourly = hourlyEvents[0]!;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldestHourly.ts + REVIEW_HOURLY_WINDOW_MS - nowMs) / 1000)
    );
    return {
      allowed: false,
      code: "RATE_LIMITED",
      message: "Hourly review limit reached. Please try again later.",
      retryAfterSeconds,
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

async function ensureD1RateLimitTable(): Promise<void> {
  if (d1RateTableReady) return;
  const d1 = await getCloudflareD1();
  if (!d1) return;
  await d1
    .prepare(
      `CREATE TABLE IF NOT EXISTS rate_limit_events (
        id TEXT PRIMARY KEY,
        action TEXT NOT NULL,
        actor_hash TEXT NOT NULL,
        target_id TEXT,
        content_hash TEXT,
        created_at TEXT NOT NULL
      )`
    )
    .run();
  await d1
    .prepare(
      `CREATE INDEX IF NOT EXISTS idx_d1_rate_limit_lookup
       ON rate_limit_events(action, actor_hash, created_at)`
    )
    .run();
  d1RateTableReady = true;
}

async function fetchRecentReviewEvents(actorHashes: string[]): Promise<StoredRateLimitEvent[]> {
  const cutoffIso = new Date(Date.now() - REVIEW_PER_STALL_WINDOW_MS).toISOString();
  const actorSet = new Set(actorHashes);
  const memMatches = reviewEventsMemory.filter(
    (e) =>
      e.action === "create_review" &&
      actorSet.has(e.actor_hash) &&
      e.created_at > cutoffIso
  );

  // 1. Supabase
  const admin = getAdminSupabaseClient();
  if (admin && hasServerSupabaseConfig()) {
    try {
      const { data, error } = await admin
        .from("rate_limit_events")
        .select("id, action, actor_hash, target_id, content_hash, created_at")
        .eq("action", "create_review")
        .in("actor_hash", actorHashes)
        .gte("created_at", cutoffIso)
        .order("created_at", { ascending: true });

      if (!error && Array.isArray(data)) {
        return [...memMatches, ...(data as StoredRateLimitEvent[])];
      }
    } catch {
      // Fallback to in-memory if migration hasn't been applied
    }
    return memMatches;
  }

  // 2. Cloudflare D1
  const d1 = await getCloudflareD1();
  if (d1) {
    try {
      await ensureD1RateLimitTable();
      const placeholders = actorHashes.map(() => "?").join(", ");
      const res = await d1
        .prepare(
          `SELECT id, action, actor_hash, target_id, content_hash, created_at
           FROM rate_limit_events
           WHERE action = ? AND actor_hash IN (${placeholders}) AND created_at >= ?
           ORDER BY created_at ASC`
        )
        .bind("create_review", ...actorHashes, cutoffIso)
        .all<StoredRateLimitEvent>();
      return [...memMatches, ...(res.results ?? [])];
    } catch {
      return memMatches;
    }
  }

  // 3. Local Dev Store
  const db = await readLocalStore();
  const localMatches = (db.rate_limit_events ?? []).filter(
    (e) =>
      e.action === "create_review" &&
      actorSet.has(e.actor_hash) &&
      e.created_at > cutoffIso
  );
  return [...memMatches, ...localMatches];
}

export async function checkReviewSubmissionGuard(params: {
  stallId: string;
  actorHashes: string[];
  reviewText?: string | null;
}): Promise<ReviewGuardResult> {
  const contentHash = hashReviewContent(params.reviewText);
  const events = await fetchRecentReviewEvents(params.actorHashes);
  return evaluateReviewEvents(events, params.stallId, contentHash);
}

export async function recordReviewSubmissionEvent(params: {
  stallId: string;
  actorHashes: string[];
  reviewText?: string | null;
}): Promise<void> {
  const nowIso = new Date().toISOString();
  const cutoffIso = new Date(Date.now() - REVIEW_PER_STALL_WINDOW_MS).toISOString();
  const contentHash = hashReviewContent(params.reviewText);

  const newEvents: StoredRateLimitEvent[] = params.actorHashes.map((actorHash) => ({
    id: crypto.randomUUID(),
    action: "create_review",
    actor_hash: actorHash,
    target_id: params.stallId,
    content_hash: contentHash,
    created_at: nowIso,
  }));

  // Keep memory store bounded & up to date
  reviewEventsMemory.push(...newEvents);
  if (reviewEventsMemory.length > 5000) {
    const pruned = reviewEventsMemory.filter((e) => e.created_at > cutoffIso);
    reviewEventsMemory.length = 0;
    reviewEventsMemory.push(...pruned);
  }

  // 1. Supabase
  const admin = getAdminSupabaseClient();
  if (admin && hasServerSupabaseConfig()) {
    try {
      await admin.from("rate_limit_events").insert(
        newEvents.map((e) => ({
          action: e.action,
          actor_hash: e.actor_hash,
          target_id: e.target_id,
          content_hash: e.content_hash,
          created_at: e.created_at,
        }))
      );
    } catch {
      // Ignore if table not yet migrated
    }
    return;
  }

  // 2. Cloudflare D1
  const d1 = await getCloudflareD1();
  if (d1) {
    try {
      await ensureD1RateLimitTable();
      for (const ev of newEvents) {
        await d1
          .prepare(
            `INSERT INTO rate_limit_events (id, action, actor_hash, target_id, content_hash, created_at)
             VALUES (?, ?, ?, ?, ?, ?)`
          )
          .bind(ev.id, ev.action, ev.actor_hash, ev.target_id, ev.content_hash, ev.created_at)
          .run();
      }
    } catch {
      // Non-fatal
    }
    return;
  }

  // 3. Local Dev Store
  const db = await readLocalStore();
  const existing = (db.rate_limit_events ?? []).filter((e) => e.created_at > cutoffIso);
  db.rate_limit_events = [...existing, ...newEvents];
  await writeLocalStore(db);
}
