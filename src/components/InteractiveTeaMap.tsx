"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { MarkerClusterer } from "@googlemaps/markerclusterer";
import {
  Car,
  Coffee,
  ExternalLink,
  Footprints,
  LocateFixed,
  Navigation,
  Star,
  X,
} from "lucide-react";
import { LeafletTeaMap } from "@/components/LeafletTeaMap";
import { useLanguage } from "@/context/LanguageContext";
import {
  BANGLADESH_CENTER,
  buildGoogleMapsDirectionsUrl,
  formatDistance,
  haversineDistanceMeters,
} from "@/lib/geo";
import {
  buildTeaStallMarkerSvg,
  CHOLEN_MAP_STYLES,
  hasGoogleMapsApiKey,
  loadGoogleMapsLibraries,
} from "@/lib/google-maps";
import { formatCurrencyBDT } from "@/lib/tea-types";
import { TeaStall } from "@/types/tea-stall";

interface RouteEstimate {
  distanceText: string;
  durationText: string;
  mode: "walking" | "driving";
  coords?: [number, number][];
}

interface InteractiveTeaMapProps {
  stalls: TeaStall[];
  selectedStall: TeaStall | null;
  onSelectStall: (stall: TeaStall | null) => void;
  userLocation: { lat: number; lng: number } | null;
  focusCenter?: { lat: number; lng: number; zoom?: number } | null;
  onRequestLocateMe?: () => void;
  locating?: boolean;
  heightClass?: string;
  interactivePreviewMode?: boolean;
  hideOverlayCard?: boolean;
}

export function InteractiveTeaMap({
  stalls,
  selectedStall,
  onSelectStall,
  userLocation,
  focusCenter,
  onRequestLocateMe,
  locating = false,
  heightClass = "h-[560px]",
  interactivePreviewMode = false,
  hideOverlayCard = false,
}: InteractiveTeaMapProps) {
  const { lang, t } = useLanguage();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const clustererRef = useRef<MarkerClusterer | null>(null);
  const userMarkerRef = useRef<google.maps.Marker | null>(null);
  const directionsRendererRef = useRef<google.maps.DirectionsRenderer | null>(null);
  const directionsServiceRef = useRef<google.maps.DirectionsService | null>(null);
  const prevStallsKeyRef = useRef<string>("");

  const [mapEngine, setMapEngine] = useState<"loading" | "google" | "osm">(
    hasGoogleMapsApiKey() ? "loading" : "osm"
  );
  const [travelMode, setTravelMode] = useState<"walking" | "driving">("walking");
  const [routeState, setRouteState] = useState<{
    stallId: string;
    estimate: RouteEstimate | null;
    unavailable: boolean;
  } | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);

  const routeEstimate =
    selectedStall && routeState?.stallId === selectedStall.id ? routeState.estimate : null;
  const routeUnavailable =
    selectedStall && routeState?.stallId === selectedStall.id ? routeState.unavailable : false;

  // Initialize Google Maps only when API key is configured
  useEffect(() => {
    let cancelled = false;
    if (!hasGoogleMapsApiKey()) {
      return;
    }

    loadGoogleMapsLibraries().then((libs) => {
      if (cancelled) return;
      if (!libs || !mapContainerRef.current) {
        setMapEngine("osm");
        return;
      }

      const initialCenter = focusCenter ?? userLocation ?? BANGLADESH_CENTER;
      const initialZoom = focusCenter?.zoom ?? (userLocation ? 14 : 7);

      const map = new libs.maps.Map(mapContainerRef.current, {
        center: { lat: initialCenter.lat, lng: initialCenter.lng },
        zoom: initialZoom,
        minZoom: 6,
        maxZoom: 19,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        zoomControl: true,
        styles: CHOLEN_MAP_STYLES,
      });

      mapInstanceRef.current = map;
      directionsServiceRef.current = new libs.routes.DirectionsService();
      directionsRendererRef.current = new libs.routes.DirectionsRenderer({
        map,
        suppressMarkers: true,
        polylineOptions: {
          strokeColor: "#1a3a2a",
          strokeWeight: 5,
          strokeOpacity: 0.85,
        },
      });

      setMapEngine("google");
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || mapEngine !== "google") return;

    if (focusCenter) {
      map.panTo({ lat: focusCenter.lat, lng: focusCenter.lng });
      if (focusCenter.zoom) map.setZoom(focusCenter.zoom);
    } else if (userLocation) {
      map.panTo({ lat: userLocation.lat, lng: userLocation.lng });
      map.setZoom(14);
    }
  }, [focusCenter, userLocation, mapEngine]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || mapEngine !== "google" || typeof google === "undefined") return;

    if (userMarkerRef.current) {
      userMarkerRef.current.setMap(null);
      userMarkerRef.current = null;
    }

    if (userLocation) {
      userMarkerRef.current = new google.maps.Marker({
        position: userLocation,
        map,
        title: lang === "bn" ? "আপনার অবস্থান" : "Your Location",
        zIndex: 999,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 9,
          fillColor: "#2563eb",
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 3,
        },
      });
    }
  }, [userLocation, mapEngine, lang]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || mapEngine !== "google" || typeof google === "undefined") return;

    if (clustererRef.current) {
      clustererRef.current.clearMarkers();
    }
    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];

    const nextMarkers = stalls.map((stall) => {
      const isSelected = selectedStall?.id === stall.id;
      const pinRating =
        stall.review_count > 0 ? stall.avg_rating : (stall.google_maps?.rating ?? 0);
      const pinCount =
        stall.review_count > 0 ? stall.review_count : (stall.google_maps?.review_count ?? 0);
      const marker = new google.maps.Marker({
        position: { lat: stall.latitude, lng: stall.longitude },
        title: stall.name,
        zIndex: isSelected ? 500 : 100,
        icon: {
          url: buildTeaStallMarkerSvg(pinRating, pinCount, isSelected),
          scaledSize: new google.maps.Size(isSelected ? 44 : 38, isSelected ? 50 : 44),
        },
      });

      marker.addListener("click", () => {
        onSelectStall(stall);
        map.panTo({ lat: stall.latitude, lng: stall.longitude });
      });

      return marker;
    });

    markersRef.current = nextMarkers;
    clustererRef.current = new MarkerClusterer({
      map,
      markers: nextMarkers,
    });

    const stallsKey = stalls.map((s) => s.id).join(",");
    if (stallsKey !== prevStallsKeyRef.current && !interactivePreviewMode) {
      prevStallsKeyRef.current = stallsKey;
      if (stalls.length === 1) {
        map.setCenter({ lat: stalls[0]!.latitude, lng: stalls[0]!.longitude });
        map.setZoom(15);
      } else if (stalls.length > 1) {
        const bounds = new google.maps.LatLngBounds();
        stalls.forEach((s) => bounds.extend({ lat: s.latitude, lng: s.longitude }));
        map.fitBounds(bounds, 48);
      }
    }
  }, [stalls, selectedStall, mapEngine, interactivePreviewMode, onSelectStall]);

  useEffect(() => {
    if (directionsRendererRef.current) {
      directionsRendererRef.current.setDirections({
        routes: [],
        request: {} as google.maps.DirectionsRequest,
      });
    }
  }, [selectedStall?.id]);

  const handleRequestDirections = async (mode: "walking" | "driving") => {
    if (!selectedStall) return;
    setTravelMode(mode);

    if (!userLocation) {
      setRouteState({ stallId: selectedStall.id, estimate: null, unavailable: true });
      return;
    }

    setRouteLoading(true);
    setRouteState({ stallId: selectedStall.id, estimate: null, unavailable: false });

    // Google Maps Directions when Google Maps engine is active
    if (mapEngine === "google" && directionsServiceRef.current && directionsRendererRef.current) {
      try {
        const result = await directionsServiceRef.current.route({
          origin: userLocation,
          destination: { lat: selectedStall.latitude, lng: selectedStall.longitude },
          travelMode:
            mode === "walking"
              ? google.maps.TravelMode.WALKING
              : google.maps.TravelMode.DRIVING,
        });

        directionsRendererRef.current.setDirections(result);
        const leg = result.routes[0]?.legs[0];
        if (leg?.distance?.text && leg?.duration?.text) {
          setRouteState({
            stallId: selectedStall.id,
            estimate: {
              distanceText: leg.distance.text,
              durationText: leg.duration.text,
              mode,
            },
            unavailable: false,
          });
        } else {
          setRouteState({ stallId: selectedStall.id, estimate: null, unavailable: true });
        }
      } catch {
        setRouteState({ stallId: selectedStall.id, estimate: null, unavailable: true });
      } finally {
        setRouteLoading(false);
      }
      return;
    }

    // Free OpenStreetMap OSRM routing fallback
    try {
      const profile = mode === "walking" ? "foot" : "driving";
      const osrmUrl = `https://router.project-osrm.org/route/v1/${profile}/${userLocation.lng},${userLocation.lat};${selectedStall.longitude},${selectedStall.latitude}?overview=full&geometries=geojson`;
      const res = await fetch(osrmUrl);
      if (!res.ok) throw new Error("OSRM failed");
      const data = (await res.json()) as {
        routes?: {
          distance: number;
          duration: number;
          geometry?: { coordinates?: [number, number][] };
        }[];
      };
      const route = data.routes?.[0];
      if (!route) throw new Error("No route");

      const km = route.distance / 1000;
      const distText =
        route.distance < 1000
          ? lang === "bn"
            ? `${Math.round(route.distance)} মিটার`
            : `${Math.round(route.distance)} m`
          : lang === "bn"
            ? `${km.toFixed(1)} কিমি`
            : `${km.toFixed(1)} km`;

      const mins = Math.max(1, Math.round(route.duration / 60));
      const durText = lang === "bn" ? `${mins} মিনিট` : `${mins} min`;
      const coords = (route.geometry?.coordinates ?? []).map(
        ([lng, lat]) => [lat, lng] as [number, number]
      );

      setRouteState({
        stallId: selectedStall.id,
        estimate: {
          distanceText: distText,
          durationText: durText,
          mode,
          coords,
        },
        unavailable: false,
      });
    } catch {
      setRouteState({ stallId: selectedStall.id, estimate: null, unavailable: true });
    } finally {
      setRouteLoading(false);
    }
  };

  const selectedDistanceMeters = useMemo(() => {
    if (!selectedStall) return undefined;
    if (selectedStall.distance_meters !== undefined) return selectedStall.distance_meters;
    if (userLocation) {
      return haversineDistanceMeters(
        userLocation.lat,
        userLocation.lng,
        selectedStall.latitude,
        selectedStall.longitude
      );
    }
    return undefined;
  }, [selectedStall, userLocation]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-[#e2dac9] bg-[#eef2ec] ${heightClass}`}
    >
      {/* Google Maps Canvas */}
      <div
        ref={mapContainerRef}
        className={`h-full w-full ${mapEngine === "google" ? "block" : "hidden"}`}
      />

      {/* Free Interactive OpenStreetMap (Leaflet) when Google Maps key is omitted */}
      {mapEngine !== "google" && (
        <div className="relative h-full w-full">
          <LeafletTeaMap
            stalls={stalls}
            selectedStall={selectedStall}
            onSelectStall={(stall) => onSelectStall(stall)}
            userLocation={userLocation}
            focusCenter={focusCenter}
            routeCoords={routeEstimate?.coords ?? null}
          />
          {stalls.length === 0 && !interactivePreviewMode && (
            <div className="pointer-events-none absolute inset-x-0 top-3 z-[400] flex justify-center px-4">
              <div className="rounded-full border border-[#e2dac9] bg-white/95 px-4 py-1.5 text-xs font-medium text-[#56645b] shadow-sm">
                {lang === "bn"
                  ? "বাংলাদেশের চায়ের মানচিত্র প্রস্তুত — নতুন দোকান যোগ করুন!"
                  : "Bangladesh tea map is ready — add a tea stall to populate markers!"}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Locate-Me Floating Control */}
      {onRequestLocateMe && (
        <button
          type="button"
          onClick={onRequestLocateMe}
          disabled={locating}
          className="absolute bottom-4 right-3 z-[410] inline-flex items-center gap-1.5 rounded-xl border border-[#e2dac9] bg-white/95 px-3.5 py-2.5 text-xs font-semibold text-[#1a3a2a] shadow-md transition-colors hover:bg-[#e6ede8] disabled:opacity-60"
        >
          <LocateFixed className={`h-4 w-4 ${locating ? "animate-spin" : ""}`} />
          <span>{locating ? t.explore.locating : t.explore.locateMe}</span>
        </button>
      )}

      {/* Selected Tea Stall Preview Card Overlay */}
      {selectedStall && !hideOverlayCard && (
        <div className="absolute bottom-3 left-3 right-3 z-[420] sm:right-auto sm:w-96">
          <div className="rounded-2xl border border-[#e2dac9] bg-[#faf7f0]/98 p-4 shadow-xl backdrop-blur-sm">
            <button
              type="button"
              onClick={() => onSelectStall(null)}
              className="absolute right-3 top-3 rounded-lg p-1 text-[#56645b] hover:bg-[#e6ede8]"
              aria-label={t.common.close}
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-start gap-3 pr-6">
              {selectedStall.photos[0]?.image_url ? (
                <img
                  src={selectedStall.photos[0].image_url}
                  alt={selectedStall.name}
                  className="h-14 w-14 shrink-0 rounded-xl border border-[#e2dac9] object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-[#e2dac9] bg-[#e6ede8] text-[#1a3a2a]">
                  <Coffee className="h-6 w-6" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <h4 className="truncate text-base font-bold text-[#1b241e]">
                  {selectedStall.name}
                </h4>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded bg-[#1a3a2a] px-1.5 py-0.5 font-semibold text-[#faf7f0]">
                    <Star className="h-3 w-3 fill-[#e0a255] text-[#e0a255]" />
                    {selectedStall.avg_rating > 0
                      ? selectedStall.avg_rating.toFixed(1)
                      : "—"}
                  </span>
                  <span className="text-[#56645b]">
                    ({selectedStall.review_count} {t.ratings.reviewsCount})
                  </span>
                  {selectedStall.tea_price !== null && (
                    <span className="font-semibold text-[#b8543b]">
                      {formatCurrencyBDT(selectedStall.tea_price, lang)}
                    </span>
                  )}
                </div>

                {selectedDistanceMeters !== undefined && (
                  <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#2f6347]">
                    <Navigation className="h-3 w-3" />
                    <span>{formatDistance(selectedDistanceMeters, lang)}</span>
                    <span className="text-[10px] text-[#6d8575]">
                      ({t.explore.straightLineNote})
                    </span>
                  </p>
                )}
              </div>
            </div>

            {selectedStall.description && (
              <p className="mt-2.5 line-clamp-2 text-xs text-[#56645b]">
                {selectedStall.description}
              </p>
            )}

            {routeEstimate && (
              <div className="mt-3 rounded-xl border border-[#2f6347]/25 bg-[#e6ede8] px-3 py-2 text-xs text-[#1a3a2a]">
                <div className="flex items-center justify-between font-semibold">
                  <span>
                    {routeEstimate.mode === "walking"
                      ? t.explore.walking
                      : t.explore.driving}
                    : {routeEstimate.distanceText}
                  </span>
                  <span>{routeEstimate.durationText}</span>
                </div>
                <p className="mt-0.5 text-[10px] text-[#56645b]">
                  {mapEngine === "google"
                    ? t.explore.routeNote
                    : lang === "bn"
                      ? "OpenStreetMap রুট হিসাব"
                      : "OpenStreetMap route estimate"}
                </p>
              </div>
            )}

            {routeUnavailable && (
              <p className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-950">
                {t.explore.routeUnavailable}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Link
                href={`/stall/${selectedStall.id}`}
                className="inline-flex flex-1 items-center justify-center rounded-xl bg-[#1a3a2a] px-3 py-2 text-xs font-semibold text-[#faf7f0] hover:bg-[#12291e] transition-colors"
              >
                {t.explore.viewDetails}
              </Link>

              <button
                type="button"
                onClick={() => handleRequestDirections(travelMode)}
                disabled={routeLoading}
                className="inline-flex items-center gap-1 rounded-xl border border-[#e2dac9] bg-white px-3 py-2 text-xs font-semibold text-[#1b241e] hover:bg-[#f2ece0] transition-colors"
              >
                {travelMode === "walking" ? (
                  <Footprints className="h-3.5 w-3.5 text-[#2f6347]" />
                ) : (
                  <Car className="h-3.5 w-3.5 text-[#2f6347]" />
                )}
                <span>{routeLoading ? "..." : t.explore.getDirections}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleRequestDirections(travelMode === "walking" ? "driving" : "walking")
                }
                className="rounded-xl border border-[#e2dac9] bg-white px-2.5 py-2 text-[11px] font-medium text-[#56645b] hover:bg-[#f2ece0]"
                title={
                  travelMode === "walking" ? t.explore.driving : t.explore.walking
                }
              >
                {travelMode === "walking" ? (
                  <Car className="h-3.5 w-3.5" />
                ) : (
                  <Footprints className="h-3.5 w-3.5" />
                )}
              </button>

              <a
                href={buildGoogleMapsDirectionsUrl({
                  destLat: selectedStall.latitude,
                  destLng: selectedStall.longitude,
                  originLat: userLocation?.lat,
                  originLng: userLocation?.lng,
                  travelMode,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#2f6347]/30 bg-[#e6ede8] px-3 py-2 text-xs font-semibold text-[#1a3a2a] hover:bg-[#d8e6dc] transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{t.explore.openInGoogleMaps}</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
