"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Coffee,
  Copy,
  ExternalLink,
  Flag,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  Share2,
  Star,
  X,
} from "lucide-react";
import { InteractiveTeaMap } from "@/components/InteractiveTeaMap";
import { RatingBadge, RatingBreakdownPanel, StarInput } from "@/components/StarRating";
import { useToast } from "@/components/ToastProvider";
import { useLanguage } from "@/context/LanguageContext";
import {
  buildGoogleMapsDirectionsUrl,
  formatDistance,
  haversineDistanceMeters,
} from "@/lib/geo";
import { formatCurrencyBDT, REPORT_REASONS, TEA_TYPE_MAP } from "@/lib/tea-types";
import { ReportReason, TeaStallDetail } from "@/types/tea-stall";

export function StallDetailsClient({
  initialStall,
}: {
  initialStall: TeaStallDetail;
}) {
  const { lang, t } = useLanguage();
  const { showToast } = useToast();

  const [stall, setStall] = useState<TeaStallDetail>(initialStall);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [copiedCoords, setCopiedCoords] = useState(false);

  // Review Form State
  const [taste, setTaste] = useState(5);
  const [price, setPrice] = useState(5);
  const [environment, setEnvironment] = useState(4);
  const [cleanliness, setCleanliness] = useState(4);
  const [service, setService] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [website, setWebsite] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);
  const [reviewTab, setReviewTab] = useState<"public" | "google_maps">(
    initialStall.reviews.length > 0 || !initialStall.google_maps ? "public" : "google_maps"
  );

  // Report Modal State
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<ReportReason>("wrong_location");
  const [reportDesc, setReportDesc] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);

  const locateUserForDistance = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      () => {
        showToast(
          lang === "bn"
            ? "লোকেশন অনুমতি পাওয়া যায়নি।"
            : "Location permission denied.",
          "info"
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  useEffect(() => {
    if (navigator.permissions) {
      navigator.permissions
        .query({ name: "geolocation" as PermissionName })
        .then((res) => {
          if (res.state === "granted") {
            locateUserForDistance();
          }
        })
        .catch(() => {
          // Ignore unsupported browser permission checks
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const computedDistance =
    userLocation != null
      ? haversineDistanceMeters(
          userLocation.lat,
          userLocation.lng,
          stall.latitude,
          stall.longitude
        )
      : stall.distance_meters;

  const handleCopyCoords = async () => {
    const coordText = `${stall.latitude.toFixed(6)}, ${stall.longitude.toFixed(6)}`;
    try {
      await navigator.clipboard.writeText(coordText);
      setCopiedCoords(true);
      setTimeout(() => setCopiedCoords(false), 2000);
    } catch {
      showToast(coordText, "info");
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${stall.name} — ${t.brandName}`,
          text: `${stall.name} (${stall.upazila}, ${stall.district})`,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast(
        lang === "bn" ? "লিংক কপি করা হয়েছে!" : "Stall link copied!",
        "success"
      );
    } catch {
      showToast(shareUrl, "info");
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      const res = await fetch(`/api/stalls/${stall.id}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taste_rating: taste,
          price_rating: price,
          environment_rating: environment,
          cleanliness_rating: cleanliness,
          service_rating: service,
          review_text: reviewText.trim() || null,
          website,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        code?: string;
        retryAfterSeconds?: number;
      };
      if (!res.ok) {
        let errorMsg = data.error || t.common.error;
        if (res.status === 429) {
          if (data.code === "STALL_REVIEW_COOLDOWN") {
            errorMsg =
              lang === "bn"
                ? "আপনি ইতিমধ্যে এই চায়ের দোকানে সম্প্রতি রিভিউ দিয়েছেন। ২৪ ঘণ্টা পর আবার চেষ্টা করুন।"
                : "You have already reviewed this tea stall recently. Please try again after 24 hours.";
            setReviewNotice(errorMsg);
          } else if (data.code === "REVIEW_COOLDOWN") {
            const secs = data.retryAfterSeconds ?? 60;
            errorMsg =
              lang === "bn"
                ? `পরপর রিভিউ দেওয়া যাবে না। অনুগ্রহ করে ${secs} সেকেন্ড পর চেষ্টা করুন।`
                : `Please wait ${secs} seconds before submitting another review.`;
          } else if (data.code === "DUPLICATE_REVIEW") {
            errorMsg =
              lang === "bn"
                ? "একই রিভিউ বারবার দেওয়া যাবে না।"
                : "Duplicate review is not allowed.";
          } else {
            errorMsg =
              lang === "bn"
                ? "অল্প সময়ে অনেকগুলো রিভিউ দেওয়া হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।"
                : "Too many reviews submitted in a short time. Please try again later.";
          }
        }
        showToast(errorMsg, "error");
        return;
      }

      const refreshed = await fetch(`/api/stalls/${stall.id}`);
      if (refreshed.ok) {
        const refreshedData = (await refreshed.json()) as { stall: TeaStallDetail };
        setStall(refreshedData.stall);
      }

      setReviewText("");
      setReviewNotice(
        lang === "bn"
          ? "আপনার রিভিউ যুক্ত হয়েছে। স্প্যাম প্রতিরোধে প্রতি ২৪ ঘণ্টায় একটি দোকানে একটি রিভিউ দেওয়া যায়।"
          : "Your review has been added. To prevent spam, one review per stall is allowed every 24 hours."
      );
      showToast(
        lang === "bn" ? "আপনার রিভিউ যুক্ত হয়েছে!" : "Your review has been added!",
        "success"
      );
    } catch {
      showToast(t.common.error, "error");
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReport(true);
    try {
      const res = await fetch(`/api/stalls/${stall.id}/reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          report_reason: reportReason,
          description: reportDesc.trim() || null,
          website: "",
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || t.common.error, "error");
        return;
      }

      setReportOpen(false);
      setReportDesc("");
      showToast(
        lang === "bn"
          ? "রিপোর্ট জমা হয়েছে। তথ্য যাচাই করা হবে।"
          : "Report submitted. Thank you for helping keep the map accurate.",
        "success"
      );
    } catch {
      showToast(t.common.error, "error");
    } finally {
      setSubmittingReport(false);
    }
  };

  return (
    <div className="bg-tea-paper py-8 sm:py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav className="mb-5 flex items-center gap-2 text-xs text-[#56645b]">
          <Link href="/" className="hover:underline">
            {t.nav.home}
          </Link>
          <span>/</span>
          <Link href="/explore" className="hover:underline">
            {t.nav.explore}
          </Link>
          <span>/</span>
          <span className="truncate font-semibold text-[#1b241e]">{stall.name}</span>
        </nav>

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left Column: Main Info, Breakdown, Reviews */}
          <div className="space-y-6 lg:col-span-7">
            {/* Hero Info Card */}
            <section className="rounded-3xl border border-[#e2dac9] bg-white p-6 shadow-xs sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <RatingBadge rating={stall.avg_rating} reviewCount={stall.review_count} />
                    {stall.google_maps && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
                        <span className="font-bold">G</span>
                        <span>★ {stall.google_maps.rating.toFixed(1)}</span>
                        <span className="text-blue-600/80">
                          ({stall.google_maps.review_count.toLocaleString()}{" "}
                          {lang === "bn" ? "গুগল ম্যাপ" : "Google Maps"})
                        </span>
                      </span>
                    )}
                    {stall.weighted_rating > 0 && (
                      <span className="rounded-md bg-[#faf7f0] border border-[#e2dac9] px-2 py-0.5 text-[11px] font-medium text-[#56645b]">
                        {t.ratings.weighted}: {stall.weighted_rating.toFixed(2)}
                      </span>
                    )}
                    {stall.tea_price !== null && (
                      <span className="rounded-md bg-[#b8543b]/10 px-2.5 py-0.5 text-xs font-bold text-[#b8543b]">
                        {formatCurrencyBDT(stall.tea_price, lang)} {t.common.bdtPerCup}
                      </span>
                    )}
                  </div>

                  <h1 className="mt-3 text-2xl font-bold text-[#142a1e] sm:text-3xl">
                    {stall.name}
                  </h1>

                  <p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-[#2f6347]">
                    <MapPin className="h-4 w-4 shrink-0" />
                    <span>
                      {stall.upazila}, {stall.district}
                    </span>
                  </p>
                  <p className="mt-1 text-sm text-[#56645b]">{stall.address}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleShare}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-3 py-2 text-xs font-semibold text-[#1b241e] hover:bg-[#e6ede8]"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>{t.details.share}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setReportOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2dac9] bg-white px-3 py-2 text-xs font-semibold text-[#b8543b] hover:bg-red-50"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    <span>{t.details.report}</span>
                  </button>
                </div>
              </div>

              {stall.description && (
                <p className="mt-4 rounded-2xl bg-[#faf7f0] p-4 text-sm leading-relaxed text-[#1b241e]">
                  {stall.description}
                </p>
              )}

              {stall.tea_types.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {stall.tea_types.map((teaId) => {
                    const meta = TEA_TYPE_MAP[teaId];
                    if (!meta) return null;
                    return (
                      <span
                        key={teaId}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#e6ede8] px-3 py-1 text-xs font-semibold text-[#1a3a2a]"
                      >
                        <Coffee className="h-3.5 w-3.5" />
                        {lang === "bn" ? meta.labelBn : meta.labelEn}
                      </span>
                    );
                  })}
                </div>
              )}

              {/* Photos Gallery */}
              {stall.photos.length > 0 && (
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {stall.photos.map((photo) => (
                    <img
                      key={photo.id}
                      src={photo.image_url}
                      alt={stall.name}
                      className="h-32 w-full rounded-2xl border border-[#e2dac9] object-cover"
                    />
                  ))}
                </div>
              )}
            </section>

            {/* 5-Category Rating Breakdown */}
            <section className="rounded-3xl border border-[#e2dac9] bg-white p-6 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#142a1e]">
                  {t.ratings.overall}
                </h2>
                <span className="text-xs font-semibold text-[#56645b]">
                  {stall.review_count} {t.ratings.reviewsCount}
                </span>
              </div>
              <RatingBreakdownPanel breakdown={stall.rating_breakdown} />
            </section>

            {/* Add Review Form */}
            <section className="rounded-3xl border border-[#e2dac9] bg-white p-6 shadow-xs">
              <h2 className="text-lg font-bold text-[#142a1e]">{t.details.addReview}</h2>
              <p className="mt-1 text-xs text-[#56645b]">{t.add.noLoginBadge}</p>
              {reviewNotice && (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
                  {reviewNotice}
                </div>
              )}

              <form onSubmit={handleSubmitReview} className="mt-4 space-y-3">
                <input
                  type="text"
                  name="website"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  className="hidden"
                  tabIndex={-1}
                  autoComplete="off"
                />
                <StarInput label={t.ratings.taste} value={taste} onChange={setTaste} />
                <StarInput label={t.ratings.price} value={price} onChange={setPrice} />
                <StarInput
                  label={t.ratings.environment}
                  value={environment}
                  onChange={setEnvironment}
                />
                <StarInput
                  label={t.ratings.cleanliness}
                  value={cleanliness}
                  onChange={setCleanliness}
                />
                <StarInput label={t.ratings.service} value={service} onChange={setService} />

                <textarea
                  rows={3}
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder={
                    lang === "bn"
                      ? "এই দোকানের চা সম্পর্কে আপনার মতামত লিখুন (ঐচ্ছিক)..."
                      : "Write your experience about this tea stall (optional)..."
                  }
                  className="w-full rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-4 py-2.5 text-sm text-[#1b241e] focus:border-[#1a3a2a] focus:bg-white focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={submittingReview}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1a3a2a] px-5 py-2.5 text-sm font-semibold text-[#faf7f0] hover:bg-[#12291e] disabled:opacity-60"
                >
                  {submittingReview && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{t.details.submitReview}</span>
                </button>
              </form>
            </section>

            {/* Community & Google Maps Reviews Section */}
            <section className="rounded-3xl border border-[#e2dac9] bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-[#142a1e]">
                  {lang === "bn" ? "রিভিউ ও অভিজ্ঞতা" : "Reviews & Experiences"}
                </h2>
                {stall.google_maps && (
                  <div className="inline-flex rounded-xl border border-[#e2dac9] bg-[#faf7f0] p-1">
                    <button
                      type="button"
                      onClick={() => setReviewTab("public")}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                        reviewTab === "public"
                          ? "bg-[#1a3a2a] text-[#faf7f0]"
                          : "text-[#1b241e] hover:bg-[#e6ede8]"
                      }`}
                    >
                      {lang === "bn"
                        ? `পাবলিক রিভিউ (${stall.reviews.length})`
                        : `Public (${stall.reviews.length})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewTab("google_maps")}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                        reviewTab === "google_maps"
                          ? "bg-blue-700 text-white"
                          : "text-blue-900 hover:bg-blue-50"
                      }`}
                    >
                      {lang === "bn"
                        ? `গুগল ম্যাপ (${stall.google_maps.review_count.toLocaleString()})`
                        : `Google Maps (${stall.google_maps.review_count.toLocaleString()})`}
                    </button>
                  </div>
                )}
              </div>

              {reviewTab === "google_maps" && stall.google_maps ? (
                <div className="mt-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue-200 bg-blue-50/70 p-4">
                    <div>
                      <p className="text-xs font-semibold text-blue-900">
                        {lang === "bn"
                          ? "গুগল ম্যাপস রেটিং সারসংক্ষেপ"
                          : "Google Maps Rating Summary"}
                      </p>
                      <p className="mt-1 text-lg font-bold text-blue-950">
                        ★ {stall.google_maps.rating.toFixed(1)} / 5.0{" "}
                        <span className="text-xs font-medium text-blue-700">
                          ({stall.google_maps.review_count.toLocaleString()}{" "}
                          {lang === "bn" ? "টি রিভিউ" : "reviews"})
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReviewTab("public")}
                      className="rounded-lg border border-blue-300 bg-white px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-100"
                    >
                      {lang === "bn"
                        ? "পাবলিক রিভিউ দেখুন"
                        : "Switch to Public Reviews"}
                    </button>
                  </div>

                  {stall.google_maps.reviews.map((grev, idx) => (
                    <div
                      key={`${grev.author}-${idx}`}
                      className="rounded-2xl border border-blue-100 bg-[#f8fbff] p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-[11px] font-bold text-blue-800">
                            G
                          </span>
                          <span className="text-xs font-bold text-[#1b241e]">{grev.author}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-md bg-blue-700 px-2 py-0.5 text-xs font-semibold text-white">
                            <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                            {grev.rating.toFixed(1)}
                          </span>
                          {grev.relative_time && (
                            <span className="text-[11px] text-[#6d8575]">
                              {grev.relative_time}
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="mt-2.5 text-sm leading-relaxed text-[#1b241e]">
                        {grev.text}
                      </p>
                    </div>
                  ))}
                </div>
              ) : stall.reviews.length === 0 ? (
                <p className="mt-4 text-sm text-[#56645b]">{t.details.noReviews}</p>
              ) : (
                <div className="mt-4 space-y-4">
                  {stall.reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-2xl border border-[#f2ece0] bg-[#faf7f0] p-4"
                    >
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#1a3a2a] px-2 py-0.5 text-xs font-semibold text-[#faf7f0]">
                          <Star className="h-3 w-3 fill-[#e0a255] text-[#e0a255]" />
                          {rev.overall_rating.toFixed(1)}
                        </span>
                        <span className="text-[11px] text-[#6d8575]">
                          {new Date(rev.created_at).toLocaleDateString(
                            lang === "bn" ? "bn-BD" : "en-US"
                          )}
                        </span>
                      </div>

                      {rev.review_text && (
                        <p className="mt-2.5 text-sm leading-relaxed text-[#1b241e]">
                          {rev.review_text}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-[#56645b]">
                        <span>
                          {t.ratings.taste}: {rev.taste_rating}/5
                        </span>
                        <span>•</span>
                        <span>
                          {t.ratings.price}: {rev.price_rating}/5
                        </span>
                        <span>•</span>
                        <span>
                          {t.ratings.environment}: {rev.environment_rating}/5
                        </span>
                        <span>•</span>
                        <span>
                          {t.ratings.cleanliness}: {rev.cleanliness_rating}/5
                        </span>
                        <span>•</span>
                        <span>
                          {t.ratings.service}: {rev.service_rating}/5
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Mini Map, Coordinates, Navigation */}
          <aside className="space-y-5 lg:col-span-5">
            <div className="sticky top-24 space-y-5">
              <div className="rounded-3xl border border-[#e2dac9] bg-white p-4 shadow-xs">
                <InteractiveTeaMap
                  stalls={[stall]}
                  selectedStall={stall}
                  onSelectStall={() => {}}
                  userLocation={userLocation}
                  focusCenter={{ lat: stall.latitude, lng: stall.longitude, zoom: 16 }}
                  heightClass="h-80"
                  hideOverlayCard
                />

                <div className="mt-4 space-y-3">
                  {/* Distance */}
                  <div className="flex items-center justify-between rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-3.5 py-2.5">
                    {computedDistance !== undefined ? (
                      <div>
                        <p className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1a3a2a]">
                          <Navigation className="h-4 w-4 text-[#2f6347]" />
                          <span>{formatDistance(computedDistance, lang)}</span>
                        </p>
                        <p className="text-[11px] text-[#6d8575]">
                          {t.explore.straightLineNote}
                        </p>
                      </div>
                    ) : (
                      <span className="text-xs text-[#56645b]">
                        {lang === "bn"
                          ? "আপনার অবস্থান থেকে দূরত্ব মাপুন"
                          : "Measure distance from your position"}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={locateUserForDistance}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#e6ede8] px-2.5 py-1.5 text-xs font-semibold text-[#1a3a2a] hover:bg-[#d6e4da]"
                    >
                      <LocateFixed className="h-3.5 w-3.5" />
                      <span>{t.explore.locateMe}</span>
                    </button>
                  </div>

                  {/* Coordinates */}
                  <div className="flex items-center justify-between rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-3.5 py-2.5">
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-[#6d8575]">
                        {t.details.coordinates}
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#1b241e]">
                        {stall.latitude.toFixed(6)}, {stall.longitude.toFixed(6)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyCoords}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#e2dac9] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1b241e] hover:bg-[#f2ece0]"
                    >
                      {copiedCoords ? (
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedCoords ? t.details.copied : t.details.copyCoords}</span>
                    </button>
                  </div>

                  {/* External Google Maps Directions Button */}
                  <a
                    href={buildGoogleMapsDirectionsUrl({
                      destLat: stall.latitude,
                      destLng: stall.longitude,
                      originLat: userLocation?.lat,
                      originLng: userLocation?.lng,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1a3a2a] px-4 py-3 text-sm font-semibold text-[#faf7f0] shadow-md hover:bg-[#12291e] transition-colors"
                  >
                    <ExternalLink className="h-4 w-4 text-[#e0a255]" />
                    <span>{t.explore.openInGoogleMaps}</span>
                  </a>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Report Modal */}
      {reportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#142a1f]/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-[#e2dac9] bg-[#faf7f0] p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setReportOpen(false)}
              className="absolute right-4 top-4 rounded-lg p-1 text-[#56645b] hover:bg-[#e6ede8]"
              aria-label={t.common.close}
            >
              <X className="h-4 w-4" />
            </button>

            <h3 className="text-lg font-bold text-[#142a1e]">{t.details.report}</h3>
            <form onSubmit={handleSubmitReport} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#1b241e]">
                  {lang === "bn" ? "সমস্যার ধরন" : "Reason"}
                </label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value as ReportReason)}
                  className="w-full rounded-xl border border-[#e2dac9] bg-white px-3 py-2.5 text-sm text-[#1b241e]"
                >
                  {REPORT_REASONS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {lang === "bn" ? r.labelBn : r.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#1b241e]">
                  {lang === "bn" ? "বিস্তারিত (ঐচ্ছিক)" : "Details (optional)"}
                </label>
                <textarea
                  rows={3}
                  value={reportDesc}
                  onChange={(e) => setReportDesc(e.target.value)}
                  className="w-full rounded-xl border border-[#e2dac9] bg-white px-3 py-2 text-sm text-[#1b241e]"
                />
              </div>

              <button
                type="submit"
                disabled={submittingReport}
                className="w-full rounded-xl bg-[#b8543b] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#9c4530] disabled:opacity-60"
              >
                {submittingReport
                  ? t.add.submitting
                  : lang === "bn"
                    ? "রিপোর্ট জমা দিন"
                    : "Submit Report"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
