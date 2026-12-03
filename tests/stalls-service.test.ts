import fs from "fs/promises";
import os from "os";
import path from "path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createReportForStall,
  createReviewForStall,
  createStallSubmission,
  DuplicateStallError,
  getPlatformStats,
  getStallById,
  listModerationItems,
  listStalls,
  moderateStallStatus,
  resolveReportStatus,
} from "@/lib/stalls-service";

let tempDir: string;

beforeAll(async () => {
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "cck-test-"));
  process.env.LOCAL_DATA_DIR = tempDir;
  delete process.env.MODERATION_POLICY;
});

afterAll(async () => {
  delete process.env.LOCAL_DATA_DIR;
  await fs.rm(tempDir, { recursive: true, force: true });
});

describe("Stalls service end-to-end lifecycle", () => {
  it("submits to pending queue, blocks duplicates, approves, reviews, queries nearby, and handles reports", async () => {
    const statsBefore = await getPlatformStats();
    expect(statsBefore.total_stalls).toBe(0);

    // 1. Submit new stall -> defaults to pending
    const created = await createStallSubmission({
      name: "Hakim Malai Cha",
      district: "সিলেট",
      upazila: "জিন্দাবাজার",
      address: "Jindabazar Corner",
      description: "Famous thick malai tea",
      latitude: 24.8949,
      longitude: 91.8687,
      tea_price: 20,
      tea_types: ["malai_cha", "lal_cha"],
    });
    expect(created.status).toBe("pending");

    // Public list should still hide pending stalls
    const publicBeforeApprove = await listStalls();
    expect(publicBeforeApprove).toHaveLength(0);

    // 2. Duplicate submission near same coordinates should throw DuplicateStallError
    await expect(
      createStallSubmission({
        name: "Hakim Malai Cha",
        district: "সিলেট",
        upazila: "জিন্দাবাজার",
        address: "Near Jindabazar",
        description: null,
        latitude: 24.89495,
        longitude: 91.86872,
        tea_price: 20,
        tea_types: ["malai_cha"],
      })
    ).rejects.toThrow(DuplicateStallError);

    // 3. Moderation queue sees it & approves it
    const queue = await listModerationItems();
    expect(queue.pending_stalls).toHaveLength(1);
    const approved = await moderateStallStatus(created.id, "approved");
    expect(approved).toBe(true);

    // 4. Add review and verify breakdown + Bayesian score
    await createReviewForStall(created.id, {
      taste_rating: 5,
      price_rating: 4,
      environment_rating: 4,
      cleanliness_rating: 4,
      service_rating: 5,
      review_text: "Best malai cha in Sylhet!",
    });

    const detail = await getStallById(created.id);
    expect(detail).not.toBeNull();
    expect(detail!.review_count).toBe(1);
    expect(detail!.avg_rating).toBe(4.4);
    expect(detail!.weighted_rating).toBeGreaterThan(0);

    // 5. Nearby search returns distance_meters
    const nearby = await listStalls({
      lat: 24.8955,
      lng: 91.869,
      radiusMeters: 2000,
      sortBy: "nearest",
    });
    expect(nearby).toHaveLength(1);
    expect(nearby[0].distance_meters).toBeLessThan(200);

    // 6. Report submission and resolution
    const report = await createReportForStall(created.id, "wrong_location", "Slightly shifted pin");
    const queueAfterReport = await listModerationItems();
    expect(queueAfterReport.open_reports).toHaveLength(1);
    const resolved = await resolveReportStatus(report.id, "resolved");
    expect(resolved).toBe(true);
  });
});
