import { z } from "zod";
import { isWithinBangladesh } from "@/lib/geo";
import { TeaType } from "@/types/tea-stall";

export const VALID_TEA_TYPES: TeaType[] = [
  "lal_cha",
  "dudh_cha",
  "malai_cha",
  "ada_cha",
  "lebu_cha",
  "masala_cha",
  "rong_cha",
  "sat_ronga_cha",
  "tulsi_cha",
  "special_cha",
];

function containsExcessiveSpamLinks(text: string | null | undefined): boolean {
  if (!text) return false;
  const matches = text.match(/https?:\/\/|www\./gi);
  return (matches?.length ?? 0) > 1;
}

export const ratingScoreSchema = z.number().int().min(1).max(5);

export const createStallSchema = z
  .object({
    name: z.string().trim().min(2, "Stall name must be at least 2 characters").max(140),
    district: z.string().trim().min(2, "District is required").max(80),
    upazila: z.string().trim().min(2, "Upazila or area is required").max(100),
    address: z.string().trim().min(3, "Address description is required").max(400),
    description: z
      .string()
      .trim()
      .max(1500)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    latitude: z.number().finite(),
    longitude: z.number().finite(),
    tea_price: z
      .number()
      .int()
      .min(1)
      .max(2000)
      .optional()
      .nullable(),
    tea_types: z.array(z.enum(VALID_TEA_TYPES as [TeaType, ...TeaType[]])).max(10).default([]),
    // Optional initial review
    taste_rating: ratingScoreSchema.optional().nullable(),
    price_rating: ratingScoreSchema.optional().nullable(),
    environment_rating: ratingScoreSchema.optional().nullable(),
    cleanliness_rating: ratingScoreSchema.optional().nullable(),
    service_rating: ratingScoreSchema.optional().nullable(),
    review_text: z
      .string()
      .trim()
      .max(1200)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    // Honeypot anti-spam field (must remain empty)
    website: z.string().max(0).optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (!isWithinBangladesh(data.latitude, data.longitude)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["latitude"],
        message: "Coordinates must fall within Bangladesh boundaries.",
      });
    }
    if (containsExcessiveSpamLinks(data.description) || containsExcessiveSpamLinks(data.review_text)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["description"],
        message: "Links are not allowed in stall descriptions or reviews.",
      });
    }
  });

export const createReviewSchema = z
  .object({
    taste_rating: ratingScoreSchema,
    price_rating: ratingScoreSchema,
    environment_rating: ratingScoreSchema,
    cleanliness_rating: ratingScoreSchema,
    service_rating: ratingScoreSchema,
    review_text: z
      .string()
      .trim()
      .max(1200)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    website: z.string().max(0).optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (containsExcessiveSpamLinks(data.review_text)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["review_text"],
        message: "Links are not allowed in reviews.",
      });
    }
  });

export const createReportSchema = z.object({
  report_reason: z.enum([
    "wrong_location",
    "duplicate",
    "fake_review",
    "permanently_closed",
    "inappropriate_photo",
    "other",
  ]),
  description: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  website: z.string().max(0).optional().default(""),
});
