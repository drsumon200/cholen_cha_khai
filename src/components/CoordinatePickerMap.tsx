"use client";

import React, { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { LeafletTeaMap } from "@/components/LeafletTeaMap";
import { useLanguage } from "@/context/LanguageContext";
import { BANGLADESH_CENTER, isWithinBangladesh } from "@/lib/geo";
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
  const [engine, setEngine] = useState<"loading" | "google" | "osm">(
    hasGoogleMapsApiKey() ? "loading" : "osm"
  );

  useEffect(() => {
    let cancelled = false;
    if (!hasGoogleMapsApiKey()) {
      return;
    }

    loadGoogleMapsLibraries().then((libs) => {
      if (cancelled) return;
      if (!libs || !containerRef.current) {
        setEngine("osm");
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

      <div className="relative h-80 w-full overflow-hidden rounded-2xl border border-[#e2dac9] bg-[#eae6da]">
        <div
          ref={containerRef}
          className={`h-full w-full ${engine === "google" ? "block" : "hidden"}`}
        />

        {engine !== "google" && (
          <LeafletTeaMap
            pickerMode
            pickedLat={latitude}
            pickedLng={longitude}
            onPick={onPick}
          />
        )}
      </div>
    </div>
  );
}
