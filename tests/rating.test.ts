import { describe, expect, it } from "vitest";
import { calculateBayesianRating, summarizeReviews } from "@/lib/rating";
import { TeaStallReview } from "@/types/tea-stall";

describe("Bayesian rating & review summary", () => {
  it("prevents a stall with 1 five-star review from outranking 50 four-point-seven reviews", () => {
    const singleFive = calculateBayesianRating(5.0, 1);
    const establishedStall = calculateBayesianRating(4.7, 50);
    expect(establishedStall).toBeGreaterThan(singleFive);
  });

  it("returns 0 when there are no reviews", () => {
    expect(calculateBayesianRating(0, 0)).toBe(0);
  });

  it("summarizes 5-category rating breakdown accurately", () => {
    const reviews: TeaStallReview[] = [
      {
        id: "r1",
        tea_stall_id: "s1",
        taste_rating: 5,
        price_rating: 4,
        environment_rating: 4,
        cleanliness_rating: 4,
        service_rating: 5,
        overall_rating: 4.4,
        review_text: "Darun cha",
        created_at: new Date().toISOString(),
      },
      {
        id: "r2",
        tea_stall_id: "s1",
        taste_rating: 5,
        price_rating: 5,
        environment_rating: 3,
        cleanliness_rating: 4,
        service_rating: 5,
        overall_rating: 4.4,
        review_text: null,
        created_at: new Date().toISOString(),
      },
    ];

    const summary = summarizeReviews(reviews);
    expect(summary.review_count).toBe(2);
    expect(summary.rating_breakdown.taste).toBe(5);
    expect(summary.rating_breakdown.price).toBe(4.5);
    expect(summary.rating_breakdown.environment).toBe(3.5);
    expect(summary.avg_rating).toBe(4.4);
    expect(summary.weighted_rating).toBeGreaterThan(3.8);
    expect(summary.weighted_rating).toBeLessThan(4.4);
  });
});
