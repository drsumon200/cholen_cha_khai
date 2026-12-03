import crypto from "crypto";

interface BucketEntry {
  timestamps: number[];
}

const store = new Map<string, BucketEntry>();

export function hashClientIdentifier(rawIp: string): string {
  const secret = process.env.RATE_LIMIT_SECRET || "cholen-cha-khai-default-salt";
  return crypto.createHmac("sha256", secret).update(rawIp).digest("hex").slice(0, 24);
}

export function getClientIpFromHeaders(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return headers.get("x-real-ip")?.trim() || "127.0.0.1";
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
