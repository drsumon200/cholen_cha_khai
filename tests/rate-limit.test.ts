import fs from "fs/promises";
import os from "os";
import path from "path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { StoredRateLimitEvent } from "@/lib/local-store";
import {
  checkReviewSubmissionGuard,
  createSignedClientToken,
  evaluateReviewEvents,
  getActorIdentifiers,
  getClientIpFromHeaders,
  hashReviewContent,
  recordReviewSubmissionEvent,
  REVIEW_BURST_WINDOW_MS,
  REVIEW_MIN_COOLDOWN_MS,
  REVIEW_PER_STALL_WINDOW_MS,
  verifySignedClientToken,
} from "@/lib/rate-limit";

let tempDir: string;

beforeAll(async () => {
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "cck-rl-test-"));
  process.env.LOCAL_DATA_DIR = tempDir;
});

afterAll(async () => {
  delete process.env.LOCAL_DATA_DIR;
  await fs.rm(tempDir, { recursive: true, force: true });
});

function makeEvent(
  targetId: string,
  tsMs: number,
  contentHash: string | null = null
): StoredRateLimitEvent {
  return {
    id: `ev-${targetId}-${tsMs}`,
    action: "create_review",
    actor_hash: "actor-1",
    target_id: targetId,
    content_hash: contentHash,
    created_at: new Date(tsMs).toISOString(),
  };
}

describe("Anti-spam & review rate limiting", () => {
  it("blocks consecutive reviews on the same stall within 24 hours", () => {
    const now = Date.now();
    const events = [makeEvent("stall-a", now - 5 * 60 * 1000)];

    const result = evaluateReviewEvents(events, "stall-a", null, now);
    expect(result.allowed).toBe(false);
    expect(result.code).toBe("STALL_REVIEW_COOLDOWN");
    expect(result.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("allows reviewing a stall again after 24 hours", () => {
    const now = Date.now();
    const events = [makeEvent("stall-a", now - REVIEW_PER_STALL_WINDOW_MS - 1000)];

    const result = evaluateReviewEvents(events, "stall-a", null, now);
    expect(result.allowed).toBe(true);
  });

  it("enforces minimum cooldown between any two reviews across stalls", () => {
    const now = Date.now();
    const events = [makeEvent("stall-a", now - (REVIEW_MIN_COOLDOWN_MS - 10_000))];

    const result = evaluateReviewEvents(events, "stall-b", null, now);
    expect(result.allowed).toBe(false);
    expect(result.code).toBe("REVIEW_COOLDOWN");
  });

  it("enforces burst limit (max 2 reviews in 10 minutes) across different stalls", () => {
    const now = Date.now();
    const events = [
      makeEvent("stall-a", now - 5 * 60 * 1000),
      makeEvent("stall-b", now - 2 * 60 * 1000),
    ];

    const result = evaluateReviewEvents(events, "stall-c", null, now);
    expect(result.allowed).toBe(false);
    expect(result.code).toBe("RATE_LIMITED");
  });

  it("enforces hourly limit (max 5 reviews per hour) across different stalls", () => {
    const now = Date.now();
    const events = [
      makeEvent("stall-1", now - 50 * 60 * 1000),
      makeEvent("stall-2", now - 40 * 60 * 1000),
      makeEvent("stall-3", now - 30 * 60 * 1000),
      makeEvent("stall-4", now - 20 * 60 * 1000),
      makeEvent("stall-5", now - REVIEW_BURST_WINDOW_MS - 60_000),
    ];

    const result = evaluateReviewEvents(events, "stall-6", null, now);
    expect(result.allowed).toBe(false);
    expect(result.code).toBe("RATE_LIMITED");
  });

  it("prioritizes cf-connecting-ip and signs/verifies client tokens", () => {
    const headers = new Headers({
      "cf-connecting-ip": "203.0.113.9",
      "x-forwarded-for": "10.0.0.1",
    });
    expect(getClientIpFromHeaders(headers)).toBe("203.0.113.9");

    const token = createSignedClientToken();
    expect(verifySignedClientToken(token)).not.toBeNull();
    expect(verifySignedClientToken(`${token}tampered`)).toBeNull();

    const actorWithCookie = getActorIdentifiers(headers, token);
    expect(actorWithCookie.newCookieToken).toBeNull();
    expect(actorWithCookie.actorHashes).toHaveLength(2);
  });

  it("persists and enforces review guard in local store", async () => {
    const actorHashes = ["test-ip-hash", "test-cid-hash"];
    const first = await checkReviewSubmissionGuard({
      stallId: "stall-persist-1",
      actorHashes,
      reviewText: "দারুণ চা!",
    });
    expect(first.allowed).toBe(true);

    await recordReviewSubmissionEvent({
      stallId: "stall-persist-1",
      actorHashes,
      reviewText: "দারুণ চা!",
    });

    const second = await checkReviewSubmissionGuard({
      stallId: "stall-persist-1",
      actorHashes,
      reviewText: "আরেকটা রিভিউ",
    });
    expect(second.allowed).toBe(false);
    expect(second.code).toBe("STALL_REVIEW_COOLDOWN");
    expect(hashReviewContent("  দারুণ   চা! ")).toBe(hashReviewContent("দারুণ চা!"));
  });
});
