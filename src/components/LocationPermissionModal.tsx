"use client";

import React from "react";
import { MapPin, Navigation, ShieldCheck, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

export function LocationPermissionModal({
  open,
  onAllow,
  onDismiss,
}: {
  open: boolean;
  onAllow: () => void;
  onDismiss: () => void;
}) {
  const { t } = useLanguage();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#142a1f]/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="location-prompt-title"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-[#e2dac9] bg-[#faf7f0] p-6 shadow-2xl">
        <button
          type="button"
          onClick={onDismiss}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[#56645b] hover:bg-[#e6ede8]"
          aria-label={t.common.close}
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e6ede8] text-[#1a3a2a]">
          <Navigation className="h-6 w-6" />
        </div>

        <h2
          id="location-prompt-title"
          className="mt-4 text-lg font-bold text-[#1b241e]"
        >
          {t.explore.permissionTitle}
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-[#56645b]">
          {t.explore.permissionBody}
        </p>

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#e2dac9] bg-white px-3.5 py-2.5 text-xs text-[#56645b]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#2f6347]" />
          <span>
            {t.add.noLoginBadge}
          </span>
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onAllow}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#1a3a2a] px-4 py-2.5 text-sm font-semibold text-[#faf7f0] hover:bg-[#12291e] transition-colors"
          >
            <MapPin className="h-4 w-4 text-[#e0a255]" />
            {t.explore.allowLocation}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex flex-1 items-center justify-center rounded-xl border border-[#e2dac9] bg-white px-4 py-2.5 text-sm font-semibold text-[#1b241e] hover:bg-[#f2ece0] transition-colors"
          >
            {t.explore.chooseDistrictInstead}
          </button>
        </div>
      </div>
    </div>
  );
}
