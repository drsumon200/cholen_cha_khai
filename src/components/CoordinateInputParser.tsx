"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  Compass,
  Loader2,
  LocateFixed,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { isWithinBangladesh, parseCoordinates } from "@/lib/geo";
import { CoordinateParseResult } from "@/types/tea-stall";

export function CoordinateInputParser({
  latitude,
  longitude,
  onCoordinatesChange,
}: {
  latitude: number | null;
  longitude: number | null;
  onCoordinatesChange: (lat: number | null, lng: number | null) => void;
}) {
  const { lang, t } = useLanguage();
  const [rawInput, setRawInput] = useState("");
  const [parseState, setParseState] = useState<CoordinateParseResult | null>(null);
  const [resolving, setResolving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const handleInputChange = async (value: string) => {
    setRawInput(value);
    setGeoError(null);

    if (!value.trim()) {
      setParseState(null);
      return;
    }

    const parsed = parseCoordinates(value);
    setParseState(parsed);

    if (parsed.valid && parsed.latitude != null && parsed.longitude != null) {
      onCoordinatesChange(parsed.latitude, parsed.longitude);
      return;
    }

    if (parsed.needsRemoteResolve) {
      setResolving(true);
      try {
        const res = await fetch("/api/resolve-map-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: value.trim() }),
        });
        const data = (await res.json()) as {
          parsed?: CoordinateParseResult;
          error?: string;
        };
        if (res.ok && data.parsed) {
          setParseState(data.parsed);
          if (data.parsed.valid && data.parsed.latitude != null && data.parsed.longitude != null) {
            onCoordinatesChange(data.parsed.latitude, data.parsed.longitude);
          }
        } else {
          setGeoError(
            data.error ||
              (lang === "bn"
                ? "শর্ট লিংকটি থেকে কো-অর্ডিনেট বের করা যায়নি। পূর্ণ Google Maps লিংক বা দশমিক মান পেস্ট করুন।"
                : "Could not extract coordinates from short link. Paste full coordinates or URL.")
          );
        }
      } catch {
        setGeoError(
          lang === "bn"
            ? "লিংক বিশ্লেষণ করা যায়নি।"
            : "Could not resolve Google Maps link."
        );
      } finally {
        setResolving(false);
      }
    }
  };

  const handleSwapCoordinates = () => {
    if (parseState?.latitude != null && parseState?.longitude != null) {
      const swappedLat = parseState.longitude;
      const swappedLng = parseState.latitude;
      if (isWithinBangladesh(swappedLat, swappedLng)) {
        const nextText = `${swappedLat.toFixed(6)}, ${swappedLng.toFixed(6)}`;
        setRawInput(nextText);
        setParseState({
          valid: true,
          withinBangladesh: true,
          latitude: Number(swappedLat.toFixed(6)),
          longitude: Number(swappedLng.toFixed(6)),
          format: "decimal",
        });
        onCoordinatesChange(Number(swappedLat.toFixed(6)), Number(swappedLng.toFixed(6)));
      }
    }
  };

  const handleUseGps = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError(
        lang === "bn"
          ? "আপনার ব্রাউজারে GPS লোকেশন সাপোর্ট নেই।"
          : "Geolocation is not supported by your browser."
      );
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLocating(false);

        if (!isWithinBangladesh(lat, lng)) {
          setGeoError(
            lang === "bn"
              ? `আপনার GPS অবস্থান (${lat}, ${lng}) বাংলাদেশের সীমার বাইরে দেখাচ্ছে।`
              : `Your GPS coordinates (${lat}, ${lng}) appear to be outside Bangladesh.`
          );
          return;
        }

        const formatted = `${lat}, ${lng}`;
        setRawInput(formatted);
        setParseState({
          valid: true,
          withinBangladesh: true,
          latitude: lat,
          longitude: lng,
          format: "decimal",
        });
        onCoordinatesChange(lat, lng);
      },
      () => {
        setLocating(false);
        setGeoError(
          lang === "bn"
            ? "লোকেশন অনুমতি পাওয়া যায়নি। ব্রাউজার সেটিংস থেকে লোকেশন চালু করুন অথবা ম্যাপে ক্লিক করুন।"
            : "Location permission denied. Enable location or pick directly on the map."
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const formatBadgeLabel = (fmt: CoordinateParseResult["format"]) => {
    switch (fmt) {
      case "decimal":
        return lang === "bn" ? "দশমিক (Decimal)" : "Decimal Degrees";
      case "dms":
        return lang === "bn" ? "ডিগ্রি-মিনিট-সেকেন্ড (DMS)" : "DMS Converted";
      case "ddm":
        return "DDM Converted";
      case "google_maps_url":
        return "Google Maps URL";
      default:
        return "";
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[#e2dac9] bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <label
            htmlFor="coordinate-paste-input"
            className="flex items-center gap-1.5 text-sm font-semibold text-[#1b241e]"
          >
            <Compass className="h-4 w-4 text-[#2f6347]" />
            {lang === "bn"
              ? "কো-অর্ডিনেট বা Google Maps লিংক পেস্ট করুন"
              : "Paste Coordinates or Google Maps Link"}
          </label>
          <p className="text-xs leading-relaxed text-[#56645b]">
            {t.add.coordGuide}
          </p>
        </div>

        <button
          type="button"
          onClick={handleUseGps}
          disabled={locating}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#2f6347]/30 bg-[#e6ede8] px-3 py-2 text-xs font-semibold text-[#1a3a2a] hover:bg-[#d8e6dc] disabled:opacity-60 transition-colors"
        >
          {locating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <LocateFixed className="h-3.5 w-3.5" />
          )}
          <span>{t.add.useGps}</span>
        </button>
      </div>

      <input
        id="coordinate-paste-input"
        type="text"
        value={rawInput}
        onChange={(e) => handleInputChange(e.target.value)}
        placeholder={t.add.coordPlaceholder}
        className="w-full rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-3.5 py-2.5 text-sm text-[#1b241e] placeholder:text-[#8d8576] focus:border-[#1a3a2a] focus:bg-white focus:outline-none"
      />

      <div className="flex flex-wrap gap-2 text-[11px] text-[#6d8575]">
        <span>{lang === "bn" ? "সাপোর্টেড ফরম্যাট:" : "Supported:"}</span>
        <code className="rounded bg-[#f2ece0] px-1.5 py-0.5 text-[#1b241e]">
          24.8949, 91.8687
        </code>
        <code className="rounded bg-[#f2ece0] px-1.5 py-0.5 text-[#1b241e]">
          24°53&apos;41.6&quot;N 91°52&apos;07.3&quot;E
        </code>
        <code className="rounded bg-[#f2ece0] px-1.5 py-0.5 text-[#1b241e]">
          Google Maps URL
        </code>
      </div>

      {resolving && (
        <div className="flex items-center gap-2 text-xs text-[#2f6347]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>
            {lang === "bn"
              ? "Google Maps লিংক থেকে অবস্থান বের করা হচ্ছে..."
              : "Extracting coordinates from Google Maps link..."}
          </span>
        </div>
      )}

      {parseState?.valid && parseState.latitude != null && parseState.longitude != null && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-950">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            <span className="font-medium">
              {formatBadgeLabel(parseState.format)} →{" "}
              <strong className="font-mono">
                {parseState.latitude}, {parseState.longitude}
              </strong>
            </span>
          </div>
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
            {lang === "bn" ? "বাংলাদেশের ভেতরে বৈধ" : "Valid in Bangladesh"}
          </span>
        </div>
      )}

      {parseState && !parseState.valid && !parseState.needsRemoteResolve && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-950">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            <span>
              {parseState.errorCode === "outside_bangladesh"
                ? lang === "bn"
                  ? "এই কো-অর্ডিনেটটি বাংলাদেশের ভৌগোলিক সীমার বাইরে।"
                  : "These coordinates fall outside Bangladesh's geographic coverage."
                : parseState.errorCode === "out_of_range"
                  ? lang === "bn"
                    ? "অবৈধ অক্ষাংশ বা দ্রাঘিমাংশ মান।"
                    : "Latitude or longitude is out of valid range."
                  : lang === "bn"
                    ? "কো-অর্ডিনেট ফরম্যাটটি চেনা যায়নি। অনুগ্রহ করে উদাহরণ অনুযায়ী পেস্ট করুন।"
                    : "Unrecognized coordinate format. Please check the examples above."}
            </span>
          </div>

          {parseState.swappedHint && (
            <button
              type="button"
              onClick={handleSwapCoordinates}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1a3a2a] border border-red-200 hover:bg-red-100"
            >
              <ArrowLeftRight className="h-3 w-3" />
              {lang === "bn" ? "Lat/Lng অদলবদল করুন" : "Swap Lat/Lng"}
            </button>
          )}
        </div>
      )}

      {geoError && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
          <span>{geoError}</span>
        </div>
      )}

      {/* Manual decimal readout synced with map pin */}
      {latitude != null && longitude != null && (
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-3 py-2">
            <span className="block text-[10px] uppercase tracking-wider text-[#6d8575]">
              Latitude
            </span>
            <span className="font-mono text-xs font-semibold text-[#1b241e]">
              {latitude.toFixed(6)}
            </span>
          </div>
          <div className="rounded-xl border border-[#e2dac9] bg-[#faf7f0] px-3 py-2">
            <span className="block text-[10px] uppercase tracking-wider text-[#6d8575]">
              Longitude
            </span>
            <span className="font-mono text-xs font-semibold text-[#1b241e]">
              {longitude.toFixed(6)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
