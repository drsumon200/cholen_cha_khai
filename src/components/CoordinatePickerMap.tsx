"use client";

import React, { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { BANGLADESH_BOUNDS, BANGLADESH_CENTER, isWithinBangladesh } from "@/lib/geo";
import { CHOLEN_MAP_STYLES, hasGoogleMapsApiKey, loadGoogleMapsLibraries } from "@/lib/google-maps";

export function CoordinatePickerMap({
  latitude,
  longitude,
  onPick,
}: {
  latitude: number | null;
  longitude: number | null;
  onPick: (lat: number, lng: number) => void;
}) {
  const { lang, t } = useLanguage();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markerRef = useRef<google.maps.Marker | null>(null);
  const [engine, setEngine] = useState<"loading" | "google" | "fallback">(
    hasGoogleMapsApiKey() ? "loading" : "fallback"
  );

  useEffect(() => {
    let cancelled = false;
    if (!hasGoogleMapsApiKey()) {
      return;
    }

    loadGoogleMapsLibraries().then((libs) => {
      if (cancelled) return;
      if (!libs || !containerRef.current) {
        setEngine("fallback");
        return;
      }

      const center =
        latitude != null && longitude != null
          ? { lat: latitude, lng: longitude }
          : BANGLADESH_CENTER;

      const map = new libs.maps.Map(containerRef.current, {
        center,
        zoom: latitude != null ? 16 : 7,
        minZoom: 6,
        maxZoom: 20,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        styles: CHOLEN_MAP_STYLES,
      });

      map.addListener("click", (e: google.maps.MapMouseEvent) => {
        if (!e.latLng) return;
        const nextLat = Number(e.latLng.lat().toFixed(6));
        const nextLng = Number(e.latLng.lng().toFixed(6));
        if (isWithinBangladesh(nextLat, nextLng)) {
          onPick(nextLat, nextLng);
        }
      });

      mapRef.current = map;
      setEngine("google");
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || engine !== "google" || typeof google === "undefined") return;

    if (latitude == null || longitude == null) {
      if (markerRef.current) {
        markerRef.current.setMap(null);
        markerRef.current = null;
      }
      return;
    }

    const pos = { lat: latitude, lng: longitude };
    if (!markerRef.current) {
      markerRef.current = new google.maps.Marker({
        position: pos,
        map,
        draggable: true,
        title: lang === "bn" ? "দোকানের অবস্থান (টেনে সরান)" : "Stall pin (drag to adjust)",
      });

      markerRef.current.addListener("dragend", (e: google.maps.MapMouseEvent) => {
        if (!e.latLng) return;
        const nextLat = Number(e.latLng.lat().toFixed(6));
        const nextLng = Number(e.latLng.lng().toFixed(6));
        if (isWithinBangladesh(nextLat, nextLng)) {
          onPick(nextLat, nextLng);
        }
      });
    } else {
      markerRef.current.setPosition(pos);
    }

    map.panTo(pos);
    if ((map.getZoom() ?? 7) < 14) {
      map.setZoom(15);
    }
  }, [latitude, longitude, engine, lang, onPick]);

  const handleFallbackClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;

    // Invert SVG projection (margin 90..910 in 1000, 90..1110 in 1200)
    const svgX = relX * 1000;
    const svgY = relY * 1200;

    const lng =
      ((svgX - 90) / 820) * (BANGLADESH_BOUNDS.maxLng - BANGLADESH_BOUNDS.minLng) +
      BANGLADESH_BOUNDS.minLng;
    const lat =
      BANGLADESH_BOUNDS.maxLat -
      ((svgY - 90) / 1020) * (BANGLADESH_BOUNDS.maxLat - BANGLADESH_BOUNDS.minLat);

    const clampedLat = Number(
      Math.min(BANGLADESH_BOUNDS.maxLat, Math.max(BANGLADESH_BOUNDS.minLat, lat)).toFixed(6)
    );
    const clampedLng = Number(
      Math.min(BANGLADESH_BOUNDS.maxLng, Math.max(BANGLADESH_BOUNDS.minLng, lng)).toFixed(6)
    );

    onPick(clampedLat, clampedLng);
  };

  const pinSvgPos =
    latitude != null && longitude != null
      ? {
          x:
            ((longitude - BANGLADESH_BOUNDS.minLng) /
              (BANGLADESH_BOUNDS.maxLng - BANGLADESH_BOUNDS.minLng)) *
              820 +
            90,
          y:
            ((BANGLADESH_BOUNDS.maxLat - latitude) /
              (BANGLADESH_BOUNDS.maxLat - BANGLADESH_BOUNDS.minLat)) *
              1020 +
            90,
        }
      : null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-[#56645b]">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <MapPin className="h-3.5 w-3.5 text-[#b8543b]" />
          {t.add.pickOnMap}
        </span>
        {latitude != null && longitude != null && (
          <span className="font-mono text-[11px] font-semibold text-[#1a3a2a]">
            {latitude.toFixed(6)}, {longitude.toFixed(6)}
          </span>
        )}
      </div>

      <div className="relative h-72 w-full overflow-hidden rounded-2xl border border-[#e2dac9] bg-[#eae6da]">
        <div
          ref={containerRef}
          className={`h-full w-full ${engine === "google" ? "block" : "hidden"}`}
        />

        {engine !== "google" && (
          <svg
            viewBox="0 0 1000 1200"
            className="h-full w-full cursor-crosshair select-none"
            onClick={handleFallbackClick}
            role="button"
            aria-label={t.add.pickOnMap}
          >
            <rect width="1000" height="1200" fill="#efeae0" />
            <path
              d="M205 110 L265 95 L325 140 L390 155 L460 190 L535 205 L635 215 L735 265 L780 315 L745 360 L720 420 L690 465 L710 530 L745 595 L795 660 L820 755 L855 835 L835 940 L790 1015 L760 1090 L725 1035 L685 955 L645 875 L615 805 L560 855 L505 895 L440 890 L380 865 L320 845 L265 815 L235 735 L215 645 L180 565 L145 485 L130 410 L175 340 L195 250 Z"
              fill="#f8f5ec"
              stroke="#b7c6ba"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            {pinSvgPos && (
              <g transform={`translate(${pinSvgPos.x}, ${pinSvgPos.y})`}>
                <circle r="20" fill="#b8543b" fillOpacity="0.22" />
                <circle r="10" fill="#b8543b" stroke="#ffffff" strokeWidth="3" />
              </g>
            )}
          </svg>
        )}
      </div>
    </div>
  );
}
