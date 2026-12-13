"use client";

import React from "react";
import Link from "next/link";
import { Coffee, MapPin, Navigation } from "lucide-react";
import { RatingBadge } from "@/components/StarRating";
import { useLanguage } from "@/context/LanguageContext";
import { formatDistance } from "@/lib/geo";
import { formatCurrencyBDT, TEA_TYPE_MAP } from "@/lib/tea-types";
import { TeaStall } from "@/types/tea-stall";

export function TeaStallCard({
  stall,
  selected = false,
  onSelect,
}: {
  stall: TeaStall;
  selected?: boolean;
  onSelect?: (stall: TeaStall) => void;
}) {
  const { lang, t } = useLanguage();
  const coverPhoto = stall.photos[0]?.image_url;

  return (
    <article
      className={`group flex flex-col justify-between rounded-2xl border bg-white p-4 transition-all duration-200 ${
        selected
          ? "border-[#1a3a2a] ring-2 ring-[#1a3a2a]/15 shadow-md"
          : "border-[#e2dac9] hover:border-[#2f6347]/40 hover:shadow-md"
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {stall.review_count > 0 || !stall.google_maps ? (
                <RatingBadge rating={stall.avg_rating} reviewCount={stall.review_count} />
              ) : null}
              {stall.google_maps && (
                <span
                  className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800"
                  title={lang === "bn" ? "গুগল ম্যাপ রেটিং" : "Google Maps Rating"}
                >
                  <span className="font-bold">G</span>
                  <span>★ {stall.google_maps.rating.toFixed(1)}</span>
                  <span className="text-blue-600/80">
                    ({stall.google_maps.review_count >= 1000
                      ? `${(stall.google_maps.review_count / 1000).toFixed(1)}k`
                      : stall.google_maps.review_count})
                  </span>
                </span>
              )}
              {stall.tea_price !== null && (
                <span className="rounded-md bg-[#faf7f0] border border-[#e2dac9] px-2 py-0.5 text-xs font-semibold text-[#b8543b]">
                  {formatCurrencyBDT(stall.tea_price, lang)}
                </span>
              )}
            </div>
            <h3 className="mt-2 truncate text-base font-bold text-[#1b241e] group-hover:text-[#1a3a2a]">
              <Link href={`/stall/${stall.id}`} className="hover:underline">
                {stall.name}
              </Link>
            </h3>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-[#56645b]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#6d8575]" />
              <span className="truncate">
                {stall.upazila}, {stall.district}
              </span>
            </p>
          </div>

          {coverPhoto ? (
            <img
              src={coverPhoto}
              alt={stall.name}
              className="h-16 w-16 shrink-0 rounded-xl border border-[#e2dac9] object-cover"
              loading="lazy"
            />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-[#e2dac9] bg-[#f2ece0] text-[#6d8575]">
              <Coffee className="h-6 w-6" />
            </div>
          )}
        </div>

        {stall.description && (
          <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[#56645b]">
            {stall.description}
          </p>
        )}

        {stall.tea_types.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {stall.tea_types.slice(0, 3).map((teaId) => {
              const meta = TEA_TYPE_MAP[teaId];
              if (!meta) return null;
              return (
                <span
                  key={teaId}
                  className="rounded-full bg-[#e6ede8] px-2.5 py-0.5 text-[11px] font-medium text-[#1a3a2a]"
                >
                  {lang === "bn" ? meta.labelBn : meta.labelEn}
                </span>
              );
            })}
            {stall.tea_types.length > 3 && (
              <span className="rounded-full bg-[#faf7f0] px-2 py-0.5 text-[11px] text-[#56645b]">
                +{stall.tea_types.length - 3}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#f2ece0] pt-3">
        {stall.distance_meters !== undefined ? (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2f6347]">
            <Navigation className="h-3.5 w-3.5" />
            {formatDistance(stall.distance_meters, lang)}
          </span>
        ) : (
          <span className="text-xs text-[#6d8575] truncate">{stall.address}</span>
        )}

        <div className="flex items-center gap-2 shrink-0">
          {onSelect && (
            <button
              type="button"
              onClick={() => onSelect(stall)}
              className="rounded-lg border border-[#e2dac9] bg-[#faf7f0] px-2.5 py-1.5 text-xs font-semibold text-[#1a3a2a] hover:bg-[#e6ede8] transition-colors"
            >
              {lang === "bn" ? "ম্যাপে দেখুন" : "Show on Map"}
            </button>
          )}
          <Link
            href={`/stall/${stall.id}`}
            className="rounded-lg bg-[#1a3a2a] px-3 py-1.5 text-xs font-semibold text-[#faf7f0] hover:bg-[#12291e] transition-colors"
          >
            {t.explore.viewDetails}
          </Link>
        </div>
      </div>
    </article>
  );
}

export function TeaStallCardSkeleton() {
  return (
    <div className="animate-pulse rounded-2xl border border-[#e2dac9] bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 space-y-2">
          <div className="h-5 w-24 rounded bg-[#ece5d7]" />
          <div className="h-5 w-3/4 rounded bg-[#ece5d7]" />
          <div className="h-3.5 w-1/2 rounded bg-[#f2ece0]" />
        </div>
        <div className="h-16 w-16 rounded-xl bg-[#f2ece0]" />
      </div>
      <div className="mt-4 flex gap-2">
        <div className="h-5 w-16 rounded-full bg-[#e6ede8]" />
        <div className="h-5 w-16 rounded-full bg-[#e6ede8]" />
      </div>
      <div className="mt-4 flex justify-between border-t border-[#f2ece0] pt-3">
        <div className="h-4 w-28 rounded bg-[#f2ece0]" />
        <div className="h-7 w-20 rounded-lg bg-[#ece5d7]" />
      </div>
    </div>
  );
}
