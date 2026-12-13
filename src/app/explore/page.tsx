"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ChevronDown,
  ChevronUp,
  List,
  LocateFixed,
  Map as MapIcon,
  MapPinOff,
  MapPinPlus,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { InteractiveTeaMap } from "@/components/InteractiveTeaMap";
import { LocationPermissionModal } from "@/components/LocationPermissionModal";
import { TeaStallCard, TeaStallCardSkeleton } from "@/components/TeaStallCard";
import { useToast } from "@/components/ToastProvider";
import { useLanguage } from "@/context/LanguageContext";
import {
  BANGLADESH_DIVISIONS,
  findDistrict,
  getDistrictsByDivision,
} from "@/lib/bangladesh-locations";
import { TEA_TYPES } from "@/lib/tea-types";
import { SortOption, SourceFilter, TeaStall, TeaType } from "@/types/tea-stall";

function ExploreContent() {
  const { lang, t } = useLanguage();
  const { showToast } = useToast();
  const searchParams = useSearchParams();
  const shouldPromptLocate = searchParams.get("locate") === "1";

  const [stalls, setStalls] = useState<TeaStall[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStall, setSelectedStall] = useState<TeaStall | null>(null);

  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [focusCenter, setFocusCenter] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
  } | null>(null);
  const [locating, setLocating] = useState(false);
  const [permissionModalOpen, setPermissionModalOpen] = useState(shouldPromptLocate);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDivision, setSelectedDivision] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [selectedTeaType, setSelectedTeaType] = useState<TeaType | "">("");
  const [radiusMeters, setRadiusMeters] = useState<string>("");
  const [sortBy, setSortBy] = useState<SortOption>("highest_rated");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");

  // Mobile layout states: Map/List toggle + expandable bottom sheet
  const [mobileView, setMobileView] = useState<"map" | "list">("map");
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const [touchStartY, setTouchStartY] = useState<number | null>(null);

  const fetchStalls = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (userLocation) {
        params.set("lat", String(userLocation.lat));
        params.set("lng", String(userLocation.lng));
        if (radiusMeters) params.set("radius", radiusMeters);
      }
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      if (selectedDivision) params.set("division", selectedDivision);
      if (selectedDistrict) params.set("district", selectedDistrict);
      if (selectedTeaType) params.set("teaType", selectedTeaType);
      if (sourceFilter !== "all") params.set("source", sourceFilter);
      params.set("sort", userLocation && sortBy === "highest_rated" ? "nearest" : sortBy);
      params.set("limit", "60");

      const res = await fetch(`/api/stalls?${params.toString()}`);
      if (!res.ok) throw new Error("Failed");
      const data = (await res.json()) as { stalls: TeaStall[] };
      const nextStalls = data.stalls ?? [];
      setStalls(nextStalls);
      setSelectedStall((prev) =>
        prev && nextStalls.some((s) => s.id === prev.id) ? prev : null
      );
    } catch {
      showToast(t.common.error, "error");
    } finally {
      setLoading(false);
    }
  }, [userLocation, radiusMeters, searchQuery, selectedDivision, selectedDistrict, selectedTeaType, sortBy, sourceFilter, showToast, t.common.error]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchStalls();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchStalls]);

  const requestBrowserLocation = useCallback(() => {
    setPermissionModalOpen(false);
    if (!navigator.geolocation) {
      setPermissionDenied(true);
      return;
    }

    setLocating(true);
    setPermissionDenied(false);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setUserLocation(coords);
        setFocusCenter({ ...coords, zoom: 14 });
        setSortBy("nearest");
        setLocating(false);
        showToast(
          lang === "bn"
            ? "আপনার অবস্থান পাওয়া গেছে! কাছের দোকানগুলো দেখানো হচ্ছে।"
            : "Location found! Showing nearby tea stalls.",
          "success"
        );
      },
      () => {
        setLocating(false);
        setPermissionDenied(true);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [lang, showToast]);

  const handleDistrictSelect = (districtName: string) => {
    setSelectedDistrict(districtName);
    if (districtName) {
      const found = findDistrict(districtName);
      if (found) {
        setFocusCenter({ lat: found.lat, lng: found.lng, zoom: 12 });
      }
    }
  };

  const districtOptions = useMemo(
    () => getDistrictsByDivision(selectedDivision),
    [selectedDivision]
  );

  return (
    <div className="flex flex-col bg-[#faf7f0] lg:h-[calc(100vh-65px)]">
      {/* Top Filter & Control Bar */}
      <div className="border-b border-[#e2dac9] bg-white px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            {/* Search Box */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6d8575]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.explore.searchPlaceholder}
                className="w-full rounded-xl border border-[#e2dac9] bg-[#faf7f0] py-2 pl-9 pr-3 text-sm text-[#1b241e] focus:border-[#1a3a2a] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Division Select */}
            <select
              value={selectedDivision}
              onChange={(e) => {
                const nextDiv = e.target.value;
                setSelectedDivision(nextDiv);
                if (selectedDistrict) {
                  const allowed = getDistrictsByDivision(nextDiv);
                  if (!allowed.some((d) => d.nameBn === selectedDistrict)) {
                    setSelectedDistrict("");
                  }
                }
              }}
              aria-label={lang === "bn" ? "বিভাগ" : "Division"}
              className="rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-3 py-2 text-xs font-medium text-[#1b241e] focus:border-[#1a3a2a] focus:outline-none"
            >
              <option value="">{lang === "bn" ? "সকল বিভাগ" : "All Divisions"}</option>
              {BANGLADESH_DIVISIONS.map((div) => (
                <option key={div.nameEn} value={div.nameBn}>
                  {lang === "bn" ? div.nameBn : div.nameEn}
                </option>
              ))}
            </select>

            {/* District Select */}
            <select
              value={selectedDistrict}
              onChange={(e) => handleDistrictSelect(e.target.value)}
              aria-label={t.add.district}
              className="rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-3 py-2 text-xs font-medium text-[#1b241e] focus:border-[#1a3a2a] focus:outline-none"
            >
              <option value="">{t.common.allDistricts}</option>
              {districtOptions.map((d) => (
                <option key={d.nameEn} value={d.nameBn}>
                  {lang === "bn" ? d.nameBn : d.nameEn}
                </option>
              ))}
            </select>

            {/* Tea Type Filter */}
            <select
              value={selectedTeaType}
              onChange={(e) => setSelectedTeaType(e.target.value as TeaType | "")}
              aria-label={t.common.allTeas}
              className="rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-3 py-2 text-xs font-medium text-[#1b241e] focus:border-[#1a3a2a] focus:outline-none"
            >
              <option value="">{t.common.allTeas}</option>
              {TEA_TYPES.map((tea) => (
                <option key={tea.id} value={tea.id}>
                  {lang === "bn" ? tea.labelBn : tea.labelEn}
                </option>
              ))}
            </select>

            {/* Radius Filter when user location is active */}
            {userLocation && (
              <select
                value={radiusMeters}
                onChange={(e) => setRadiusMeters(e.target.value)}
                aria-label={lang === "bn" ? "দূরত্ব সীমা" : "Radius"}
                className="rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-3 py-2 text-xs font-medium text-[#1b241e] focus:border-[#1a3a2a] focus:outline-none"
              >
                <option value="">{lang === "bn" ? "যেকোনো দূরত্ব" : "Any distance"}</option>
                <option value="2000">{lang === "bn" ? "২ কিমি মধ্যে" : "Within 2 km"}</option>
                <option value="4000">{lang === "bn" ? "৪ কিমি মধ্যে" : "Within 4 km"}</option>
                <option value="5000">{lang === "bn" ? "৫ কিমি মধ্যে" : "Within 5 km"}</option>
                <option value="10000">{lang === "bn" ? "১০ কিমি মধ্যে" : "Within 10 km"}</option>
                <option value="25000">{lang === "bn" ? "২৫ কিমি মধ্যে" : "Within 25 km"}</option>
              </select>
            )}

            {/* Source Subgroup Filter */}
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as SourceFilter)}
              aria-label={lang === "bn" ? "রিভিউয়ের উৎস" : "Review Source"}
              className="rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-3 py-2 text-xs font-semibold text-[#1a3a2a] focus:border-[#1a3a2a] focus:outline-none"
            >
              <option value="all">{lang === "bn" ? "সব দোকান" : "All Stalls"}</option>
              <option value="public">
                {lang === "bn" ? "পাবলিক রিভিউ অনুযায়ী" : "According to Public"}
              </option>
              <option value="google_maps">
                {lang === "bn" ? "গুগল ম্যাপ রিভিউ অনুযায়ী" : "According to Google Maps"}
              </option>
            </select>

            {/* Sort Filter */}
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-2.5 py-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#56645b]" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label={t.search.sortBy}
                className="bg-transparent text-xs font-medium text-[#1b241e] focus:outline-none"
              >
                <option value="nearest">{t.search.sorts.nearest}</option>
                <option value="highest_rated">{t.search.sorts.highest_rated}</option>
                <option value="lowest_price">{t.search.sorts.lowest_price}</option>
                <option value="recently_added">{t.search.sorts.recently_added}</option>
                <option value="best_taste">{t.search.sorts.best_taste}</option>
                <option value="cleanest">{t.search.sorts.cleanest}</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setPermissionModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#e6ede8] px-3.5 py-2 text-xs font-semibold text-[#1a3a2a] hover:bg-[#d7e5db] transition-colors"
            >
              <LocateFixed className={`h-3.5 w-3.5 ${locating ? "animate-spin" : ""}`} />
              <span>{locating ? t.explore.locating : t.explore.locateMe}</span>
            </button>

            {/* Mobile Map/List Toggle */}
            <div className="inline-flex rounded-xl border border-[#e2dac9] bg-[#faf7f0] p-0.5 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileView("map")}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  mobileView === "map"
                    ? "bg-[#1a3a2a] text-[#faf7f0]"
                    : "text-[#56645b]"
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                <span>{t.explore.mapView}</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileView("list")}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  mobileView === "list"
                    ? "bg-[#1a3a2a] text-[#faf7f0]"
                    : "text-[#56645b]"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>{t.explore.listView}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Permission Denied Banner */}
      {permissionDenied && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-950 sm:px-6">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPinOff className="h-4 w-4 shrink-0 text-amber-700" />
              <span>
                <strong>{t.explore.permissionDeniedTitle}:</strong>{" "}
                {t.explore.permissionDeniedBody}
              </span>
            </div>
            <button
              type="button"
              onClick={requestBrowserLocation}
              className="rounded-lg bg-white px-2.5 py-1 font-semibold text-[#1a3a2a] border border-amber-300 hover:bg-amber-100"
            >
              {t.common.retry}
            </button>
          </div>
        </div>
      )}

      {/* Main Split View (Desktop) + Fullscreen Map / Bottom Sheet (Mobile) */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* Desktop Sidebar Results List */}
        <aside className="hidden w-[420px] shrink-0 flex-col border-r border-[#e2dac9] bg-[#faf7f0] lg:flex">
          <div className="flex items-center justify-between border-b border-[#e2dac9] px-4 py-3">
            <h1 className="text-sm font-bold text-[#1a3a2a]">
              {t.explore.title} ({stalls.length})
            </h1>
            <Link
              href="/add"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#b8543b] hover:underline"
            >
              <MapPinPlus className="h-3.5 w-3.5" />
              <span>{t.nav.add}</span>
            </Link>
          </div>

          <div className="tea-scroll flex-1 space-y-3 overflow-y-auto p-4">
            {loading ? (
              <>
                <TeaStallCardSkeleton />
                <TeaStallCardSkeleton />
                <TeaStallCardSkeleton />
              </>
            ) : stalls.length === 0 ? (
              <EmptyExploreState
                onClear={() => {
                  setSearchQuery("");
                  setSelectedDistrict("");
                  setSelectedTeaType("");
                }}
              />
            ) : (
              stalls.map((stall) => (
                <TeaStallCard
                  key={stall.id}
                  stall={stall}
                  selected={selectedStall?.id === stall.id}
                  onSelect={(s) => {
                    setSelectedStall(s);
                    setFocusCenter({ lat: s.latitude, lng: s.longitude, zoom: 16 });
                  }}
                />
              ))
            )}
          </div>
        </aside>

        {/* Map Pane (Desktop always visible; Mobile visible when mobileView === 'map') */}
        <div
          className={`relative flex-1 p-2 sm:p-3 ${
            mobileView === "map" ? "block" : "hidden lg:block"
          }`}
        >
          <InteractiveTeaMap
            stalls={stalls}
            selectedStall={selectedStall}
            onSelectStall={setSelectedStall}
            userLocation={userLocation}
            focusCenter={focusCenter}
            onRequestLocateMe={requestBrowserLocation}
            locating={locating}
            heightClass="h-[calc(100vh-195px)] lg:h-full"
          />

          {/* Mobile Draggable/Expandable Bottom Sheet */}
          {!selectedStall && (
            <div
              onTouchStart={(e) => setTouchStartY(e.touches[0]?.clientY ?? null)}
              onTouchEnd={(e) => {
                if (touchStartY === null) return;
                const endY = e.changedTouches[0]?.clientY ?? touchStartY;
                const delta = touchStartY - endY;
                if (delta > 40) setSheetExpanded(true);
                if (delta < -40) setSheetExpanded(false);
                setTouchStartY(null);
              }}
              className={`fixed inset-x-0 bottom-0 z-30 rounded-t-3xl border-t border-[#e2dac9] bg-[#faf7f0] shadow-2xl transition-all duration-300 lg:hidden ${
                sheetExpanded ? "h-[68vh]" : "h-28"
              }`}
            >
              <button
                type="button"
                onClick={() => setSheetExpanded((prev) => !prev)}
                className="flex w-full flex-col items-center py-2.5"
                aria-label="Toggle nearby stalls sheet"
              >
                <span className="h-1 w-10 rounded-full bg-[#cfc6b4]" />
                <span className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-[#1a3a2a]">
                  <span>
                    {t.explore.title} ({stalls.length})
                  </span>
                  {sheetExpanded ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronUp className="h-4 w-4" />
                  )}
                </span>
              </button>

              <div className="tea-scroll h-[calc(100%-52px)] space-y-3 overflow-y-auto px-4 pb-6">
                {loading ? (
                  <TeaStallCardSkeleton />
                ) : stalls.length === 0 ? (
                  <EmptyExploreState
                    onClear={() => {
                      setSearchQuery("");
                      setSelectedDistrict("");
                      setSelectedTeaType("");
                    }}
                  />
                ) : (
                  stalls.map((stall) => (
                    <TeaStallCard
                      key={stall.id}
                      stall={stall}
                      selected={false}
                      onSelect={(s) => {
                        setSelectedStall(s);
                        setSheetExpanded(false);
                        setFocusCenter({ lat: s.latitude, lng: s.longitude, zoom: 16 });
                      }}
                    />
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Mobile List View */}
        {mobileView === "list" && (
          <div className="flex-1 space-y-3 overflow-y-auto p-4 lg:hidden">
            {loading ? (
              <>
                <TeaStallCardSkeleton />
                <TeaStallCardSkeleton />
              </>
            ) : stalls.length === 0 ? (
              <EmptyExploreState
                onClear={() => {
                  setSearchQuery("");
                  setSelectedDistrict("");
                  setSelectedTeaType("");
                }}
              />
            ) : (
              stalls.map((stall) => (
                <TeaStallCard
                  key={stall.id}
                  stall={stall}
                  onSelect={(s) => {
                    setSelectedStall(s);
                    setMobileView("map");
                    setFocusCenter({ lat: s.latitude, lng: s.longitude, zoom: 16 });
                  }}
                />
              ))
            )}
          </div>
        )}
      </div>

      <LocationPermissionModal
        open={permissionModalOpen}
        onAllow={requestBrowserLocation}
        onDismiss={() => setPermissionModalOpen(false)}
      />
    </div>
  );
}

function EmptyExploreState({ onClear }: { onClear: () => void }) {
  const { t } = useLanguage();
  return (
    <div className="rounded-2xl border border-dashed border-[#cfc6b4] bg-white p-6 text-center">
      <p className="text-sm font-semibold text-[#1b241e]">{t.explore.noStallsNearby}</p>
      <div className="mt-4 flex flex-col gap-2">
        <Link
          href="/add"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1a3a2a] px-4 py-2 text-xs font-semibold text-[#faf7f0]"
        >
          <MapPinPlus className="h-3.5 w-3.5 text-[#e0a255]" />
          <span>{t.explore.noStallsCta}</span>
        </Link>
        <button
          type="button"
          onClick={onClear}
          className="rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-4 py-2 text-xs font-medium text-[#56645b]"
        >
          {t.common.clearFilters}
        </button>
      </div>
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl p-6">
          <TeaStallCardSkeleton />
        </div>
      }
    >
      <ExploreContent />
    </Suspense>
  );
}
