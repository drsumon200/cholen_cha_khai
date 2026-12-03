import { RatingBreakdown, TeaStallReview } from "@/types/tea-stall";

export const DEFAULT_GLOBAL_MEAN = 3.8;
export const BAYESIAN_MIN_REVIEWS = 5;

/**
 * Calculates a Bayesian weighted rating so a stall with a single 5-star review
 * does not outrank an established stall with dozens of strong reviews.
 *
 * W = (v * R + m * C) / (v + m)
 */
export function calculateBayesianRating(
  averageRating: number,
  reviewCount: number,
  globalMean: number = DEFAULT_GLOBAL_MEAN,
  minThreshold: number = BAYESIAN_MIN_REVIEWS
): number {
  if (reviewCount <= 0 || averageRating <= 0) return 0;
  const weighted =
    (reviewCount * averageRating + minThreshold * globalMean) /
    (reviewCount + minThreshold);
  return Number(weighted.toFixed(2));
}

export function calculateReviewOverall(review: {
  taste_rating: number;
  price_rating: number;
  environment_rating: number;
  cleanliness_rating: number;
  service_rating: number;
}): number {
  const sum =
    review.taste_rating +
    review.price_rating +
    review.environment_rating +
    review.cleanliness_rating +
    review.service_rating;
  return Number((sum / 5).toFixed(2));
}

export function summarizeReviews(
  reviews: TeaStallReview[],
  globalMean: number = DEFAULT_GLOBAL_MEAN
): {
  avg_rating: number;
  weighted_rating: number;
  review_count: number;
  rating_breakdown: RatingBreakdown;
} {
  const count = reviews.length;
  if (count === 0) {
    return {
      avg_rating: 0,
      weighted_rating: 0,
      review_count: 0,
      rating_breakdown: {
        taste: 0,
        price: 0,
        environment: 0,
        cleanliness: 0,
        service: 0,
      },
    };
  }

  let tasteSum = 0;
  let priceSum = 0;
  let envSum = 0;
  let cleanSum = 0;
  let serviceSum = 0;

  for (const r of reviews) {
    tasteSum += r.taste_rating;
    priceSum += r.price_rating;
    envSum += r.environment_rating;
    cleanSum += r.cleanliness_rating;
    serviceSum += r.service_rating;
  }

  const breakdown: RatingBreakdown = {
    taste: Number((tasteSum / count).toFixed(2)),
    price: Number((priceSum / count).toFixed(2)),
    environment: Number((envSum / count).toFixed(2)),
    cleanliness: Number((cleanSum / count).toFixed(2)),
    service: Number((serviceSum / count).toFixed(2)),
  };

  const avg = Number(
    ((breakdown.taste + breakdown.price + breakdown.environment + breakdown.cleanliness + breakdown.service) / 5).toFixed(2)
  );

  return {
    avg_rating: avg,
    weighted_rating: calculateBayesianRating(avg, count, globalMean),
    review_count: count,
    rating_breakdown: breakdown,
  };
}
