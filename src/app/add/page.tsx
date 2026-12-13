"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MapPinPlus,
  ShieldCheck,
} from "lucide-react";
import { CoordinateInputParser } from "@/components/CoordinateInputParser";
import { CoordinatePickerMap } from "@/components/CoordinatePickerMap";
import { StarInput } from "@/components/StarRating";
import { useToast } from "@/components/ToastProvider";
import { useLanguage } from "@/context/LanguageContext";
import {
  BANGLADESH_DIVISIONS,
  findDistrict,
  getDistrictsByDivision,
} from "@/lib/bangladesh-locations";
import { compressImageFile, formatFileSize } from "@/lib/image-compress";
import { TEA_TYPES } from "@/lib/tea-types";
import { TeaType } from "@/types/tea-stall";

export default function AddTeaStallPage() {
  const { lang, t } = useLanguage();
  const { showToast } = useToast();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [duplicateLink, setDuplicateLink] = useState<{ id: string; name: string } | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    id: string;
    status: string;
  } | null>(null);

  // Step 1: Basic Info
  const [name, setName] = useState("");
  const [division, setDivision] = useState("");
  const [district, setDistrict] = useState("");
  const [upazila, setUpazila] = useState("");
  const [address, setAddress] = useState("");
  const [description, setDescription] = useState("");

  // Step 2: Coordinates
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [confirmedLocation, setConfirmedLocation] = useState(false);

  // Step 3: Tea Quality & Ratings (Optional)
  const [teaPrice, setTeaPrice] = useState("");
  const [teaTypes, setTeaTypes] = useState<TeaType[]>([]);
  const [tasteRating, setTasteRating] = useState<number | null>(null);
  const [priceRating, setPriceRating] = useState<number | null>(null);
  const [envRating, setEnvRating] = useState<number | null>(null);
  const [cleanRating, setCleanRating] = useState<number | null>(null);
  const [serviceRating, setServiceRating] = useState<number | null>(null);
  const [reviewText, setReviewText] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [photoSizeNote, setPhotoSizeNote] = useState<string | null>(null);
  // Honeypot field
  const [website, setWebsite] = useState("");

  const filteredDistricts = useMemo(
    () => getDistrictsByDivision(division),
    [division]
  );

  const selectedDistrictObj = useMemo(
    () => (district ? findDistrict(district) : undefined),
    [district]
  );

  const toggleTeaType = (id: TeaType) => {
    setTeaTypes((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      showToast(
        lang === "bn"
          ? "ছবির সাইজ ১৫ মেগাবাইটের কম হতে হবে।"
          : "Photo must be under 15 MB.",
        "error"
      );
      return;
    }

    setCompressingPhoto(true);
    try {
      const result = await compressImageFile(file);
      if (result.compressedSize > 1024 * 1024) {
        showToast(
          lang === "bn"
            ? "কম্প্রেস করার পরও ছবি ১ মেগাবাইটের বেশি। অনুগ্রহ করে ছোট ছবি দিন।"
            : "Compressed photo still exceeds 1 MB. Please choose a smaller image.",
          "error"
        );
        return;
      }
      setPhotoFile(result.file);
      setPhotoPreview(URL.createObjectURL(result.file));
      if (result.compressedSize < result.originalSize) {
        setPhotoSizeNote(
          `${formatFileSize(result.originalSize)} → ${formatFileSize(result.compressedSize)}`
        );
      } else {
        setPhotoSizeNote(formatFileSize(result.compressedSize));
      }
    } catch {
      if (file.size > 1024 * 1024) {
        showToast(
          lang === "bn"
            ? "ছবিটি প্রসেস করা যায়নি। অনুগ্রহ করে ১ মেগাবাইটের কম ছবি দিন।"
            : "Could not compress image. Please choose an image under 1 MB.",
          "error"
        );
        return;
      }
      setPhotoFile(file);
      setPhotoPreview(URL.createObjectURL(file));
      setPhotoSizeNote(formatFileSize(file.size));
    } finally {
      setCompressingPhoto(false);
    }
  };

  const canProceedStep1 =
    name.trim().length >= 2 &&
    district.trim().length >= 2 &&
    upazila.trim().length >= 2 &&
    address.trim().length >= 3;

  const canProceedStep2 =
    latitude !== null && longitude !== null && confirmedLocation;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canProceedStep1 || !canProceedStep2) return;

    setSubmitting(true);
    setSubmitError(null);
    setDuplicateLink(null);

    try {
      const hasAnyRating =
        tasteRating || priceRating || envRating || cleanRating || serviceRating;
      const defaultFallback = hasAnyRating ? 3 : null;

      const payload = {
        name: name.trim(),
        district: district.trim(),
        upazila: upazila.trim(),
        address: address.trim(),
        description: description.trim() || null,
        latitude,
        longitude,
        tea_price: teaPrice ? Number(teaPrice) : null,
        tea_types: teaTypes,
        taste_rating: tasteRating ?? defaultFallback,
        price_rating: priceRating ?? defaultFallback,
        environment_rating: envRating ?? defaultFallback,
        cleanliness_rating: cleanRating ?? defaultFallback,
        service_rating: serviceRating ?? defaultFallback,
        review_text: reviewText.trim() || null,
        website,
      };

      let res: Response;
      if (photoFile) {
        const formData = new FormData();
        formData.append("payload", JSON.stringify(payload));
        formData.append("photo", photoFile);
        res = await fetch("/api/stalls", {
          method: "POST",
          body: formData,
        });
      } else {
        res = await fetch("/api/stalls", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }

      const data = (await res.json()) as {
        id?: string;
        status?: string;
        error?: string;
        code?: string;
        existingStallId?: string;
        existingStallName?: string;
      };

      if (!res.ok) {
        if (res.status === 409 && data.existingStallId) {
          setDuplicateLink({
            id: data.existingStallId,
            name: data.existingStallName || "Existing Stall",
          });
        }
        setSubmitError(
          data.error ||
            (lang === "bn"
              ? "দোকানটি সংরক্ষণ করা যায়নি।"
              : "Could not submit tea stall.")
        );
        return;
      }

      setSubmittedResult({
        id: data.id || "",
        status: data.status || "pending",
      });
      showToast(t.add.successTitle, "success");
    } catch {
      setSubmitError(t.common.error);
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedResult) {
    return (
      <div className="bg-tea-paper py-14">
        <div className="mx-auto max-w-xl px-4">
          <div className="rounded-3xl border border-[#e2dac9] bg-white p-8 text-center shadow-lg">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h1 className="mt-5 text-2xl font-bold text-[#142a1e]">
              {t.add.successTitle}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#56645b]">
              {submittedResult.status === "approved"
                ? t.add.successBodyAuto
                : t.add.successBodyQueue}
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
              {submittedResult.status === "approved" && submittedResult.id && (
                <Link
                  href={`/stall/${submittedResult.id}`}
                  className="rounded-xl bg-[#1a3a2a] px-5 py-3 text-sm font-semibold text-[#faf7f0] hover:bg-[#12291e]"
                >
                  {t.explore.viewDetails}
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  setSubmittedResult(null);
                  setStep(1);
                  setName("");
                  setAddress("");
                  setDescription("");
                  setLatitude(null);
                  setLongitude(null);
                  setConfirmedLocation(false);
                  setPhotoFile(null);
                  setPhotoPreview(null);
                }}
                className="rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-5 py-3 text-sm font-semibold text-[#1a3a2a] hover:bg-[#e6ede8]"
              >
                {t.add.addAnother}
              </button>
              <Link
                href="/"
                className="rounded-xl border border-[#e2dac9] bg-white px-5 py-3 text-sm font-semibold text-[#56645b] hover:bg-[#f2ece0]"
              >
                {t.add.backHome}
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-tea-paper py-10">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        {/* Header */}
        <div className="mb-8 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#d6ccb7] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1a3a2a]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#2f6347]" />
            <span>{t.add.noLoginBadge}</span>
          </div>
          <h1 className="mt-4 text-3xl font-bold text-[#142a1e] sm:text-4xl">
            {t.add.title}
          </h1>
          <p className="mt-2 text-sm text-[#56645b] sm:text-base">{t.add.subtitle}</p>
        </div>

        {/* Stepper Indicator */}
        <div className="mb-6 grid grid-cols-3 gap-2">
          {[
            { num: 1 as const, label: t.add.stepBasic },
            { num: 2 as const, label: t.add.stepLocation },
            { num: 3 as const, label: t.add.stepRatings },
          ].map((item) => {
            const active = step === item.num;
            const done = step > item.num;
            return (
              <button
                key={item.num}
                type="button"
                onClick={() => {
                  if (item.num === 1) setStep(1);
                  if (item.num === 2 && canProceedStep1) setStep(2);
                  if (item.num === 3 && canProceedStep1 && canProceedStep2) setStep(3);
                }}
                className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                  active
                    ? "border-[#1a3a2a] bg-[#1a3a2a] text-[#faf7f0]"
                    : done
                      ? "border-[#2f6347]/40 bg-[#e6ede8] text-[#1a3a2a]"
                      : "border-[#e2dac9] bg-white text-[#56645b]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-[#e2dac9] bg-white p-6 shadow-sm sm:p-8"
        >
          {/* Honeypot anti-spam field */}
          <div className="hidden" aria-hidden="true">
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          {/* STEP 1: Basic Information */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#1b241e]">
                  {t.add.stallName} <span className="text-[#b8543b]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.add.stallNamePlaceholder}
                  className="w-full rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-4 py-2.5 text-sm text-[#1b241e] focus:border-[#1a3a2a] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#1b241e]">
                    {lang === "bn" ? "বিভাগ" : "Division"}
                  </label>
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
                    className="w-full rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-4 py-2.5 text-sm text-[#1b241e] focus:border-[#1a3a2a] focus:bg-white focus:outline-none"
                  >
                    <option value="">
                      {lang === "bn" ? "সকল বিভাগ" : "All Divisions"}
                    </option>
                    {BANGLADESH_DIVISIONS.map((div) => (
                      <option key={div.nameEn} value={div.nameBn}>
                        {lang === "bn"
                          ? `${div.nameBn} (${div.nameEn})`
                          : `${div.nameEn} (${div.nameBn})`}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#1b241e]">
                    {t.add.district} <span className="text-[#b8543b]">*</span>
                  </label>
                  <select
                    required
                    value={district}
                    onChange={(e) => {
                      const nextDist = e.target.value;
                      setDistrict(nextDist);
                      const found = nextDist ? findDistrict(nextDist) : undefined;
                      if (found && !division) {
                        setDivision(found.divisionBn);
                      }
                    }}
                    className="w-full rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-4 py-2.5 text-sm text-[#1b241e] focus:border-[#1a3a2a] focus:bg-white focus:outline-none"
                  >
                    <option value="">{t.add.selectDistrict}</option>
                    {filteredDistricts.map((d) => (
                      <option key={d.nameEn} value={d.nameBn}>
                        {lang === "bn"
                          ? `${d.nameBn} (${d.nameEn})`
                          : `${d.nameEn} (${d.nameBn})`}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#1b241e]">
                    {t.add.upazila} <span className="text-[#b8543b]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={upazila}
                    onChange={(e) => setUpazila(e.target.value)}
                    placeholder={t.add.upazilaPlaceholder}
                    className="w-full rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-4 py-2.5 text-sm text-[#1b241e] focus:border-[#1a3a2a] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {selectedDistrictObj && selectedDistrictObj.popularAreas.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-[#6d8575]">
                    {lang === "bn" ? "জনপ্রিয় এলাকা:" : "Suggestions:"}
                  </span>
                  {selectedDistrictObj.popularAreas.map((area) => (
                    <button
                      key={area.en}
                      type="button"
                      onClick={() => setUpazila(lang === "bn" ? area.bn : area.en)}
                      className="rounded-full bg-[#f2ece0] px-2.5 py-1 text-[11px] font-medium text-[#1b241e] hover:bg-[#e6ede8]"
                    >
                      {lang === "bn" ? area.bn : area.en}
                    </button>
                  ))}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#1b241e]">
                  {t.add.address} <span className="text-[#b8543b]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={t.add.addressPlaceholder}
                  className="w-full rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-4 py-2.5 text-sm text-[#1b241e] focus:border-[#1a3a2a] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#1b241e]">
                  {t.add.description}
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t.add.descriptionPlaceholder}
                  className="w-full rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-4 py-2.5 text-sm text-[#1b241e] focus:border-[#1a3a2a] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  disabled={!canProceedStep1}
                  onClick={() => {
                    if (latitude === null && selectedDistrictObj) {
                      setLatitude(selectedDistrictObj.lat);
                      setLongitude(selectedDistrictObj.lng);
                    }
                    setStep(2);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1a3a2a] px-6 py-2.5 text-sm font-semibold text-[#faf7f0] disabled:opacity-40 hover:bg-[#12291e]"
                >
                  <span>{t.common.next}</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: Location & Coordinates */}
          {step === 2 && (
            <div className="space-y-5">
              <CoordinateInputParser
                latitude={latitude}
                longitude={longitude}
                onCoordinatesChange={(lat, lng) => {
                  setLatitude(lat);
                  setLongitude(lng);
                }}
              />

              <CoordinatePickerMap
                latitude={latitude}
                longitude={longitude}
                onPick={(lat, lng) => {
                  setLatitude(lat);
                  setLongitude(lng);
                }}
              />

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#e2dac9] bg-[#faf7f0] p-3.5 text-xs sm:text-sm">
                <input
                  type="checkbox"
                  checked={confirmedLocation}
                  onChange={(e) => setConfirmedLocation(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[#1a3a2a]"
                />
                <span className="font-medium text-[#1b241e]">
                  {t.add.confirmLocation}
                </span>
              </label>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2dac9] bg-white px-4 py-2.5 text-sm font-semibold text-[#1b241e] hover:bg-[#f2ece0]"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>{t.common.prev}</span>
                </button>

                <button
                  type="button"
                  disabled={!canProceedStep2}
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1a3a2a] px-6 py-2.5 text-sm font-semibold text-[#faf7f0] disabled:opacity-40 hover:bg-[#12291e]"
                >
                  <span>{t.common.next}</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Tea Quality, Ratings & Photo */}
          {step === 3 && (
            <div className="space-y-6">
              <p className="rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-3.5 py-2.5 text-xs text-[#56645b]">
                {t.add.optionalRatingsNote}
              </p>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#1b241e]">
                    {t.add.teaPrice}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={2000}
                    value={teaPrice}
                    onChange={(e) => setTeaPrice(e.target.value)}
                    placeholder={lang === "bn" ? "যেমন: ১০ বা ১৫" : "e.g. 10 or 15"}
                    className="w-full rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-4 py-2.5 text-sm text-[#1b241e] focus:border-[#1a3a2a] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-[#1b241e]">
                    {t.add.photoUpload}
                  </label>
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#b7c6ba] bg-[#faf7f0] px-4 py-2.5 text-xs font-semibold text-[#1a3a2a] hover:bg-[#e6ede8]">
                    <Camera className="h-4 w-4" />
                    <span>
                      {compressingPhoto
                        ? lang === "bn"
                          ? "ছবি কম্প্রেস হচ্ছে..."
                          : "Compressing..."
                        : photoFile
                          ? photoFile.name
                          : lang === "bn"
                            ? "ছবি নির্বাচন করুন"
                            : "Choose Photo"}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {photoPreview && (
                <div className="relative inline-block">
                  <img
                    src={photoPreview}
                    alt="Preview"
                    className="h-28 w-40 rounded-xl border border-[#e2dac9] object-cover"
                  />
                  {photoSizeNote && (
                    <p className="mt-1 text-[11px] font-medium text-[#1a3a2a]">
                      {lang === "bn" ? "সাইজ: " : "Size: "}
                      {photoSizeNote}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoFile(null);
                      setPhotoPreview(null);
                      setPhotoSizeNote(null);
                    }}
                    className="mt-1 block text-xs font-medium text-red-600 hover:underline"
                  >
                    {lang === "bn" ? "ছবি সরান" : "Remove photo"}
                  </button>
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#1b241e]">
                  {t.add.teaTypes}
                </label>
                <div className="flex flex-wrap gap-2">
                  {TEA_TYPES.map((tea) => {
                    const selected = teaTypes.includes(tea.id);
                    return (
                      <button
                        key={tea.id}
                        type="button"
                        onClick={() => toggleTeaType(tea.id)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                          selected
                            ? "border-[#1a3a2a] bg-[#1a3a2a] text-[#faf7f0]"
                            : "border-[#e2dac9] bg-[#faf7f0] text-[#1b241e] hover:bg-[#e6ede8]"
                        }`}
                      >
                        {lang === "bn" ? tea.labelBn : tea.labelEn}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <StarInput
                  label={t.ratings.taste}
                  value={tasteRating}
                  onChange={setTasteRating}
                  optional
                />
                <StarInput
                  label={t.ratings.price}
                  value={priceRating}
                  onChange={setPriceRating}
                  optional
                />
                <StarInput
                  label={t.ratings.environment}
                  value={envRating}
                  onChange={setEnvRating}
                  optional
                />
                <StarInput
                  label={t.ratings.cleanliness}
                  value={cleanRating}
                  onChange={setCleanRating}
                  optional
                />
                <StarInput
                  label={t.ratings.service}
                  value={serviceRating}
                  onChange={setServiceRating}
                  optional
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#1b241e]">
                  {t.add.writtenReview}
                </label>
                <textarea
                  rows={3}
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder={
                    lang === "bn"
                      ? "চা, পরিবেশ বা আড্ডা নিয়ে আপনার ছোট্ট অভিজ্ঞতা লিখুন..."
                      : "Share a brief note about the tea, taste, or vibe..."
                  }
                  className="w-full rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-4 py-2.5 text-sm text-[#1b241e] focus:border-[#1a3a2a] focus:bg-white focus:outline-none"
                />
              </div>

              {submitError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-950">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    <div className="space-y-1">
                      <p className="font-semibold">{submitError}</p>
                      {duplicateLink && (
                        <Link
                          href={`/stall/${duplicateLink.id}`}
                          className="inline-block font-semibold text-[#1a3a2a] underline"
                        >
                          {duplicateLink.name} →
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2dac9] bg-white px-4 py-2.5 text-sm font-semibold text-[#1b241e] hover:bg-[#f2ece0]"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>{t.common.prev}</span>
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1a3a2a] px-6 py-3 text-sm font-semibold text-[#faf7f0] shadow-md hover:bg-[#12291e] disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <MapPinPlus className="h-4 w-4 text-[#e0a255]" />
                  )}
                  <span>{submitting ? t.add.submitting : t.add.submit}</span>
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
