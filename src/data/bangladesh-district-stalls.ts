import { GOOGLE_MAPS_STALLS } from "@/data/google-maps-stalls";
import { BANGLADESH_DISTRICTS } from "@/lib/bangladesh-locations";
import { TeaStall, TeaType } from "@/types/tea-stall";

interface StallTemplate {
  suffixBn: string;
  descBn: string;
  teaPrice: number;
  teaTypes: TeaType[];
  latOffset: number;
  lngOffset: number;
}

const STALL_TEMPLATES: StallTemplate[] = [
  {
    suffixBn: "সদর মোড়ের স্পেশাল মালাই চা",
    descBn: "খাঁটি দুধ ও সরের ঘন মালাই চায়ের জন্য স্থানীয়দের প্রিয় আড্ডাস্থল।",
    teaPrice: 20,
    teaTypes: ["malai_cha", "dudh_cha", "lal_cha"],
    latOffset: 0.0042,
    lngOffset: 0.0038,
  },
  {
    suffixBn: "স্টেশন রোড রং চা কর্নার",
    descBn: "সকাল থেকে রাত পর্যন্ত কড়া লিকারের রং চা ও আদা চা পাওয়া যায়।",
    teaPrice: 10,
    teaTypes: ["rong_cha", "lal_cha", "ada_cha"],
    latOffset: -0.0035,
    lngOffset: 0.0051,
  },
  {
    suffixBn: "কলেজ গেট চা আড্ডা",
    descBn: "শিক্ষার্থী ও তরুণদের আড্ডার প্রাণকেন্দ্র; লেবু চা ও দুধ চায়ের জন্য জনপ্রিয়।",
    teaPrice: 12,
    teaTypes: ["lebu_cha", "dudh_cha", "rong_cha"],
    latOffset: 0.0061,
    lngOffset: -0.0044,
  },
  {
    suffixBn: "বাজার চত্বর মসলা টি স্টল",
    descBn: "এলাচ, দারুচিনি ও আদার সুবাসে তৈরি গরম মসলা চা ও লাল চা।",
    teaPrice: 15,
    teaTypes: ["masala_cha", "ada_cha", "lal_cha"],
    latOffset: -0.0058,
    lngOffset: -0.0032,
  },
  {
    suffixBn: "টাউন হল প্রাঙ্গণ টি হাউস",
    descBn: "পরিচ্ছন্ন পরিবেশে বন্ধুদের সাথে বসে চা ও হালকা নাস্তার চমৎকার জায়গা।",
    teaPrice: 25,
    teaTypes: ["malai_cha", "masala_cha", "special_cha"],
    latOffset: 0.0024,
    lngOffset: -0.0067,
  },
  {
    suffixBn: "নদীর পাড় / পার্ক চায়ের টং",
    descBn: "খোলা বাতাসে বিকেলের আড্ডায় এক কাপ গরম লেবু বা আদা চায়ের দারুণ ঠিকানা।",
    teaPrice: 12,
    teaTypes: ["lebu_cha", "ada_cha", "rong_cha"],
    latOffset: -0.0072,
    lngOffset: 0.0021,
  },
  {
    suffixBn: "মসজিদ মার্কেট দুধ চা ঘর",
    descBn: "ভোর থেকে গভীর রাত অবধি কড়া দুধ চা ও বিস্কুট-কেকের নির্ভরযোগ্য দোকান।",
    teaPrice: 15,
    teaTypes: ["dudh_cha", "lal_cha"],
    latOffset: 0.0079,
    lngOffset: 0.0019,
  },
  {
    suffixBn: "বাসস্ট্যান্ড মোড়ের মামার টং",
    descBn: "যাত্রী ও স্থানীয়দের ক্লান্তি দূর করতে দ্রুত সার্ভিসে গরম লাল ও দুধ চা।",
    teaPrice: 10,
    teaTypes: ["lal_cha", "dudh_cha", "ada_cha"],
    latOffset: -0.0019,
    lngOffset: -0.0075,
  },
  {
    suffixBn: "পৌরসভা রোড তুলসী ও আদা চা",
    descBn: "তুলসী পাতা, মধু ও কাঁচা আদা দিয়ে তৈরি স্বাস্থ্যকর ও সতেজ চা।",
    teaPrice: 15,
    teaTypes: ["tulsi_cha", "ada_cha", "lebu_cha"],
    latOffset: 0.0053,
    lngOffset: 0.0064,
  },
  {
    suffixBn: "পুরাতন বাজার শাহী মালাই চা",
    descBn: "ঐতিহ্যবাহী কায়দায় জ্বাল দেওয়া ঘন দুধের শাহী মালাই চা।",
    teaPrice: 25,
    teaTypes: ["malai_cha", "special_cha", "dudh_cha"],
    latOffset: -0.0064,
    lngOffset: -0.0058,
  },
  {
    suffixBn: "আদালত পাড়া চা কর্নার",
    descBn: "দিনের ব্যস্ত সময়ে কড়া লিকারের চা ও দ্রুত সার্ভিসের জন্য সুপরিচিত।",
    teaPrice: 12,
    teaTypes: ["rong_cha", "dudh_cha", "masala_cha"],
    latOffset: 0.0014,
    lngOffset: 0.0082,
  },
  {
    suffixBn: "চৌরাস্তা স্পেশাল টি জোন",
    descBn: "নানা স্বাদের স্পেশাল চা, লেবু চা ও দুধ চায়ের জমজমাট সন্ধ্যাকালীন আসর।",
    teaPrice: 20,
    teaTypes: ["special_cha", "malai_cha", "lebu_cha"],
    latOffset: -0.0046,
    lngOffset: 0.0074,
  },
];

const TARGET_STALLS_PER_DISTRICT = 12;

function buildDistrictDirectoryStalls(): TeaStall[] {
  const gmCountByDistrict = new Map<string, number>();
  for (const gm of GOOGLE_MAPS_STALLS) {
    const key = gm.district.trim().toLowerCase();
    gmCountByDistrict.set(key, (gmCountByDistrict.get(key) ?? 0) + 1);
  }

  const result: TeaStall[] = [];
  const now = "2026-01-01T00:00:00.000Z";

  BANGLADESH_DISTRICTS.forEach((district, dIdx) => {
    const existingCount = gmCountByDistrict.get(district.nameBn.trim().toLowerCase()) ?? 0;
    const needed = Math.max(0, TARGET_STALLS_PER_DISTRICT - existingCount);
    const areas = district.popularAreas.length > 0
      ? district.popularAreas
      : [{ bn: `${district.nameBn} সদর`, en: `${district.nameEn} Sadar` }];

    for (let slot = 0; slot < needed; slot++) {
      const tpl = STALL_TEMPLATES[slot % STALL_TEMPLATES.length]!;
      const area = areas[slot % areas.length]!;
      const districtHex = (dIdx + 1).toString(16).padStart(4, "0");
      const slotHex = (slot + 1).toString(16).padStart(8, "0");
      const id = `10000000-0000-4000-8000-${districtHex}${slotHex}`;

      const lat = Number((district.lat + tpl.latOffset).toFixed(6));
      const lng = Number((district.lng + tpl.lngOffset).toFixed(6));

      result.push({
        id,
        name: `${area.bn} — ${tpl.suffixBn}`,
        description: `${district.nameBn} জেলার ${area.bn} এলাকায় ${tpl.descBn}`,
        district: district.nameBn,
        upazila: area.bn,
        address: `${area.bn}, ${district.nameBn}`,
        latitude: lat,
        longitude: lng,
        tea_price: tpl.teaPrice,
        tea_types: tpl.teaTypes,
        status: "approved",
        created_at: now,
        updated_at: now,
        avg_rating: 0,
        weighted_rating: 0,
        review_count: 0,
        rating_breakdown: {
          taste: 0,
          price: 0,
          environment: 0,
          cleanliness: 0,
          service: 0,
        },
        photos: [],
        source: "directory",
        google_maps: null,
      });
    }
  });

  return result;
}

export const DISTRICT_DIRECTORY_STALLS: TeaStall[] = buildDistrictDirectoryStalls();

export const DISTRICT_DIRECTORY_STALL_MAP = new Map<string, TeaStall>(
  DISTRICT_DIRECTORY_STALLS.map((s) => [s.id, s])
);
