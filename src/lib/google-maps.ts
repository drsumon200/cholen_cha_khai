import { importLibrary, setOptions } from "@googlemaps/js-api-loader";

let configured = false;
let loadError: string | null = null;

export function hasGoogleMapsApiKey(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim());
}

export function getGoogleMapsLoadError(): string | null {
  return loadError;
}

export async function loadGoogleMapsLibraries(): Promise<{
  maps: google.maps.MapsLibrary;
  routes: google.maps.RoutesLibrary;
} | null> {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    if (!configured) {
      setOptions({
        key: apiKey,
        v: "weekly",
        region: "BD",
        language: "bn",
      });
      configured = true;
    }

    const [maps, routes] = await Promise.all([
      importLibrary("maps"),
      importLibrary("routes"),
    ]);

    return { maps, routes };
  } catch (err) {
    loadError = err instanceof Error ? err.message : "Failed to load Google Maps";
    return null;
  }
}

/**
 * Generates a compact, rating-aware SVG marker icon as a data URI.
 * Higher-rated stalls visually stand out with deep forest green & golden amber accents
 * while keeping marker dimensions compact.
 */
export function buildTeaStallMarkerSvg(
  avgRating: number,
  reviewCount: number,
  selected: boolean
): string {
  const hasRating = reviewCount > 0 && avgRating > 0;
  let fill = "#56645b";
  let badgeColor = "#f2ece0";
  let stroke = "#ffffff";

  if (selected) {
    fill = "#b8543b";
    badgeColor = "#faf7f0";
    stroke = "#142a1e";
  } else if (hasRating && avgRating >= 4.4) {
    fill = "#1a3a2a";
    badgeColor = "#e0a255";
  } else if (hasRating && avgRating >= 3.6) {
    fill = "#2f6347";
    badgeColor = "#dce8df";
  } else if (hasRating && avgRating < 3.0) {
    fill = "#7c776c";
    badgeColor = "#ece5d7";
  }

  const label = hasRating ? avgRating.toFixed(1) : "চা";
  const width = selected ? 44 : 38;
  const height = selected ? 50 : 44;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 40 46">
    <path d="M20 44C20 44 36 28.5 36 17.5C36 8.3873 28.8366 1 20 1C11.1634 1 4 8.3873 4 17.5C4 28.5 20 44 20 44Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
    <circle cx="20" cy="17" r="10.5" fill="${badgeColor}"/>
    <text x="20" y="20.5" text-anchor="middle" font-family="system-ui, sans-serif" font-size="9.5" font-weight="700" fill="#142a1e">${label}</text>
  </svg>`;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export const CHOLEN_MAP_STYLES: google.maps.MapTypeStyle[] = [
  {
    featureType: "landscape",
    stylers: [{ color: "#f5f1e6" }],
  },
  {
    featureType: "poi.park",
    elementType: "geometry",
    stylers: [{ color: "#dce6dc" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry",
    stylers: [{ color: "#ebd8b7" }],
  },
  {
    featureType: "road.arterial",
    elementType: "geometry",
    stylers: [{ color: "#ffffff" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#cfe0dc" }],
  },
];
