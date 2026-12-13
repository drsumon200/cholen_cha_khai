import React from "react";
import { HomeClient } from "@/components/HomeClient";
import { getPlatformStats, listStalls } from "@/lib/stalls-service";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [stats, topRatedStalls, recentStalls, publicTopStalls, googleMapsTopStalls, mapPreviewStalls] =
    await Promise.all([
      getPlatformStats(),
      listStalls({ sortBy: "highest_rated", limit: 6 }),
      listStalls({ sortBy: "recently_added", limit: 6 }),
      listStalls({ sortBy: "highest_rated", source: "public", limit: 6 }),
      listStalls({ sortBy: "highest_rated", source: "google_maps", limit: 6 }),
      listStalls({ sortBy: "highest_rated", limit: 50 }),
    ]);

  return (
    <HomeClient
      stats={stats}
      topRatedStalls={topRatedStalls}
      recentStalls={recentStalls}
      publicTopStalls={publicTopStalls}
      googleMapsTopStalls={googleMapsTopStalls}
      mapPreviewStalls={mapPreviewStalls}
    />
  );
}
