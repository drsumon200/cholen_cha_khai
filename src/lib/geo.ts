import { CoordinateParseResult, Language } from "@/types/tea-stall";

/**
 * Geographic bounding box for Bangladesh, including border regions and offshore islands
 * (St. Martin's Island ~20.62°N, Tetulia ~26.63°N, Chapai Nawabganj ~88.01°E, Bandarban/Teknaf ~92.67°E).
 */
export const BANGLADESH_BOUNDS = {
  minLat: 20.34,
  maxLat: 26.65,
  minLng: 88.0,
  maxLng: 92.69,
} as const;

export const BANGLADESH_CENTER = {
  lat: 23.685,
  lng: 90.3563,
} as const;

const BENGALI_TO_ENGLISH_DIGITS: Record<string, string> = {
  "০": "0",
  "১": "1",
  "২": "2",
  "৩": "3",
  "৪": "4",
  "৫": "5",
  "৬": "6",
  "৭": "7",
  "৮": "8",
  "৯": "9",
};

const ENGLISH_TO_BENGALI_DIGITS: Record<string, string> = {
  "0": "০",
  "1": "১",
  "2": "২",
  "3": "৩",
  "4": "৪",
  "5": "৫",
  "6": "৬",
  "7": "৭",
  "8": "৮",
  "9": "৯",
};

export function normalizeDigits(value: string): string {
  return value.replace(/[০-৯]/g, (d) => BENGALI_TO_ENGLISH_DIGITS[d] ?? d);
}

export function toBengaliDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (d) => ENGLISH_TO_BENGALI_DIGITS[d] ?? d);
}

export function isWithinBangladesh(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= BANGLADESH_BOUNDS.minLat &&
    lat <= BANGLADESH_BOUNDS.maxLat &&
    lng >= BANGLADESH_BOUNDS.minLng &&
    lng <= BANGLADESH_BOUNDS.maxLng
  );
}

function validateLatLng(
  lat: number,
  lng: number,
  format: CoordinateParseResult["format"]
): CoordinateParseResult {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    // Check if user swapped lat and lng (e.g., 91.86, 24.89)
    if (Math.abs(lng) <= 90 && isWithinBangladesh(lng, lat)) {
      return {
        valid: false,
        withinBangladesh: false,
        latitude: null,
        longitude: null,
        format,
        swappedHint: true,
        errorCode: "out_of_range",
      };
    }
    return {
      valid: false,
      withinBangladesh: false,
      latitude: null,
      longitude: null,
      format,
      errorCode: "out_of_range",
    };
  }

  if (!isWithinBangladesh(lat, lng)) {
    const swapped = isWithinBangladesh(lng, lat);
    return {
      valid: false,
      withinBangladesh: false,
      latitude: Number(lat.toFixed(6)),
      longitude: Number(lng.toFixed(6)),
      format,
      swappedHint: swapped,
      errorCode: "outside_bangladesh",
    };
  }

  return {
    valid: true,
    withinBangladesh: true,
    latitude: Number(lat.toFixed(6)),
    longitude: Number(lng.toFixed(6)),
    format,
  };
}

function dmsToDecimal(
  degrees: number,
  minutes: number,
  seconds: number,
  hemisphere?: string
): number {
  const sign = hemisphere && /[SW]/i.test(hemisphere) ? -1 : 1;
  const abs = Math.abs(degrees) + minutes / 60 + seconds / 3600;
  return sign * abs;
}

/**
 * Parses Decimal Degrees, DMS, DDM, Google Maps text, and Google Maps URLs into decimal degrees.
 */
export function parseCoordinates(rawInput: string): CoordinateParseResult {
  const normalized = normalizeDigits(rawInput).trim();

  if (!normalized) {
    return {
      valid: false,
      withinBangladesh: false,
      latitude: null,
      longitude: null,
      format: "unknown",
      errorCode: "empty",
    };
  }

  // 1. Short Google Maps URLs (requires server-side redirect expansion)
  if (/^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test(normalized)) {
    return {
      valid: false,
      withinBangladesh: false,
      latitude: null,
      longitude: null,
      format: "google_maps_short_url",
      needsRemoteResolve: true,
      errorCode: "short_url",
    };
  }

  // 2. Full Google Maps URLs
  if (/^https?:\/\/(www\.)?(google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)/i.test(normalized)) {
    // Prefer exact pin coords (!3dLAT!4dLNG) when present
    const exactPinMatch = normalized.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
    if (exactPinMatch) {
      return validateLatLng(
        parseFloat(exactPinMatch[1]),
        parseFloat(exactPinMatch[2]),
        "google_maps_url"
      );
    }

    // Query parameter ?q=lat,lng or ?ll=lat,lng or ?query=lat,lng
    const queryMatch = normalized.match(/[?&](?:q|ll|query|center)=(-?\d+(?:\.\d+)?)[,\s+]+(-?\d+(?:\.\d+)?)/i);
    if (queryMatch) {
      return validateLatLng(
        parseFloat(queryMatch[1]),
        parseFloat(queryMatch[2]),
        "google_maps_url"
      );
    }

    // Viewport coordinates /@lat,lng,zoom
    const atMatch = normalized.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    if (atMatch) {
      return validateLatLng(
        parseFloat(atMatch[1]),
        parseFloat(atMatch[2]),
        "google_maps_url"
      );
    }

    // Check if URL embeds a DMS string in /place/...
    const decoded = decodeURIComponent(normalized.replace(/\+/g, " "));
    const dmsInsideUrl = parseDmsOrDdm(decoded);
    if (dmsInsideUrl) {
      return validateLatLng(dmsInsideUrl.lat, dmsInsideUrl.lng, "google_maps_url");
    }
  }

  // 3. DMS / DDM formats (e.g. 24°53'41.6"N 91°52'07.3"E)
  const dmsParsed = parseDmsOrDdm(normalized);
  if (dmsParsed) {
    return validateLatLng(dmsParsed.lat, dmsParsed.lng, dmsParsed.format);
  }

  // 4. Decimal degree formats (e.g. "24.8949, 91.8687", "lat: 24.8949 lng: 91.8687", "24.8949° N, 91.8687° E")
  const decimalWithHemi = normalized.match(
    /(-?\d{1,3}(?:\.\d+)?)\s*°?\s*([NS])?\s*[,;\s/|]+\s*(-?\d{1,3}(?:\.\d+)?)\s*°?\s*([EW])?/i
  );
  if (decimalWithHemi && !/[°'′"″]/.test(normalized.replace(/°/g, ""))) {
    let lat = parseFloat(decimalWithHemi[1]);
    let lng = parseFloat(decimalWithHemi[3]);
    if (decimalWithHemi[2] && /S/i.test(decimalWithHemi[2])) lat = -Math.abs(lat);
    if (decimalWithHemi[4] && /W/i.test(decimalWithHemi[4])) lng = -Math.abs(lng);
    return validateLatLng(lat, lng, "decimal");
  }

  // Fallback decimal extraction for labeled strings like "Latitude: 24.8949 Longitude: 91.8687"
  const labeledMatch = normalized.match(
    /(?:lat(?:itude)?\s*[:=]?\s*)(-?\d{1,3}\.\d+)[\s,;]+(?:lon|lng|longitude)\s*[:=]?\s*(-?\d{1,3}\.\d+)/i
  );
  if (labeledMatch) {
    return validateLatLng(parseFloat(labeledMatch[1]), parseFloat(labeledMatch[2]), "decimal");
  }

  return {
    valid: false,
    withinBangladesh: false,
    latitude: null,
    longitude: null,
    format: "unknown",
    errorCode: "unrecognized",
  };
}

function parseDmsOrDdm(
  input: string
): { lat: number; lng: number; format: "dms" | "ddm" } | null {
  // DMS: 24°53'41.6"N 91°52'07.3"E (supports °, d, ', ′, m, ", ″, s, '' )
  const dmsRegex =
    /(\d{1,3})\s*[°d]\s*(\d{1,2})\s*['′m]\s*(\d{1,2}(?:\.\d+)?)\s*(?:["″s]|'')?\s*([NS])\s*[,;\s]*(\d{1,3})\s*[°d]\s*(\d{1,2})\s*['′m]\s*(\d{1,2}(?:\.\d+)?)\s*(?:["″s]|'')?\s*([EW])/i;
  const dmsMatch = input.match(dmsRegex);
  if (dmsMatch) {
    const lat = dmsToDecimal(
      Number(dmsMatch[1]),
      Number(dmsMatch[2]),
      Number(dmsMatch[3]),
      dmsMatch[4]
    );
    const lng = dmsToDecimal(
      Number(dmsMatch[5]),
      Number(dmsMatch[6]),
      Number(dmsMatch[7]),
      dmsMatch[8]
    );
    return { lat, lng, format: "dms" };
  }

  // DDM (Degrees Decimal Minutes): 24°53.693'N 91°52.122'E
  const ddmRegex =
    /(\d{1,3})\s*[°d]\s*(\d{1,2}(?:\.\d+)?)\s*['′m]\s*([NS])\s*[,;\s]*(\d{1,3})\s*[°d]\s*(\d{1,2}(?:\.\d+)?)\s*['′m]\s*([EW])/i;
  const ddmMatch = input.match(ddmRegex);
  if (ddmMatch) {
    const lat = dmsToDecimal(Number(ddmMatch[1]), Number(ddmMatch[2]), 0, ddmMatch[3]);
    const lng = dmsToDecimal(Number(ddmMatch[4]), Number(ddmMatch[5]), 0, ddmMatch[6]);
    return { lat, lng, format: "ddm" };
  }

  return null;
}

/**
 * Calculates great-circle straight-line distance in meters using the Haversine formula.
 */
export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000; // Earth radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Formats straight-line distance cleanly for Bengali and English interfaces.
 */
export function formatDistance(meters: number, lang: Language = "bn"): string {
  if (!Number.isFinite(meters) || meters < 0) {
    return lang === "bn" ? "দূরত্ব অজানা" : "Distance unknown";
  }

  if (meters < 1000) {
    const rounded = meters < 50 ? Math.max(5, Math.round(meters / 5) * 5) : Math.round(meters / 10) * 10;
    return lang === "bn" ? `${rounded} মিটার দূরে` : `${rounded} m away`;
  }

  const km = (meters / 1000).toFixed(1);
  return lang === "bn" ? `${km} কিলোমিটার দূরে` : `${km} km away`;
}

/**
 * Builds a proper Google Maps Directions URL using destination and optional origin coordinates.
 */
export function buildGoogleMapsDirectionsUrl(params: {
  destLat: number;
  destLng: number;
  originLat?: number | null;
  originLng?: number | null;
  travelMode?: "walking" | "driving" | "two_wheeler";
}): string {
  const search = new URLSearchParams({
    api: "1",
    destination: `${params.destLat},${params.destLng}`,
  });

  if (
    params.originLat !== undefined &&
    params.originLat !== null &&
    params.originLng !== undefined &&
    params.originLng !== null
  ) {
    search.set("origin", `${params.originLat},${params.originLng}`);
  }

  if (params.travelMode && params.travelMode !== "two_wheeler") {
    search.set("travelmode", params.travelMode);
  }

  return `https://www.google.com/maps/dir/?${search.toString()}`;
}

/**
 * Normalizes stall names and computes a Dice coefficient token/bigram similarity [0..1]
 * for duplicate tea stall detection.
 */
export function nameSimilarity(a: string, b: string): number {
  const clean = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .replace(/\s+/g, " ")
      .trim();

  const na = clean(a);
  const nb = clean(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (na.includes(nb) || nb.includes(na)) return 0.85;

  const bigrams = (str: string): Map<string, number> => {
    const map = new Map<string, number>();
    for (let i = 0; i < str.length - 1; i++) {
      const bg = str.slice(i, i + 2);
      map.set(bg, (map.get(bg) ?? 0) + 1);
    }
    return map;
  };

  const bgA = bigrams(na);
  const bgB = bigrams(nb);
  let intersection = 0;
  let totalA = 0;
  let totalB = 0;

  bgA.forEach((countA, key) => {
    totalA += countA;
    const countB = bgB.get(key) ?? 0;
    intersection += Math.min(countA, countB);
  });
  bgB.forEach((countB) => {
    totalB += countB;
  });

  if (totalA + totalB === 0) return 0;
  return (2 * intersection) / (totalA + totalB);
}
