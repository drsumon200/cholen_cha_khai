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
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { BANGLADESH_DISTRICTS } from "@/lib/bangladesh-locations";
import {
  BANGLADESH_BOUNDS,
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

  const [mapEngine, setMapEngine] = useState<"loading" | "google" | "fallback">(
    hasGoogleMapsApiKey() ? "loading" : "fallback"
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

  // Fallback map pan/zoom state when Google Maps key isn't configured
  const [fallbackZoom, setFallbackZoom] = useState(1);

  // Initialize Google Maps when API key is available
  useEffect(() => {
    let cancelled = false;
    if (!hasGoogleMapsApiKey()) {
      return;
    }

    loadGoogleMapsLibraries().then((libs) => {
      if (cancelled) return;
      if (!libs || !mapContainerRef.current) {
        setMapEngine("fallback");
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

  // Center map when focusCenter or userLocation updates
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

  // Render user location marker on Google Map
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

  // Render & cluster tea stall markers on Google Map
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
      const marker = new google.maps.Marker({
        position: { lat: stall.latitude, lng: stall.longitude },
        title: stall.name,
        zIndex: isSelected ? 500 : 100,
        icon: {
          url: buildTeaStallMarkerSvg(stall.avg_rating, stall.review_count, isSelected),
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
  }, [stalls, selectedStall, mapEngine, onSelectStall]);

  // Clear rendered route polyline when selected stall changes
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

    if (mapEngine !== "google" || !directionsServiceRef.current || !directionsRendererRef.current) {
      setRouteState({ stallId: selectedStall.id, estimate: null, unavailable: true });
      return;
    }

    setRouteLoading(true);
    setRouteState({ stallId: selectedStall.id, estimate: null, unavailable: false });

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
  };

  // Helper to project lat/lng onto fallback Bangladesh SVG canvas (0..1000 x 0..1200)
  const projectToSvg = (lat: number, lng: number) => {
    const x =
      ((lng - BANGLADESH_BOUNDS.minLng) /
        (BANGLADESH_BOUNDS.maxLng - BANGLADESH_BOUNDS.minLng)) *
        820 +
      90;
    const y =
      ((BANGLADESH_BOUNDS.maxLat - lat) /
        (BANGLADESH_BOUNDS.maxLat - BANGLADESH_BOUNDS.minLat)) *
        1020 +
      90;
    return { x, y };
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

  const divisionHubs = useMemo(
    () =>
      BANGLADESH_DISTRICTS.filter((d) =>
        [
          "Dhaka",
          "Sylhet",
          "Chattogram",
          "Rajshahi",
          "Khulna",
          "Barishal",
          "Rangpur",
          "Mymensingh",
        ].includes(d.nameEn)
      ),
    []
  );

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-[#e2dac9] bg-[#eef2ec] ${heightClass}`}
    >
      {/* Google Maps Canvas */}
      <div
        ref={mapContainerRef}
        className={`h-full w-full ${mapEngine === "google" ? "block" : "hidden"}`}
      />

      {/* Graceful Interactive Bangladesh Fallback Map when API key is missing/unavailable */}
      {mapEngine !== "google" && (
        <div className="relative h-full w-full overflow-hidden bg-[#eae6da]">
          <div
            className="h-full w-full transition-transform duration-300"
            style={{ transform: `scale(${fallbackZoom})`, transformOrigin: "center center" }}
          >
            <svg
              viewBox="0 0 1000 1200"
              className="h-full w-full select-none"
              role="img"
              aria-label={t.hero.mapPreviewTitle}
            >
              <defs>
                <pattern id="bdGrid" width="60" height="60" patternUnits="userSpaceOnUse">
                  <path
                    d="M 60 0 L 0 0 0 60"
                    fill="none"
                    stroke="#d8d1c1"
                    strokeWidth="1"
                  />
                </pattern>
              </defs>
              <rect width="1000" height="1200" fill="#efeae0" />
              <rect width="1000" height="1200" fill="url(#bdGrid)" />

              {/* Stylized Bangladesh silhouette for geographic context */}
              <path
                d="M205 110 L265 95 L325 140 L390 155 L460 190 L535 205 L635 215 L735 265 L780 315 L745 360 L720 420 L690 465 L710 530 L745 595 L795 660 L820 755 L855 835 L835 940 L790 1015 L760 1090 L725 1035 L685 955 L645 875 L615 805 L560 855 L505 895 L440 890 L380 865 L320 845 L265 815 L235 735 L215 645 L180 565 L145 485 L130 410 L175 340 L195 250 Z"
                fill="#f8f5ec"
                stroke="#b7c6ba"
                strokeWidth="4"
                strokeLinejoin="round"
              />

              {/* Major rivers subtle visual accent */}
              <path
                d="M360 165 Q410 340 445 470 T530 740"
                fill="none"
                stroke="#cde0dc"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <path
                d="M170 430 Q330 490 475 560 T645 785"
                fill="none"
                stroke="#cde0dc"
                strokeWidth="6"
                strokeLinecap="round"
              />

              {/* Division labels */}
              {divisionHubs.map((hub) => {
                const { x, y } = projectToSvg(hub.lat, hub.lng);
                return (
                  <g key={hub.nameEn} transform={`translate(${x}, ${y})`}>
                    <circle r="4" fill="#8fa798" />
                    <text
                      x="9"
                      y="4"
                      fontSize="16"
                      fontWeight="600"
                      fill="#56645b"
                    >
                      {lang === "bn" ? hub.nameBn : hub.nameEn}
                    </text>
                  </g>
                );
              })}

              {/* User location dot */}
              {userLocation && (() => {
                const { x, y } = projectToSvg(userLocation.lat, userLocation.lng);
                return (
                  <g transform={`translate(${x}, ${y})`}>
                    <circle r="18" fill="#2563eb" fillOpacity="0.2" />
                    <circle r="8" fill="#2563eb" stroke="#ffffff" strokeWidth="3" />
                  </g>
                );
              })()}

              {/* Tea stall markers */}
              {stalls.map((stall) => {
                const { x, y } = projectToSvg(stall.latitude, stall.longitude);
                const isSelected = selectedStall?.id === stall.id;
                return (
                  <g
                    key={stall.id}
                    transform={`translate(${x}, ${y})`}
                    className="cursor-pointer"
                    onClick={() => onSelectStall(stall)}
                  >
                    <circle
                      r={isSelected ? 18 : 14}
                      fill={isSelected ? "#b8543b" : "#1a3a2a"}
                      stroke="#ffffff"
                      strokeWidth="3"
                    />
                    <text
                      y="4"
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill="#faf7f0"
                    >
                      {stall.avg_rating > 0 ? stall.avg_rating.toFixed(1) : "চা"}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Fallback zoom controls */}
          <div className="absolute right-3 top-3 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => setFallbackZoom((z) => Math.min(2.4, Number((z + 0.3).toFixed(1))))}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#e2dac9] bg-white/95 text-[#1b241e] shadow-sm hover:bg-[#f2ece0]"
              aria-label="Zoom in"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setFallbackZoom((z) => Math.max(0.9, Number((z - 0.3).toFixed(1))))}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#e2dac9] bg-white/95 text-[#1b241e] shadow-sm hover:bg-[#f2ece0]"
              aria-label="Zoom out"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
          </div>

          {stalls.length === 0 && !interactivePreviewMode && (
            <div className="pointer-events-none absolute inset-x-0 top-4 flex justify-center px-4">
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
          className="absolute bottom-4 right-3 z-10 inline-flex items-center gap-1.5 rounded-xl border border-[#e2dac9] bg-white/95 px-3.5 py-2.5 text-xs font-semibold text-[#1a3a2a] shadow-md transition-colors hover:bg-[#e6ede8] disabled:opacity-60"
        >
          <LocateFixed className={`h-4 w-4 ${locating ? "animate-spin" : ""}`} />
          <span>{locating ? t.explore.locating : t.explore.locateMe}</span>
        </button>
      )}

      {/* Selected Tea Stall Preview Card Overlay */}
      {selectedStall && !hideOverlayCard && (
        <div className="absolute bottom-3 left-3 right-3 z-20 sm:right-auto sm:w-96">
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

            {/* Route Estimation Panel (only real Google Maps Directions output) */}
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
                  {t.explore.routeNote}
                </p>
              </div>
            )}

            {routeUnavailable && (
              <p className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-950">
                {t.explore.routeUnavailable}
              </p>
            )}

            {/* Action Buttons */}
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
