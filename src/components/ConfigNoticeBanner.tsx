"use client";

import React from "react";
import { AlertTriangle } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

export function ConfigNoticeBanner({
  missingGoogleMaps,
  usingLocalFallback,
}: {
  missingGoogleMaps?: boolean;
  usingLocalFallback?: boolean;
}) {
  const { lang } = useLanguage();

  if (!missingGoogleMaps && !usingLocalFallback) return null;

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-950">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <div className="space-y-1">
          <p className="font-semibold">
            {lang === "bn"
              ? "ডেভেলপমেন্ট কনফিগারেশন নির্দেশিকা"
              : "Development Configuration Notice"}
          </p>
          <p className="leading-relaxed text-amber-900">
            {missingGoogleMaps && (
              <span>
                {lang === "bn"
                  ? "NEXT_PUBLIC_GOOGLE_MAPS_API_KEY সেট করা নেই — তাই বাংলাদেশ ইন্টারেক্টিভ ফলব্যাক ম্যাপ ও সরাসরি Google Maps নেভিগেশন লিংক চালু রয়েছে। "
                  : "NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is not configured — using the interactive Bangladesh fallback map and direct Google Maps navigation links. "}
              </span>
            )}
            {usingLocalFallback && (
              <span>
                {lang === "bn"
                  ? "Supabase কী সেট না থাকায় লোকাল ডেভেলপমেন্ট স্টোর (.local-data) ব্যবহৃত হচ্ছে।"
                  : "Supabase credentials are not set — using local development storage (.local-data)."}
              </span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
