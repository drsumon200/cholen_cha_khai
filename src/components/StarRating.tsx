"use client";

import React from "react";
import { Star } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { RatingBreakdown } from "@/types/tea-stall";

export function RatingBadge({
  rating,
  reviewCount,
  compact = false,
}: {
  rating: number;
  reviewCount: number;
  compact?: boolean;
}) {
  const { lang } = useLanguage();
  const hasRatings = reviewCount > 0 && rating > 0;

  return (
    <div className="inline-flex items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${
          hasRatings
            ? rating >= 4.3
              ? "bg-[#1a3a2a] text-[#faf7f0]"
              : rating >= 3.5
                ? "bg-[#e6ede8] text-[#1a3a2a]"
                : "bg-[#f2ece0] text-[#56645b]"
            : "bg-[#f2ece0] text-[#56645b]"
        }`}
      >
        <Star className="h-3 w-3 fill-[#e0a255] text-[#e0a255]" />
        <span>{hasRatings ? rating.toFixed(1) : "—"}</span>
      </span>
      {!compact && (
        <span className="text-xs text-[#56645b]">
          {reviewCount > 0
            ? lang === "bn"
              ? `(${reviewCount}টি রিভিউ)`
              : `(${reviewCount})`
            : lang === "bn"
              ? "নতুন দোকান"
              : "New"}
        </span>
      )}
    </div>
  );
}

export function StarInput({
  label,
  value,
  onChange,
  optional = false,
}: {
  label: string;
  value: number | null;
  onChange: (val: number) => void;
  optional?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#e2dac9] bg-white px-3.5 py-2.5">
      <div>
        <span className="text-sm font-medium text-[#1b241e]">{label}</span>
        {optional && <span className="ml-1.5 text-xs text-[#6d8575]">•</span>}
      </div>
      <div className="flex items-center gap-1" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((star) => {
          const active = (value ?? 0) >= star;
          return (
            <button
              key={star}
              type="button"
              onClick={() => onChange(star)}
              className="rounded p-1 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1a3a2a]"
              aria-label={`${label}: ${star} / 5`}
              aria-checked={value === star}
              role="radio"
            >
              <Star
                className={`h-5 w-5 transition-colors ${
                  active
                    ? "fill-[#c47b2b] text-[#c47b2b]"
                    : "fill-transparent text-[#cfc6b4] hover:text-[#c47b2b]"
                }`}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function RatingBreakdownPanel({ breakdown }: { breakdown: RatingBreakdown }) {
  const { t } = useLanguage();
  const rows = [
    { key: "taste", label: t.ratings.taste, score: breakdown.taste },
    { key: "price", label: t.ratings.price, score: breakdown.price },
    { key: "environment", label: t.ratings.environment, score: breakdown.environment },
    { key: "cleanliness", label: t.ratings.cleanliness, score: breakdown.cleanliness },
    { key: "service", label: t.ratings.service, score: breakdown.service },
  ];

  return (
    <div className="space-y-3">
      {rows.map((row) => {
        const pct = Math.min(100, Math.max(0, (row.score / 5) * 100));
        return (
          <div key={row.key} className="space-y-1">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="font-medium text-[#1b241e]">{row.label}</span>
              <span className="font-semibold text-[#1a3a2a]">
                {row.score > 0 ? `${row.score.toFixed(1)}/5` : "—"}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#e9e2d3]">
              <div
                className="h-full rounded-full bg-[#2f6347] transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
