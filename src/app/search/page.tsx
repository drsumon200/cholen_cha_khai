"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { LocateFixed, MapPinPlus, Search, SlidersHorizontal } from "lucide-react";
import { TeaStallCard, TeaStallCardSkeleton } from "@/components/TeaStallCard";
import { useLanguage } from "@/context/LanguageContext";
import {
  BANGLADESH_DIVISIONS,
  getDistrictsByDivision,
} from "@/lib/bangladesh-locations";
import { TEA_TYPES } from "@/lib/tea-types";
import { SortOption, SourceFilter, TeaStall, TeaType } from "@/types/tea-stall";

function SearchContent() {
  const { lang, t } = useLanguage();
  const searchParams = useSearchParams();

  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [division, setDivision] = useState(searchParams.get("division") || "");
  const [district, setDistrict] = useState(searchParams.get("district") || "");
  const filteredDistricts = useMemo(
    () => getDistrictsByDivision(division),
    [division]
  );
  const [teaType, setTeaType] = useState<TeaType | "">(
    (searchParams.get("teaType") as TeaType) || ""
  );
  const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") || "");
  const [minRating, setMinRating] = useState(searchParams.get("minRating") || "");
  const [sortBy, setSortBy] = useState<SortOption>(
    (searchParams.get("sort") as SortOption) || "highest_rated"
  );
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>(
    (searchParams.get("source") as SourceFilter) || "all"
  );
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);

  const [results, setResults] = useState<TeaStall[]>([]);
  const [topRatedStalls, setTopRatedStalls] = useState<TeaStall[]>([]);
  const [nearbyStalls, setNearbyStalls] = useState<TeaStall[]>([]);
  const [budgetStalls, setBudgetStalls] = useState<TeaStall[]>([]);
  const [recentStalls, setRecentStalls] = useState<TeaStall[]>([]);
  const [localPopularStalls, setLocalPopularStalls] = useState<TeaStall[]>([]);
  const [loading, setLoading] = useState(true);

  const runSearch = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (query.trim()) sp.set("q", query.trim());
      if (division) sp.set("division", division);
      if (district) sp.set("district", district);
      if (teaType) sp.set("teaType", teaType);
      if (maxPrice) sp.set("maxPrice", maxPrice);
      if (minRating) sp.set("minRating", minRating);
      if (sourceFilter !== "all") sp.set("source", sourceFilter);
      if (userLocation) {
        sp.set("lat", String(userLocation.lat));
        sp.set("lng", String(userLocation.lng));
      }
      sp.set("sort", sortBy);
      sp.set("limit", "36");

      const res = await fetch(`/api/stalls?${sp.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as { stalls: TeaStall[] };
        setResults(data.stalls ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [query, division, district, teaType, maxPrice, minRating, sortBy, sourceFilter, userLocation]);

  useEffect(() => {
    const timer = setTimeout(() => {
      runSearch();
    }, 300);
    return () => clearTimeout(timer);
  }, [runSearch]);

  // Load curated discovery sections from actual DB records
  useEffect(() => {
    Promise.all([
      fetch("/api/stalls?sort=highest_rated&limit=3").then((r) => r.json()),
      fetch("/api/stalls?sort=lowest_price&maxPrice=20&limit=3").then((r) => r.json()),
      fetch("/api/stalls?sort=recently_added&limit=3").then((r) => r.json()),
    ])
      .then(([topRated, budget, recent]) => {
        setTopRatedStalls((topRated as { stalls?: TeaStall[] }).stalls ?? []);
        setBudgetStalls((budget as { stalls?: TeaStall[] }).stalls ?? []);
        setRecentStalls((recent as { stalls?: TeaStall[] }).stalls ?? []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!userLocation) return;
    fetch(`/api/stalls?lat=${userLocation.lat}&lng=${userLocation.lng}&sort=nearest&limit=3`)
      .then((r) => r.json())
      .then((data) => setNearbyStalls((data as { stalls?: TeaStall[] }).stalls ?? []))
      .catch(() => {});
  }, [userLocation]);

  useEffect(() => {
    if (!district) return;
    fetch(`/api/stalls?district=${encodeURIComponent(district)}&sort=highest_rated&limit=3`)
      .then((r) => r.json())
      .then((data) => setLocalPopularStalls((data as { stalls?: TeaStall[] }).stalls ?? []))
      .catch(() => {});
  }, [district]);

  const handleSortNearest = () => {
    setSortBy("nearest");
    if (!userLocation && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((pos) => {
        setUserLocation({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      });
    }
  };

  return (
    <div className="bg-tea-paper py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-[#142a1e]">{t.search.title}</h1>
          <p className="mt-1 text-sm text-[#56645b]">
            {lang === "bn"
              ? "নাম, জেলা, উপজেলা, চায়ের ধরন কিংবা দাম অনুযায়ী বাংলাদেশের সেরা চায়ের দোকান খুঁজে নিন।"
              : "Search by stall name, district, upazila, tea category, or budget across Bangladesh."}
          </p>
        </div>

        {/* Search & Filter Panel */}
        <div className="rounded-3xl border border-[#e2dac9] bg-white p-5 shadow-xs">
          <div className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-3">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6d8575]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.search.placeholder}
                className="w-full rounded-xl border border-[#e2dac9] bg-[#faf7f0] py-2.5 pl-10 pr-4 text-sm text-[#1b241e] focus:border-[#1a3a2a] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <select
                value={division}
                onChange={(e) => {
                  const nextDiv = e.target.value;
                  setDivision(nextDiv);
                  if (district) {
                    const allowed = getDistrictsByDivision(nextDiv);
                    if (!allowed.some((d) => d.nameBn === district)) {
                      setDistrict("");
                    }
                  }
                }}
                aria-label={lang === "bn" ? "বিভাগ" : "Division"}
                className="w-full rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-3 py-2.5 text-sm text-[#1b241e]"
              >
                <option value="">{lang === "bn" ? "সকল বিভাগ" : "All Divisions"}</option>
                {BANGLADESH_DIVISIONS.map((div) => (
                  <option key={div.nameEn} value={div.nameBn}>
                    {lang === "bn" ? div.nameBn : div.nameEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                aria-label={t.add.district}
                className="w-full rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-3 py-2.5 text-sm text-[#1b241e]"
              >
                <option value="">{t.common.allDistricts}</option>
                {filteredDistricts.map((d) => (
                  <option key={d.nameEn} value={d.nameBn}>
                    {lang === "bn" ? d.nameBn : d.nameEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={teaType}
                onChange={(e) => setTeaType(e.target.value as TeaType | "")}
                aria-label={t.common.allTeas}
                className="w-full rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-3 py-2.5 text-sm text-[#1b241e]"
              >
                <option value="">{t.common.allTeas}</option>
                {TEA_TYPES.map((tea) => (
                  <option key={tea.id} value={tea.id}>
                    {lang === "bn" ? tea.labelBn : tea.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3 flex gap-2">
              <input
                type="number"
                min={5}
                max={500}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder={lang === "bn" ? "সর্বোচ্চ দাম ৳" : "Max ৳"}
                className="w-1/2 rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-3 py-2.5 text-sm text-[#1b241e]"
              />
              <select
                value={minRating}
                onChange={(e) => setMinRating(e.target.value)}
                aria-label="Minimum rating"
                className="w-1/2 rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-2.5 py-2.5 text-sm text-[#1b241e]"
              >
                <option value="">{lang === "bn" ? "যেকোনো রেটিং" : "Any Rating"}</option>
                <option value="4">4.0+</option>
                <option value="3.5">3.5+</option>
                <option value="3">3.0+</option>
              </select>
            </div>
          </div>

          {/* Subgroup Switcher: All vs Public vs Google Maps */}
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#f2ece0] pt-3">
            <span className="text-xs font-semibold text-[#56645b]">
              {lang === "bn" ? "রিভিউয়ের উৎস:" : "Source:"}
            </span>
            {(
              [
                { id: "all" as SourceFilter, bn: "সব দোকান", en: "All Stalls" },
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
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSourceFilter(opt.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  sourceFilter === opt.id
                    ? "bg-[#1a3a2a] text-[#faf7f0]"
                    : "bg-[#f2ece0] text-[#1b241e] hover:bg-[#e6ede8]"
                }`}
              >
                {lang === "bn" ? opt.bn : opt.en}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#f2ece0] pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#56645b]">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {t.search.sortBy}:
              </span>
              {(
                [
                  "highest_rated",
                  "nearest",
                  "lowest_price",
                  "recently_added",
                  "best_taste",
                  "cleanest",
                ] as SortOption[]
              ).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => (opt === "nearest" ? handleSortNearest() : setSortBy(opt))}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    sortBy === opt
                      ? "bg-[#1a3a2a] text-[#faf7f0]"
                      : "bg-[#f2ece0] text-[#1b241e] hover:bg-[#e6ede8]"
                  }`}
                >
                  {t.search.sorts[opt]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {!userLocation && (
                <button
                  type="button"
                  onClick={handleSortNearest}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2f6347] hover:underline"
                >
                  <LocateFixed className="h-3.5 w-3.5" />
                  <span>{t.explore.locateMe}</span>
                </button>
              )}
              {(query || district || teaType || maxPrice || minRating) && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setDistrict("");
                    setTeaType("");
                    setMaxPrice("");
                    setMinRating("");
                  }}
                  className="text-xs font-semibold text-[#b8543b] hover:underline"
                >
                  {t.common.clearFilters}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Search Results */}
        <section className="mt-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#142a1e]">
              {lang === "bn"
                ? `পাওয়া গেছে (${results.length}টি দোকান)`
                : `Results (${results.length})`}
            </h2>
          </div>

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <TeaStallCardSkeleton />
              <TeaStallCardSkeleton />
              <TeaStallCardSkeleton />
            </div>
          ) : results.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#cfc6b4] bg-white p-10 text-center">
              <p className="text-base font-semibold text-[#1b241e]">
                {t.explore.noStallsNearby}
              </p>
              <Link
                href="/add"
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#1a3a2a] px-5 py-2.5 text-sm font-semibold text-[#faf7f0]"
              >
                <MapPinPlus className="h-4 w-4 text-[#e0a255]" />
                <span>{t.explore.noStallsCta}</span>
              </Link>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {results.map((stall) => (
                <TeaStallCard key={stall.id} stall={stall} />
              ))}
            </div>
          )}
        </section>

        {/* Curated Discovery Sections (shown when real data exists) */}
        {nearbyStalls.length > 0 && (
          <section className="mt-12">
            <h2 className="mb-4 text-lg font-bold text-[#142a1e]">
              {t.search.sections.nearby}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {nearbyStalls.map((stall) => (
                <TeaStallCard key={stall.id} stall={stall} />
              ))}
            </div>
          </section>
        )}

        {topRatedStalls.length > 0 && (
          <section className="mt-12">
            <h2 className="mb-4 text-lg font-bold text-[#142a1e]">
              {t.search.sections.topRated}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {topRatedStalls.map((stall) => (
                <TeaStallCard key={stall.id} stall={stall} />
              ))}
            </div>
          </section>
        )}

        {localPopularStalls.length > 0 && (
          <section className="mt-12">
            <h2 className="mb-4 text-lg font-bold text-[#142a1e]">
              {t.search.sections.popularLocal}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {localPopularStalls.map((stall) => (
                <TeaStallCard key={stall.id} stall={stall} />
              ))}
            </div>
          </section>
        )}

        {budgetStalls.length > 0 && (
          <section className="mt-12">
            <h2 className="mb-4 text-lg font-bold text-[#142a1e]">
              {t.search.sections.budgetTea}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {budgetStalls.map((stall) => (
                <TeaStallCard key={stall.id} stall={stall} />
              ))}
            </div>
          </section>
        )}

        {recentStalls.length > 0 && (
          <section className="mt-12">
            <h2 className="mb-4 text-lg font-bold text-[#142a1e]">
              {t.search.sections.newDiscoveries}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {recentStalls.map((stall) => (
                <TeaStallCard key={stall.id} stall={stall} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl p-6">
          <TeaStallCardSkeleton />
        </div>
      }
    >
      <SearchContent />
    </Suspense>
  );
}
