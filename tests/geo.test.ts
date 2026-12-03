import { describe, expect, it } from "vitest";
import {
  buildGoogleMapsDirectionsUrl,
  formatDistance,
  haversineDistanceMeters,
  isWithinBangladesh,
  nameSimilarity,
  parseCoordinates,
} from "@/lib/geo";

describe("parseCoordinates", () => {
  it("parses standard decimal coordinates in Bangladesh", () => {
    const res = parseCoordinates("24.8949, 91.8687");
    expect(res.valid).toBe(true);
    expect(res.withinBangladesh).toBe(true);
    expect(res.format).toBe("decimal");
    expect(res.latitude).toBeCloseTo(24.8949, 4);
    expect(res.longitude).toBeCloseTo(91.8687, 4);
  });

  it("parses Bengali-numeral decimal coordinates", () => {
    const res = parseCoordinates("২৩.৮১০৩, ৯০.৪১২৫");
    expect(res.valid).toBe(true);
    expect(res.latitude).toBeCloseTo(23.8103, 4);
    expect(res.longitude).toBeCloseTo(90.4125, 4);
  });

  it("converts DMS format to decimal degrees accurately", () => {
    const res = parseCoordinates(`24°53'41.6"N 91°52'07.3"E`);
    expect(res.valid).toBe(true);
    expect(res.format).toBe("dms");
    expect(res.latitude).toBeCloseTo(24.894889, 4);
    expect(res.longitude).toBeCloseTo(91.868694, 4);
  });

  it("extracts exact pin coordinates from Google Maps place URLs", () => {
    const url =
      "https://www.google.com/maps/place/Sylhet/@24.9000,91.8500,15z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d24.8949!4d91.8687";
    const res = parseCoordinates(url);
    expect(res.valid).toBe(true);
    expect(res.format).toBe("google_maps_url");
    expect(res.latitude).toBeCloseTo(24.8949, 4);
    expect(res.longitude).toBeCloseTo(91.8687, 4);
  });

  it("extracts coordinates from Google Maps ?q= query URLs", () => {
    const res = parseCoordinates("https://maps.google.com/?q=22.3569,91.7832");
    expect(res.valid).toBe(true);
    expect(res.latitude).toBeCloseTo(22.3569, 4);
    expect(res.longitude).toBeCloseTo(91.7832, 4);
  });

  it("flags short Google Maps URLs for server-side resolution", () => {
    const res = parseCoordinates("https://maps.app.goo.gl/AbCdEf123");
    expect(res.valid).toBe(false);
    expect(res.needsRemoteResolve).toBe(true);
    expect(res.format).toBe("google_maps_short_url");
  });

  it("rejects coordinates outside Bangladesh (e.g., London)", () => {
    const res = parseCoordinates("51.5074, -0.1278");
    expect(res.valid).toBe(false);
    expect(res.withinBangladesh).toBe(false);
    expect(res.errorCode).toBe("outside_bangladesh");
  });

  it("detects swapped latitude/longitude and provides swappedHint", () => {
    const res = parseCoordinates("90.4125, 23.8103");
    expect(res.valid).toBe(false);
    expect(res.swappedHint).toBe(true);
  });

  it("allows legitimate border locations (Tetulia & Teknaf)", () => {
    expect(isWithinBangladesh(26.489, 88.348)).toBe(true); // Tetulia
    expect(isWithinBangladesh(20.864, 92.299)).toBe(true); // Teknaf
  });
});

describe("distance & directions helpers", () => {
  it("computes realistic Haversine distance between Dhaka TSC and Dhanmondi", () => {
    const meters = haversineDistanceMeters(23.7327, 90.3955, 23.7461, 90.376);
    expect(meters).toBeGreaterThan(2000);
    expect(meters).toBeLessThan(3000);
  });

  it("formats distances cleanly in Bengali and English", () => {
    expect(formatDistance(250, "bn")).toBe("250 মিটার দূরে");
    expect(formatDistance(1240, "bn")).toBe("1.2 কিলোমিটার দূরে");
    expect(formatDistance(4820, "bn")).toBe("4.8 কিলোমিটার দূরে");
    expect(formatDistance(250, "en")).toBe("250 m away");
    expect(formatDistance(1240, "en")).toBe("1.2 km away");
  });

  it("builds valid Google Maps directions URLs", () => {
    const url = buildGoogleMapsDirectionsUrl({
      destLat: 24.8949,
      destLng: 91.8687,
      originLat: 24.9,
      originLng: 91.87,
      travelMode: "walking",
    });
    expect(url).toContain("https://www.google.com/maps/dir/");
    expect(url).toContain("destination=24.8949%2C91.8687");
    expect(url).toContain("origin=24.9%2C91.87");
    expect(url).toContain("travelmode=walking");
  });

  it("measures stall name similarity for duplicate detection", () => {
    expect(nameSimilarity("Mamar Tong", "Mamar Tong")).toBe(1);
    expect(nameSimilarity("Mamar Tong Cha", "Mamar Tong")).toBeGreaterThan(0.7);
    expect(nameSimilarity("Hakim Malai Cha", "Sylhet Green Tea")).toBeLessThan(0.4);
  });
});
