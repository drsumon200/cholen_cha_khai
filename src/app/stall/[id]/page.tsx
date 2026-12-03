import React from "react";
import { notFound } from "next/navigation";
import { StallDetailsClient } from "@/components/StallDetailsClient";
import { getStallById } from "@/lib/stalls-service";

export const dynamic = "force-dynamic";

export default async function StallDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const stall = await getStallById(id);

  if (!stall) {
    notFound();
  }

  return <StallDetailsClient initialStall={stall} />;
}
