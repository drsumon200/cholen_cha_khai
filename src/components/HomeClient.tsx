"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Award,
  Compass,
  Coffee,
  MapPin,
  MapPinPlus,
  Search,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import { ConfigNoticeBanner } from "@/components/ConfigNoticeBanner";
import { InteractiveTeaMap } from "@/components/InteractiveTeaMap";
import { TeaStallCard } from "@/components/TeaStallCard";
import { useLanguage } from "@/context/LanguageContext";
import { TEA_TYPES } from "@/lib/tea-types";
import { PlatformStats, SourceFilter, TeaStall } from "@/types/tea-stall";

export function HomeClient({
  stats,
  topRatedStalls,
  recentStalls,
  publicTopStalls,
  googleMapsTopStalls,
  mapPreviewStalls,
}: {
  stats: PlatformStats;
  topRatedStalls: TeaStall[];
  recentStalls: TeaStall[];
  publicTopStalls: TeaStall[];
  googleMapsTopStalls: TeaStall[];
  mapPreviewStalls: TeaStall[];
}) {
  const { lang, t } = useLanguage();
  const [selectedStall, setSelectedStall] = useState<TeaStall | null>(null);
  const [sourceSubgroup, setSourceSubgroup] = useState<SourceFilter>("all");
  const hasRealData = stats.total_stalls > 0;
  const usingLocalFallback = stats.backend_mode === "local_dev";

  return (
    <div className="bg-tea-paper">
      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6 lg:px-8 lg:pt-14">
        {usingLocalFallback && (
          <div className="mb-6">
            <ConfigNoticeBanner usingLocalFallback={usingLocalFallback} />
          </div>
        )}

        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#d6ccb7] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1a3a2a] shadow-2xs">
              <Sparkles className="h-3.5 w-3.5 text-[#c47b2b]" />
              <span>{t.hero.badge}</span>
            </div>

            <h1 className="text-4xl font-bold leading-tight text-[#142a1e] sm:text-5xl lg:text-[3.4rem]">
              {t.hero.headline}
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#4f5d54] sm:text-lg">
              {t.hero.supporting}
            </p>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row">
              <Link
                href="/explore?locate=1"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1a3a2a] px-6 py-3.5 text-sm font-semibold text-[#faf7f0] shadow-md transition-all hover:bg-[#12291e] hover:shadow-lg"
              >
                <Compass className="h-4 w-4 text-[#e0a255]" />
                <span>{t.hero.primaryCta}</span>
              </Link>

              <Link
                href="/add"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#1a3a2a]/25 bg-white px-6 py-3.5 text-sm font-semibold text-[#1a3a2a] transition-colors hover:bg-[#e6ede8]"
              >
                <MapPinPlus className="h-4 w-4 text-[#b8543b]" />
                <span>{t.hero.secondaryCta}</span>
              </Link>
            </div>

            {/* Quick Search Shortcut */}
            <form
              action="/search"
              method="GET"
              className="flex max-w-lg items-center gap-2 rounded-2xl border border-[#e2dac9] bg-white p-1.5 shadow-xs"
            >
              <Search className="ml-2.5 h-4 w-4 shrink-0 text-[#6d8575]" />
              <input
                type="text"
                name="q"
                placeholder={t.search.placeholder}
                className="w-full bg-transparent px-2 py-2 text-sm text-[#1b241e] placeholder:text-[#8d8576] focus:outline-none"
              />
              <button
                type="submit"
                className="shrink-0 rounded-xl bg-[#e6ede8] px-4 py-2 text-xs font-semibold text-[#1a3a2a] hover:bg-[#d5e3d9] transition-colors"
              >
                {t.nav.search}
              </button>
            </form>
          </div>

          {/* Interactive Bangladesh Map Preview */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl border border-[#e2dac9] bg-white p-3 shadow-lg">
              <div className="mb-2.5 flex items-center justify-between px-2">
                <div>
                  <h2 className="text-sm font-bold text-[#1a3a2a]">
                    {t.hero.mapPreviewTitle}
                  </h2>
                  <p className="text-xs text-[#56645b]">{t.hero.mapPreviewSubtitle}</p>
                </div>
                <Link
                  href="/explore"
                  className="text-xs font-semibold text-[#2f6347] hover:underline shrink-0"
                >
                  {lang === "bn" ? "পূর্ণ মানচিত্র →" : "Full Map →"}
                </Link>
              </div>
              <InteractiveTeaMap
                stalls={mapPreviewStalls}
                selectedStall={selectedStall}
                onSelectStall={setSelectedStall}
                userLocation={null}
                heightClass="h-[360px] sm:h-[420px]"
                interactivePreviewMode
              />
            </div>
          </div>
        </div>
      </section>

      {/* Platform Statistics (Strictly Real Data — Meaningful Onboarding State When Empty) */}
      <section className="border-y border-[#e2dac9] bg-[#f4efe4]/80 py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {hasRealData ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatTile
                icon={<Coffee className="h-5 w-5 text-[#1a3a2a]" />}
                value={stats.total_stalls}
                label={t.stats.stallsDiscovered}
              />
              <StatTile
                icon={<Users className="h-5 w-5 text-[#2f6347]" />}
                value={stats.total_contributions}
                label={t.stats.communityContributions}
              />
              <StatTile
                icon={<MapPin className="h-5 w-5 text-[#b8543b]" />}
                value={stats.districts_covered}
                label={t.stats.districtsCovered}
              />
              <StatTile
                icon={<Star className="h-5 w-5 text-[#c47b2b]" />}
                value={stats.total_ratings}
                label={t.stats.totalRatings}
              />
            </div>
          ) : (
            <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#e2dac9] bg-white p-6 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-[#1a3a2a]">
                  {t.stats.emptyTitle}
                </h2>
                <p className="max-w-2xl text-sm text-[#56645b]">
                  {t.stats.emptyDescription}
                </p>
              </div>
              <Link
                href="/add"
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#1a3a2a] px-5 py-3 text-sm font-semibold text-[#faf7f0] hover:bg-[#12291e] transition-colors"
              >
                <MapPinPlus className="h-4 w-4 text-[#e0a255]" />
                <span>{t.stories.addFirstCta}</span>
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Tea Culture Discovery Chips */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-[#142a1e]">
              {lang === "bn" ? "কোন স্বাদের চা খুঁজছেন?" : "Explore by Tea Culture"}
            </h2>
            <p className="mt-1 text-sm text-[#56645b]">
              {lang === "bn"
                ? "লাল চা, ঘন দুধের মালাই চা কিংবা সিলেটের সাত রঙা চা — পছন্দমতো খুঁজে নিন।"
                : "Discover stalls known for Lal Cha, Malai Cha, Ginger Tea, or Seven-Layer Tea."}
            </p>
          </div>
          <Link
            href="/search"
            className="text-sm font-semibold text-[#1a3a2a] hover:underline"
          >
            {lang === "bn" ? "সব ফিল্টার দেখুন →" : "All filters →"}
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {TEA_TYPES.map((tea) => (
            <Link
              key={tea.id}
              href={`/search?teaType=${tea.id}`}
              className="group rounded-2xl border border-[#e2dac9] bg-white p-4 transition-all hover:border-[#1a3a2a]/40 hover:shadow-sm"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#e6ede8] text-[#1a3a2a] group-hover:bg-[#1a3a2a] group-hover:text-[#faf7f0] transition-colors">
                <Coffee className="h-4 w-4" />
              </span>
              <h3 className="mt-3 text-sm font-bold text-[#1b241e]">
                {lang === "bn" ? tea.labelBn : tea.labelEn}
              </h3>
              <p className="mt-1 line-clamp-2 text-xs text-[#56645b]">
                {lang === "bn" ? tea.descriptionBn : tea.descriptionEn}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* বাংলাদেশের চায়ের গল্প (Community Stalls Showcase) */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#e2dac9] pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#b8543b]">
              <Award className="h-3.5 w-3.5" />
              <span>{lang === "bn" ? "কমিউনিটি নির্বাচন" : "Community Picks"}</span>
            </div>
            <h2 className="mt-1 text-2xl font-bold text-[#142a1e] sm:text-3xl">
              {t.stories.title}
            </h2>
            <p className="mt-1 text-sm text-[#56645b]">{t.stories.subtitle}</p>
          </div>
          <Link
            href="/explore"
            className="rounded-xl border border-[#e2dac9] bg-white px-4 py-2 text-xs font-semibold text-[#1a3a2a] hover:bg-[#e6ede8]"
          >
            {lang === "bn" ? "মানচিত্রে সব দেখুন" : "View All on Map"}
          </Link>
        </div>

        {/* Subgroup Switcher: All vs Public Reviews vs Google Maps Reviews */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {(
            [
              {
                id: "all" as SourceFilter,
                bn: "সব দোকান",
                en: "All Stalls",
              },
              {
                id: "public" as SourceFilter,
                bn: "পাবলিক রিভিউ অনুযায়ী",
                en: "According to Public",
              },
              {
                id: "google_maps" as SourceFilter,
                bn: "গুগল ম্যাপ রিভিউ অনুযায়ী",
                en: "According to Google Maps",
              },
            ] as const
          ).map((tab) => {
            const active = sourceSubgroup === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSourceSubgroup(tab.id)}
                className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[#1a3a2a] text-[#faf7f0] shadow-xs"
                    : "border border-[#e2dac9] bg-white text-[#1b241e] hover:bg-[#e6ede8]"
                }`}
              >
                {lang === "bn" ? tab.bn : tab.en}
              </button>
            );
          })}
        </div>

        {sourceSubgroup === "public" ? (
          publicTopStalls.length === 0 ? (
            <div className="mt-8 rounded-3xl border border-dashed border-[#cfc6b4] bg-white/80 p-10 text-center">
              <Coffee className="mx-auto h-10 w-10 text-[#6d8575]" />
              <h3 className="mt-4 text-lg font-bold text-[#1b241e]">
                {t.stories.emptyTitle}
              </h3>
              <p className="mx-auto mt-2 max-w-lg text-sm text-[#56645b]">
                {t.stories.emptyDescription}
              </p>
              <Link
                href="/add"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#1a3a2a] px-5 py-3 text-sm font-semibold text-[#faf7f0] hover:bg-[#12291e]"
              >
                <MapPinPlus className="h-4 w-4 text-[#e0a255]" />
                <span>{t.stories.addFirstCta}</span>
              </Link>
            </div>
          ) : (
            <div className="mt-8">
              <h3 className="mb-4 text-base font-bold text-[#1a3a2a]">
                {lang === "bn"
                  ? "পাবলিক রিভিউ অনুযায়ী সেরা চায়ের দোকান"
                  : "Top Rated According to Public Reviews"}
              </h3>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {publicTopStalls.map((stall) => (
                  <TeaStallCard key={stall.id} stall={stall} />
                ))}
              </div>
            </div>
          )
        ) : sourceSubgroup === "google_maps" ? (
          <div className="mt-8">
            <h3 className="mb-4 text-base font-bold text-[#1a3a2a]">
              {lang === "bn"
                ? "গুগল ম্যাপ রিভিউ অনুযায়ী সেরা চায়ের দোকান"
                : "Top Rated According to Google Maps"}
            </h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {googleMapsTopStalls.map((stall) => (
                <TeaStallCard key={stall.id} stall={stall} />
              ))}
            </div>
          </div>
        ) : topRatedStalls.length === 0 && recentStalls.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-dashed border-[#cfc6b4] bg-white/80 p-10 text-center">
            <Coffee className="mx-auto h-10 w-10 text-[#6d8575]" />
            <h3 className="mt-4 text-lg font-bold text-[#1b241e]">
              {t.stories.emptyTitle}
            </h3>
            <p className="mx-auto mt-2 max-w-lg text-sm text-[#56645b]">
              {t.stories.emptyDescription}
            </p>
            <Link
              href="/add"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#1a3a2a] px-5 py-3 text-sm font-semibold text-[#faf7f0] hover:bg-[#12291e]"
            >
              <MapPinPlus className="h-4 w-4 text-[#e0a255]" />
              <span>{t.stories.addFirstCta}</span>
            </Link>
          </div>
        ) : (
          <div className="mt-8 space-y-10">
            {topRatedStalls.length > 0 && (
              <div>
                <h3 className="mb-4 text-base font-bold text-[#1a3a2a]">
                  {t.search.sections.topRated}
                </h3>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {topRatedStalls.map((stall) => (
                    <TeaStallCard key={stall.id} stall={stall} />
                  ))}
                </div>
              </div>
            )}

            {recentStalls.length > 0 && (
              <div>
                <h3 className="mb-4 text-base font-bold text-[#1a3a2a]">
                  {t.search.sections.newDiscoveries}
                </h3>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {recentStalls.map((stall) => (
                    <TeaStallCard key={stall.id} stall={stall} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function StatTile({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode;
  value: number;
  label: string;
}) {
  return (
    <div className="rounded-2xl border border-[#e2dac9] bg-white p-5 shadow-2xs">
      <div className="flex items-center justify-between">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f2ece0]">
          {icon}
        </span>
        <span className="font-display text-2xl font-bold text-[#142a1e] sm:text-3xl">
          {value.toLocaleString()}
        </span>
      </div>
      <p className="mt-3 text-xs font-medium text-[#56645b] sm:text-sm">{label}</p>
    </div>
  );
}
