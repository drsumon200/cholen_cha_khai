import { describe, expect, it } from "vitest";
import { checkRateLimit } from "@/lib/rate-limit";
import { createReviewSchema, createStallSchema } from "@/lib/validation";

describe("Submission validation & rate limiting", () => {
  it("accepts a valid anonymous Bangladesh tea stall submission", () => {
    const res = createStallSchema.safeParse({
      name: "Mamar Tong",
      district: "সিলেট",
      upazila: "জিন্দাবাজার",
      address: "Jindabazar Point, beside banyan tree",
      latitude: 24.8949,
      longitude: 91.8687,
      tea_price: 12,
      tea_types: ["lal_cha", "malai_cha"],
      website: "",
    });
    expect(res.success).toBe(true);
  });

  it("rejects coordinates outside Bangladesh", () => {
    const res = createStallSchema.safeParse({
      name: "Remote Tea",
      district: "ঢাকা",
      upazila: "মিরপুর",
      address: "Section 10",
      latitude: 40.7128,
      longitude: -74.006,
      tea_types: [],
      website: "",
    });
    expect(res.success).toBe(false);
  });

  it("rejects bot submissions when honeypot field is filled", () => {
    const res = createReviewSchema.safeParse({
      taste_rating: 5,
      price_rating: 5,
      environment_rating: 5,
      cleanliness_rating: 5,
      service_rating: 5,
      review_text: "Great tea",
      website: "https://spam.example.com",
    });
    expect(res.success).toBe(false);
  });

  it("enforces sliding-window rate limits", () => {
    const key = `test-limit-${Date.now()}`;
    expect(checkRateLimit({ key, maxRequests: 2, windowMs: 10000 }).allowed).toBe(true);
    expect(checkRateLimit({ key, maxRequests: 2, windowMs: 10000 }).allowed).toBe(true);
    const blocked = checkRateLimit({ key, maxRequests: 2, windowMs: 10000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });
});
