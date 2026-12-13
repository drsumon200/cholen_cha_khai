import fs from "fs/promises";
import path from "path";
import {
  ReportReason,
  StallStatus,
  TeaStallPhoto,
  TeaStallReview,
  TeaType,
} from "@/types/tea-stall";

export interface StoredStallRecord {
  id: string;
  name: string;
  description: string | null;
  district: string;
  upazila: string;
  address: string;
  latitude: number;
  longitude: number;
  tea_price: number | null;
  tea_types: TeaType[];
  status: StallStatus;
  created_at: string;
  updated_at: string;
}

export interface StoredReportRecord {
  id: string;
  tea_stall_id: string;
  report_reason: ReportReason;
  description: string | null;
  status: "open" | "reviewed" | "resolved" | "dismissed";
  created_at: string;
}

export interface StoredContributionRecord {
  id: string;
  tea_stall_id: string;
  submission_status: "pending" | "approved" | "rejected";
  submitted_at: string;
}

export interface StoredRateLimitEvent {
  id: string;
  action: string;
  actor_hash: string;
  target_id: string | null;
  content_hash: string | null;
  created_at: string;
}

export interface LocalDatabaseSchema {
  tea_stalls: StoredStallRecord[];
  reviews: TeaStallReview[];
  photos: TeaStallPhoto[];
  reports: StoredReportRecord[];
  contributions: StoredContributionRecord[];
  rate_limit_events?: StoredRateLimitEvent[];
}

function getDataDir() {
  return process.env.LOCAL_DATA_DIR || path.join(process.cwd(), ".local-data");
}

function getStorePath() {
  return path.join(getDataDir(), "store.json");
}

function getUploadsDir() {
  return path.join(getDataDir(), "uploads");
}

const EMPTY_DB: LocalDatabaseSchema = {
  tea_stalls: [],
  reviews: [],
  photos: [],
  reports: [],
  contributions: [],
};

let memoryFallback: LocalDatabaseSchema = {
  tea_stalls: [],
  reviews: [],
  photos: [],
  reports: [],
  contributions: [],
};

export async function readLocalStore(): Promise<LocalDatabaseSchema> {
  try {
    const raw = await fs.readFile(getStorePath(), "utf-8");
    const parsed = JSON.parse(raw) as Partial<LocalDatabaseSchema>;
    return {
      tea_stalls: parsed.tea_stalls ?? [],
      reviews: parsed.reviews ?? [],
      photos: parsed.photos ?? [],
      reports: parsed.reports ?? [],
      contributions: parsed.contributions ?? [],
      rate_limit_events: parsed.rate_limit_events ?? [],
    };
  } catch {
    return memoryFallback;
  }
}

export async function writeLocalStore(data: LocalDatabaseSchema): Promise<void> {
  memoryFallback = data;
  try {
    await fs.mkdir(getDataDir(), { recursive: true });
    await fs.writeFile(getStorePath(), JSON.stringify(data, null, 2), "utf-8");
  } catch {
    // Serverless/Worker environments without writable filesystem fall back to memory
  }
}

export async function saveLocalUpload(
  filename: string,
  buffer: Buffer
): Promise<string> {
  await fs.mkdir(getUploadsDir(), { recursive: true });
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const fullPath = path.join(getUploadsDir(), safeName);
  await fs.writeFile(fullPath, buffer);
  return `/api/local-uploads/${encodeURIComponent(safeName)}`;
}

export async function readLocalUpload(filename: string): Promise<Buffer | null> {
  try {
    const safeName = path.basename(filename);
    const fullPath = path.join(getUploadsDir(), safeName);
    return await fs.readFile(fullPath);
  } catch {
    return null;
  }
}

export { EMPTY_DB };
