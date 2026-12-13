"use client";

import React, { useEffect, useRef, useState } from "react";
import type L from "leaflet";
import { BANGLADESH_CENTER, isWithinBangladesh } from "@/lib/geo";
import { buildTeaStallMarkerSvg } from "@/lib/google-maps";
import { TeaStall } from "@/types/tea-stall";

interface LeafletTeaMapProps {
  stalls?: TeaStall[];
  selectedStall?: TeaStall | null;
  onSelectStall?: (stall: TeaStall) => void;
  userLocation?: { lat: number; lng: number } | null;
  focusCenter?: { lat: number; lng: number; zoom?: number } | null;
  routeCoords?: [number, number][] | null;
  // Picker mode props
  pickerMode?: boolean;
  pickedLat?: number | null;
  pickedLng?: number | null;
  onPick?: (lat: number, lng: number) => void;
}

export function LeafletTeaMap({
  stalls = [],
  selectedStall,
  onSelectStall,
  userLocation,
  focusCenter,
  routeCoords,
  pickerMode = false,
  pickedLat,
  pickedLng,
  onPick,
}: LeafletTeaMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const leafletRef = useRef<typeof L | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.Polyline | null>(null);
  const pickerMarkerRef = useRef<L.Marker | null>(null);
  const prevStallsKeyRef = useRef<string>("");
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    let mounted = true;

    import("leaflet").then((mod) => {
      if (!mounted || !containerRef.current || mapRef.current) return;
      const leaflet = mod.default;
      leafletRef.current = leaflet;

      const initialCenter: [number, number] = pickerMode && pickedLat != null && pickedLng != null
        ? [pickedLat, pickedLng]
        : focusCenter
          ? [focusCenter.lat, focusCenter.lng]
          : userLocation
            ? [userLocation.lat, userLocation.lng]
            : [BANGLADESH_CENTER.lat, BANGLADESH_CENTER.lng];

      const initialZoom =
        pickerMode && pickedLat != null
          ? 15
          : focusCenter?.zoom ?? (userLocation ? 14 : 7);

      const map = leaflet.map(containerRef.current, {
        center: initialCenter,
        zoom: initialZoom,
        minZoom: 6,
        maxZoom: 19,
        zoomControl: true,
      });

      leaflet
        .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          maxZoom: 19,
        })
        .addTo(map);

      markersLayerRef.current = leaflet.layerGroup().addTo(map);

      if (pickerMode && onPick) {
        map.on("click", (e: L.LeafletMouseEvent) => {
          const lat = Number(e.latlng.lat.toFixed(6));
          const lng = Number(e.latlng.lng.toFixed(6));
          if (isWithinBangladesh(lat, lng)) {
            onPick(lat, lng);
          }
        });
      }

      mapRef.current = map;
      setMapReady(true);
    });

    return () => {
      mounted = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pan/zoom updates
  useEffect(() => {
    const map = mapRef.current;
    if (!map || pickerMode) return;
    if (focusCenter) {
      map.setView([focusCenter.lat, focusCenter.lng], focusCenter.zoom ?? 15, {
        animate: true,
      });
    } else if (userLocation) {
      map.setView([userLocation.lat, userLocation.lng], 14, { animate: true });
    }
  }, [focusCenter, userLocation, pickerMode]);

  // Render stall markers & user location marker
  useEffect(() => {
    const map = mapRef.current;
    const leaflet = leafletRef.current;
    const layer = markersLayerRef.current;
    if (!map || !leaflet || !layer || !mapReady || pickerMode) return;

    layer.clearLayers();

    if (userLocation) {
      leaflet
        .circleMarker([userLocation.lat, userLocation.lng], {
          radius: 8,
          fillColor: "#2563eb",
          color: "#ffffff",
          weight: 3,
          fillOpacity: 1,
        })
        .addTo(layer);
    }

    for (const stall of stalls) {
      const isSelected = selectedStall?.id === stall.id;
      const pinRating =
        stall.review_count > 0 ? stall.avg_rating : (stall.google_maps?.rating ?? 0);
      const pinCount =
        stall.review_count > 0 ? stall.review_count : (stall.google_maps?.review_count ?? 0);
      const iconUrl = buildTeaStallMarkerSvg(pinRating, pinCount, isSelected);
      const width = isSelected ? 44 : 38;
      const height = isSelected ? 50 : 44;

      const icon = leaflet.icon({
        iconUrl,
        iconSize: [width, height],
        iconAnchor: [width / 2, height],
      });

      const marker = leaflet.marker([stall.latitude, stall.longitude], {
        icon,
        title: stall.name,
        zIndexOffset: isSelected ? 500 : 0,
      });

      if (onSelectStall) {
        marker.on("click", () => {
          onSelectStall(stall);
          map.panTo([stall.latitude, stall.longitude]);
        });
      }

      marker.addTo(layer);
    }

    const stallsKey = stalls.map((s) => s.id).join(",");
    if (stallsKey !== prevStallsKeyRef.current) {
      prevStallsKeyRef.current = stallsKey;
      if (stalls.length === 1) {
        map.setView([stalls[0]!.latitude, stalls[0]!.longitude], 15, { animate: true });
      } else if (stalls.length > 1) {
        const bounds = leaflet.latLngBounds(
          stalls.map((s) => [s.latitude, s.longitude] as [number, number])
        );
        map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15, animate: true });
      } else if (userLocation) {
        map.setView([userLocation.lat, userLocation.lng], 14, { animate: true });
      }
    }
  }, [stalls, selectedStall, userLocation, pickerMode, mapReady, onSelectStall]);

  // Render OSRM route polyline
  useEffect(() => {
    const map = mapRef.current;
    const leaflet = leafletRef.current;
    if (!map || !leaflet || pickerMode) return;

    if (routeLayerRef.current) {
      routeLayerRef.current.remove();
      routeLayerRef.current = null;
    }

    if (routeCoords && routeCoords.length > 1) {
      routeLayerRef.current = leaflet
        .polyline(routeCoords, {
          color: "#1a3a2a",
          weight: 5,
          opacity: 0.85,
        })
        .addTo(map);
      map.fitBounds(routeLayerRef.current.getBounds(), { padding: [50, 50] });
    }
  }, [routeCoords, pickerMode]);

  // Picker marker sync
  useEffect(() => {
    const map = mapRef.current;
    const leaflet = leafletRef.current;
    if (!map || !leaflet || !pickerMode) return;

    if (pickedLat == null || pickedLng == null) {
      if (pickerMarkerRef.current) {
        pickerMarkerRef.current.remove();
        pickerMarkerRef.current = null;
      }
      return;
    }

    const icon = leaflet.icon({
      iconUrl: buildTeaStallMarkerSvg(0, 0, true),
      iconSize: [44, 50],
      iconAnchor: [22, 50],
    });

    if (!pickerMarkerRef.current) {
      pickerMarkerRef.current = leaflet
        .marker([pickedLat, pickedLng], { icon, draggable: true })
        .addTo(map);

      pickerMarkerRef.current.on("dragend", () => {
        const pos = pickerMarkerRef.current?.getLatLng();
        if (!pos || !onPick) return;
        const nextLat = Number(pos.lat.toFixed(6));
        const nextLng = Number(pos.lng.toFixed(6));
        if (isWithinBangladesh(nextLat, nextLng)) {
          onPick(nextLat, nextLng);
        }
      });
    } else {
      pickerMarkerRef.current.setLatLng([pickedLat, pickedLng]);
    }

    map.setView([pickedLat, pickedLng], Math.max(map.getZoom(), 15), {
      animate: true,
    });
  }, [pickedLat, pickedLng, pickerMode, onPick]);

  return <div ref={containerRef} className="h-full w-full z-0" />;
}
