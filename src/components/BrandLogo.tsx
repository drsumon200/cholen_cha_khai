import React from "react";

interface BrandLogoProps {
  compact?: boolean;
  light?: boolean;
}

export function BrandLogo({ compact = false, light = false }: BrandLogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`relative flex h-9 w-9 items-center justify-center rounded-xl border transition-transform ${
          light
            ? "border-white/20 bg-white/10 text-[#f5efe4]"
            : "border-[#1a3a2a]/15 bg-[#1a3a2a] text-[#faf7f0]"
        }`}
      >
        {/* Minimalist teacup + steam + tea-leaf pin mark */}
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M8.5 5.5C8.5 4.3 9.5 3.8 9.5 2.5"
            stroke="#d99b4e"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M12.5 5C12.5 3.8 13.5 3.3 13.5 2"
            stroke="#d99b4e"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M5 9.5H16V14.5C16 17.5376 13.5376 20 10.5 20C7.46243 20 5 17.5376 5 14.5V9.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M16 10.5H17.5C18.8807 10.5 20 11.6193 20 13C20 14.3807 18.8807 15.5 17.5 15.5H16"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M6.5 12.2C8.5 13 12.5 11.5 14.5 12.2"
            stroke="#d99b4e"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span
            className={`text-[1.12rem] font-bold tracking-tight ${
              light ? "text-[#faf7f0]" : "text-[#1a3a2a]"
            }`}
          >
            চলেন চা খাই
          </span>
          <span
            className={`mt-0.5 text-[10px] font-medium tracking-wider uppercase ${
              light ? "text-[#c8d8cd]" : "text-[#6d8575]"
            }`}
          >
            Cholen Cha Khai
          </span>
        </span>
      )}
    </span>
  );
}
