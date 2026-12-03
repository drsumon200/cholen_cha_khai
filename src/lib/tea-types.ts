import { Language, ReportReason, TeaType } from "@/types/tea-stall";

export interface TeaTypeMeta {
  id: TeaType;
  labelBn: string;
  labelEn: string;
  descriptionBn: string;
  descriptionEn: string;
}

export const TEA_TYPES: TeaTypeMeta[] = [
  {
    id: "lal_cha",
    labelBn: "লাল চা",
    labelEn: "Lal Cha (Black Tea)",
    descriptionBn: "লিকার, চিনি বা লেবু-আদা ছাড়া খাঁটি লাল চা",
    descriptionEn: "Classic strong Bangladeshi black tea liquor",
  },
  {
    id: "dudh_cha",
    labelBn: "দুধ চা",
    labelEn: "Dudh Cha (Milk Tea)",
    descriptionBn: "ঘন দুধ ও চায়ের পাতার চিরাচরিত মিশ্রণ",
    descriptionEn: "Rich condensed or fresh milk tea",
  },
  {
    id: "malai_cha",
    labelBn: "মালাই চা",
    labelEn: "Malai Cha",
    descriptionBn: "ওপরে মোটা দুধের সর বা মালাই দেওয়া চা",
    descriptionEn: "Creamy milk tea topped with thick malai",
  },
  {
    id: "ada_cha",
    labelBn: "আদা চা",
    labelEn: "Ada Cha (Ginger Tea)",
    descriptionBn: "টাটকা থেঁতলানো আদার ঝাঁঝালো লাল বা দুধ চা",
    descriptionEn: "Zesty crushed ginger infused tea",
  },
  {
    id: "lebu_cha",
    labelBn: "লেবু চা",
    labelEn: "Lebu Cha (Lemon Tea)",
    descriptionBn: "কাগজি লেবু ও হালকা বিট লবণে সতেজ চা",
    descriptionEn: "Refreshing lemon tea with a pinch of black salt",
  },
  {
    id: "masala_cha",
    labelBn: "মসলা চা",
    labelEn: "Masala Cha",
    descriptionBn: "এলাচ, দারুচিনি, লবঙ্গ ও গোলমরিচের সুগন্ধি চা",
    descriptionEn: "Aromatic spiced tea with cardamom and cinnamon",
  },
  {
    id: "rong_cha",
    labelBn: "রং চা",
    labelEn: "Rong Cha",
    descriptionBn: "হালকা লিকারের স্বচ্ছ সুগন্ধি রং চা",
    descriptionEn: "Light, fragrant clear liquor tea",
  },
  {
    id: "sat_ronga_cha",
    labelBn: "সাত রঙা চা",
    labelEn: "Seven-Layer Tea",
    descriptionBn: "শ্রীমঙ্গলের ঐতিহ্যবাহী সাত স্তরের রঙিন চা",
    descriptionEn: "Famous seven-layered tea from Sylhet & Sreemangal",
  },
  {
    id: "tulsi_cha",
    labelBn: "তুলসী চা",
    labelEn: "Tulsi Tea",
    descriptionBn: "ভেষজ তুলসী পাতার আরামদায়ক চা",
    descriptionEn: "Herbal tea brewed with fresh tulsi leaves",
  },
  {
    id: "special_cha",
    labelBn: "টং স্পেশাল",
    labelEn: "Tong Special",
    descriptionBn: "দোকানির নিজস্ব গোপন রেসিপির বিশেষ চা",
    descriptionEn: "House special blend unique to the tea stall",
  },
];

export const TEA_TYPE_MAP: Record<TeaType, TeaTypeMeta> = TEA_TYPES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<TeaType, TeaTypeMeta>
);

export const REPORT_REASONS: {
  id: ReportReason;
  labelBn: string;
  labelEn: string;
}[] = [
  {
    id: "wrong_location",
    labelBn: "ভুল লোকেশন বা ম্যাপ পিন",
    labelEn: "Incorrect location or coordinates",
  },
  {
    id: "duplicate",
    labelBn: "একই দোকানের ডুপ্লিকেট তথ্য",
    labelEn: "Duplicate tea stall listing",
  },
  {
    id: "permanently_closed",
    labelBn: "দোকানটি স্থায়ীভাবে বন্ধ হয়ে গেছে",
    labelEn: "Stall is permanently closed",
  },
  {
    id: "fake_review",
    labelBn: "ভুয়া বা স্প্যাম রিভিউ",
    labelEn: "Fake or spam review",
  },
  {
    id: "inappropriate_photo",
    labelBn: "অনুপযুক্ত ছবি",
    labelEn: "Inappropriate photograph",
  },
  {
    id: "other",
    labelBn: "অন্যান্য সমস্যা",
    labelEn: "Other issue",
  },
];

export function formatCurrencyBDT(amount: number | null | undefined, lang: Language): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return lang === "bn" ? "দাম উল্লেখ নেই" : "Price not listed";
  }
  return lang === "bn" ? `৳${amount}` : `৳${amount}`;
}

export function formatRatingScore(score: number): string {
  if (!Number.isFinite(score) || score <= 0) return "0.0";
  return score.toFixed(1);
}
