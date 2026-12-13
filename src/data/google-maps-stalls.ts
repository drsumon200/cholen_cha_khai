import { GoogleMapsMeta, TeaStall, TeaType } from "@/types/tea-stall";

export interface CuratedGoogleMapsStall {
  id: string;
  name: string;
  description: string;
  district: string;
  upazila: string;
  address: string;
  latitude: number;
  longitude: number;
  tea_price: number;
  tea_types: TeaType[];
  google_maps: GoogleMapsMeta;
}

export const GOOGLE_MAPS_STALLS: CuratedGoogleMapsStall[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    name: "টিএসসি চায়ের আড্ডা (TSC Tea Stalls, DU)",
    description:
      "ঢাকা বিশ্ববিদ্যালয়ের টিএসসি প্রাঙ্গণের ঐতিহ্যবাহী উন্মুক্ত চায়ের আড্ডা। রং চা, আদা চা, আর ঘন মালাই চায়ের সাথে ক্যাম্পাসের প্রাণবন্ত পরিবেশ।",
    district: "ঢাকা",
    upazila: "টিএসসি / ঢাকা বিশ্ববিদ্যালয়",
    address: "টিএসসি চত্বর, ঢাকা বিশ্ববিদ্যালয়, শাহবাগ, ঢাকা ১০০০",
    latitude: 23.7339,
    longitude: 90.3955,
    tea_price: 10,
    tea_types: ["lal_cha", "rong_cha", "ada_cha", "malai_cha", "lebu_cha"],
    google_maps: {
      rating: 4.7,
      review_count: 14200,
      maps_url: "https://www.google.com/maps/search/?api=1&query=23.7339,90.3955",
      reviews: [
        {
          author: "Tanvir Ahmed",
          rating: 5,
          text: "ঢাকার সেরা চায়ের আড্ডা! সন্ধ্যায় টিএসসির চত্বরে বসে এক কাপ গরম আদা চা আর আড্ডার কোনো তুলনা হয় না।",
          relative_time: "2 weeks ago",
        },
        {
          author: "Nusrat Jahan",
          rating: 5,
          text: "Vibrant campus vibe from morning till late night. Affordable rong cha and malai cha with friends.",
          relative_time: "1 month ago",
        },
        {
          author: "Rakibul Hasan",
          rating: 4,
          text: "অসাধারণ পরিবেশ এবং খুব কম দামে দারুণ চা। ছুটির দিনে একটু ভিড় থাকে।",
          relative_time: "2 months ago",
        },
      ],
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    name: "চা বাড়ি ক্যাফে (Cha Bari Cafe)",
    description:
      "মোহাম্মদপুরের জনপ্রিয় ও উচ্চ রেটিংপ্রাপ্ত চায়ের ক্যাফে। স্পেশাল মালাই চা, মসলা চা ও স্ন্যাক্সের জন্য শিক্ষার্থী ও স্থানীয়দের প্রিয় আড্ডাস্থল।",
    district: "ঢাকা",
    upazila: "মোহাম্মদপুর",
    address: "সলিমুল্লাহ রোড / তাজমহল রোড এলাকা, মোহাম্মদপুর, ঢাকা ১২০৭",
    latitude: 23.7654,
    longitude: 90.3612,
    tea_price: 30,
    tea_types: ["malai_cha", "masala_cha", "dudh_cha", "special_cha"],
    google_maps: {
      rating: 4.8,
      review_count: 840,
      maps_url: "https://www.google.com/maps/search/?api=1&query=23.7654,90.3612",
      reviews: [
        {
          author: "Mahmudul Karim",
          rating: 5,
          text: "মোহাম্মদপুরের অন্যতম সেরা চা পাওয়া যায় এখানে। মালাই চায়ের ঘনত্ব ও স্বাদ অসাধারণ, পরিবেশও পরিচ্ছন্ন।",
          relative_time: "1 week ago",
        },
        {
          author: "Sadia Afrin",
          rating: 5,
          text: "Cozy hangout place with super friendly service and great masala cha at pocket-friendly prices.",
          relative_time: "3 weeks ago",
        },
      ],
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    name: "চা অ্যান্ড চিল (Cha & Chill, Dhanmondi)",
    description:
      "বন্ধুদের সাথে আরামদায়ক পরিবেশে চা ও স্ন্যাক্স উপভোগ করার জন্য ধানমন্ডির জনপ্রিয় বাজেট-ফ্রেন্ডলি টি হাউস।",
    district: "ঢাকা",
    upazila: "ধানমন্ডি",
    address: "সাতমসজিদ রোড, সীমান্ত স্কয়ার সংলগ্ন, ধানমন্ডি, ঢাকা ১২০৯",
    latitude: 23.7389,
    longitude: 90.3755,
    tea_price: 35,
    tea_types: ["dudh_cha", "masala_cha", "malai_cha", "lebu_cha"],
    google_maps: {
      rating: 4.4,
      review_count: 620,
      maps_url: "https://www.google.com/maps/search/?api=1&query=23.7389,90.3755",
      reviews: [
        {
          author: "Farhan Sadik",
          rating: 4,
          text: "Clean seating and pocket-friendly tea & snacks. Great spot for evening hangouts.",
          relative_time: "2 weeks ago",
        },
        {
          author: "Tahmid Chowdhury",
          rating: 5,
          text: "চায়ের সাথে গরম শিঙাড়া আর পরিচ্ছন্ন পরিবেশ—সব মিলিয়ে দারুণ।",
          relative_time: "1 month ago",
        },
      ],
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000004",
    name: "১১'স টি (11's Tea, Banani)",
    description:
      "বনানী ১১ নম্বর রোডের জনপ্রিয় স্পেশালিটি টি স্পট। বৈচিত্র্যময় ফ্লেভারের চা ও দ্রুত সার্ভিসের জন্য পরিচিত।",
    district: "ঢাকা",
    upazila: "গুলশান / বনানী",
    address: "রোড ১১, ব্লক এফ, বনানী, ঢাকা ১২১৩",
    latitude: 23.7937,
    longitude: 90.4066,
    tea_price: 50,
    tea_types: ["special_cha", "masala_cha", "malai_cha", "lebu_cha"],
    google_maps: {
      rating: 4.5,
      review_count: 510,
      maps_url: "https://www.google.com/maps/search/?api=1&query=23.7937,90.4066",
      reviews: [
        {
          author: "Rashedul Islam",
          rating: 5,
          text: "Banani Road 11-এ দ্রুত ও দারুণ স্বাদের স্পেশাল চা পাওয়ার সেরা জায়গা।",
          relative_time: "3 weeks ago",
        },
        {
          author: "Zarin Tasnim",
          rating: 4,
          text: "Consistent taste and nice evening vibe in Banani.",
          relative_time: "1 month ago",
        },
      ],
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000005",
    name: "নাজিরাবাজার মালাই চা কর্নার (Old Dhaka Malai Cha)",
    description:
      "পুরান ঢাকার ঐতিহ্যবাহী ঘন দুধ ও মালাইয়ের চা। রাত গভীর হলেও এখানে চায়ের চুলায় গরম ধোঁয়া ওড়ে।",
    district: "ঢাকা",
    upazila: "পুরান ঢাকা",
    address: "নাজিরাবাজার মোড়, বংশাল, পুরান ঢাকা ১১০০",
    latitude: 23.7196,
    longitude: 90.4048,
    tea_price: 25,
    tea_types: ["malai_cha", "dudh_cha", "masala_cha"],
    google_maps: {
      rating: 4.6,
      review_count: 980,
      maps_url: "https://www.google.com/maps/search/?api=1&query=23.7196,90.4048",
      reviews: [
        {
          author: "Imran Hossain",
          rating: 5,
          text: "পুরান ঢাকায় বিরিয়ানির পর এক কাপ ঘন মালাই চা না খেলে যেন অসম্পূর্ণ থেকে যায়!",
          relative_time: "1 week ago",
        },
        {
          author: "Kamrul Hasan",
          rating: 5,
          text: "Rich creamy malai cha served hot even past midnight.",
          relative_time: "1 month ago",
        },
      ],
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000006",
    name: "চাওয়ালা (Cha Wala, Mirpur 60 Feet)",
    description:
      "মিরপুর ৬০ ফিট রাস্তার পাশে রেট্রো থিমের জনপ্রিয় চায়ের দোকান। মসলা চা ও স্পেশাল দুধ চায়ের জন্য পরিচিত।",
    district: "ঢাকা",
    upazila: "মিরপুর",
    address: "৬০ ফিট রোড, মিরপুর ২, ঢাকা ১২১৬",
    latitude: 23.7925,
    longitude: 90.3654,
    tea_price: 25,
    tea_types: ["masala_cha", "dudh_cha", "malai_cha", "special_cha"],
    google_maps: {
      rating: 4.3,
      review_count: 430,
      maps_url: "https://www.google.com/maps/search/?api=1&query=23.7925,90.3654",
      reviews: [
        {
          author: "Mehedi Hasan",
          rating: 4,
          text: "সুন্দর সাজানো-গোছানো পরিবেশ আর মসলা চায়ের ঘ্রাণ খুব ভালো।",
          relative_time: "2 weeks ago",
        },
      ],
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000007",
    name: "আদি নীলকণ্ঠ টি কেবিন ১ (Adi Nilkantha Tea Cabin)",
    description:
      "বিখ্যাত সাত রঙা চায়ের (৭ ও ৮ লেয়ারের চা) জন্মস্থান। রমেশ রাম গৌরের তৈরি এই অনন্য চা পর্যটকদের কাছে বাংলাদেশের অন্যতম বড় আকর্ষণ।",
    district: "মৌলভীবাজার",
    upazila: "শ্রীমঙ্গল",
    address: "রামনগর মণিপুরী পাড়া, শ্রীমঙ্গল, মৌলভীবাজার ৩২১০",
    latitude: 24.3036,
    longitude: 91.7376,
    tea_price: 80,
    tea_types: ["sat_ronga_cha", "special_cha", "lebu_cha", "tulsi_cha"],
    google_maps: {
      rating: 4.3,
      review_count: 6850,
      maps_url: "https://www.google.com/maps/search/?api=1&query=24.3036,91.7376",
      reviews: [
        {
          author: "Arifur Rahman",
          rating: 5,
          text: "শ্রীমঙ্গল এলে সাত রঙা চা অবশ্যই ট্রাই করা উচিত। প্রতিটি লেয়ারের আলাদা স্বাদ অবিশ্বাস্য!",
          relative_time: "1 week ago",
        },
        {
          author: "Elena Gomez",
          rating: 4,
          text: "Iconic birthplace of the 7-layer tea in Bangladesh. Very busy on weekends, best visited in the morning.",
          relative_time: "3 weeks ago",
        },
      ],
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000008",
    name: "নীলকণ্ঠ টি কেবিন ২ (Nilkantha Tea Cabin 2)",
    description:
      "কালীঘাট রোডে অবস্থিত নীলকণ্ঠের দ্বিতীয় শাখা। চা বাগানের সবুজ পরিবেশের পাশে বসে সাত রঙা চা উপভোগের সুযোগ।",
    district: "মৌলভীবাজার",
    upazila: "শ্রীমঙ্গল",
    address: "১৪ রাইফেলস ব্যাটালিয়ন সেন্টারের পাশে, কালীঘাট রোড, শ্রীমঙ্গল",
    latitude: 24.2981,
    longitude: 91.7418,
    tea_price: 80,
    tea_types: ["sat_ronga_cha", "special_cha", "malai_cha"],
    google_maps: {
      rating: 4.2,
      review_count: 2340,
      maps_url: "https://www.google.com/maps/search/?api=1&query=24.2981,91.7418",
      reviews: [
        {
          author: "Shafiqul Alam",
          rating: 4,
          text: "মূল শাখার তুলনায় এখানে বসার জায়গা বেশ প্রশস্ত ও সুন্দর।",
          relative_time: "1 month ago",
        },
      ],
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000009",
    name: "মালনীছড়া চা বাগান টি স্টল (Malnicherra Tea Corner)",
    description:
      "উপমহাদেশের প্রাচীনতম মালনীছড়া চা বাগানের কোলঘেঁষে তাজা পাতার রং চা ও লেবু চায়ের স্বাদ।",
    district: "সিলেট",
    upazila: "সিলেট সদর",
    address: "মালনীছড়া চা বাগান গেট, এয়ারপোর্ট রোড, সিলেট",
    latitude: 24.9228,
    longitude: 91.8716,
    tea_price: 15,
    tea_types: ["rong_cha", "lal_cha", "lebu_cha", "ada_cha"],
    google_maps: {
      rating: 4.6,
      review_count: 1890,
      maps_url: "https://www.google.com/maps/search/?api=1&query=24.9228,91.8716",
      reviews: [
        {
          author: "Nayeem Siddiqui",
          rating: 5,
          text: "চা বাগানের সবুজের মাঝে দাঁড়িয়ে তাজা চায়ের লিকার—সিলেট ভ্রমণের সেরা অভিজ্ঞতা।",
          relative_time: "2 weeks ago",
        },
      ],
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000010",
    name: "জিন্দাবাজার মালাই চা কর্নার (Jindabazar Malai Cha)",
    description:
      "সিলেটের ব্যস্ত জিন্দাবাজার এলাকায় খাঁটি দুধের ঘন মালাই চা ও আদা চায়ের জনপ্রিয় ঠিকানা।",
    district: "সিলেট",
    upazila: "জিন্দাবাজার",
    address: "জিন্দাবাজার পয়েন্ট, সিলেট ৩১০০",
    latitude: 24.8949,
    longitude: 91.8687,
    tea_price: 20,
    tea_types: ["malai_cha", "dudh_cha", "ada_cha"],
    google_maps: {
      rating: 4.4,
      review_count: 540,
      maps_url: "https://www.google.com/maps/search/?api=1&query=24.8949,91.8687",
      reviews: [
        {
          author: "Foysal Ahmed",
          rating: 4,
          text: "সিলেটের প্রাণকেন্দ্রে চমৎকার মালাই চা। দামও বেশ সাশ্রয়ী।",
          relative_time: "3 weeks ago",
        },
      ],
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000011",
    name: "সিআরবি শিরীষতলা চায়ের আড্ডা (CRB Shirishtala Tea Stalls)",
    description:
      "চট্টগ্রামের শতবর্ষী শিরীষ গাছের ছায়ায় পাহাড়ি বাতাসে বসে গরম চা খাওয়ার সবচেয়ে জনপ্রিয় উন্মুক্ত স্থান।",
    district: "চট্টগ্রাম",
    upazila: "সিআরবি",
    address: "শিরীষতলা, সিআরবি (CRB), চট্টগ্রাম ৪০০০",
    latitude: 22.3407,
    longitude: 91.8235,
    tea_price: 15,
    tea_types: ["lal_cha", "malai_cha", "ada_cha", "lebu_cha"],
    google_maps: {
      rating: 4.7,
      review_count: 8900,
      maps_url: "https://www.google.com/maps/search/?api=1&query=22.3407,91.8235",
      reviews: [
        {
          author: "Asif Iqbal",
          rating: 5,
          text: "চট্টগ্রামের সবচেয়ে সুন্দর প্রাকৃতিক পরিবেশে চায়ের আড্ডা। বিকেলে বাতাস আর গরম চা মন ভালো করে দেয়।",
          relative_time: "5 days ago",
        },
        {
          author: "Nadia Sultana",
          rating: 5,
          text: "Century-old trees, peaceful greenery, and freshly brewed cha everywhere around CRB.",
          relative_time: "3 weeks ago",
        },
      ],
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000012",
    name: "কুঞ্জ পরিবার (Kunj Poribar - Tea & Books)",
    description:
      "সিআরবিতে বিশ্ববিদ্যালয় শিক্ষার্থীদের পরিচালিত নান্দনিক চায়ের দোকান, যেখানে চায়ের সাথে খোলা আকাশের নিচে বই পড়ার ব্যবস্থা রয়েছে।",
    district: "চট্টগ্রাম",
    upazila: "সিআরবি",
    address: "সিআরবি শিরীষতলা রোড, চট্টগ্রাম ৪০০০",
    latitude: 22.3412,
    longitude: 91.8241,
    tea_price: 20,
    tea_types: ["rong_cha", "masala_cha", "malai_cha", "tulsi_cha"],
    google_maps: {
      rating: 4.6,
      review_count: 310,
      maps_url: "https://www.google.com/maps/search/?api=1&query=22.3412,91.8241",
      reviews: [
        {
          author: "Tanjim Mahmud",
          rating: 5,
          text: "বই আর চা—দুটোই একসাথে! খুবই চমৎকার একটি উদ্যোগ এবং ব্যবহারও অমায়িক।",
          relative_time: "2 weeks ago",
        },
      ],
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000013",
    name: "রাজা মামা টি স্টল (Raja Mama Tea Stall)",
    description:
      "কক্সবাজারের আলোচিত ৬০+ ফ্লেভারের চায়ের দোকান! আম, চকলেট, মালাই, মসলাসহ নানা স্বাদের বৈচিত্র্যময় চায়ের জন্য দেশজুড়ে পরিচিত।",
    district: "কক্সবাজার",
    upazila: "কক্সবাজার সদর",
    address: "কলাতলী / মেইন রোড, কক্সবাজার ৪৭০০",
    latitude: 21.4272,
    longitude: 92.0058,
    tea_price: 30,
    tea_types: ["special_cha", "masala_cha", "malai_cha", "lebu_cha"],
    google_maps: {
      rating: 4.5,
      review_count: 1150,
      maps_url: "https://www.google.com/maps/search/?api=1&query=21.4272,92.0058",
      reviews: [
        {
          author: "Sajib Hossain",
          rating: 5,
          text: "৬০টিরও বেশি ফ্লেভারের চা পাওয়া যায়! কক্সবাজার ঘুরতে এলে অবশ্যই একবার ট্রাই করবেন।",
          relative_time: "1 week ago",
        },
      ],
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000014",
    name: "পদ্মা গার্ডেন টি কর্নার (Padma Garden Tea Stalls)",
    description:
      "রাজশাহীর পদ্মা পাড়ে সূর্যাস্ত দেখতে দেখতে কড়া রং চা বা ঘন দুধ চায়ের জন্য সেরা জায়গা।",
    district: "রাজশাহী",
    upazila: "রাজশাহী সদর",
    address: "পদ্মা গার্ডেন, পদ্মা পাড়, রাজশাহী ৬০০০",
    latitude: 24.3636,
    longitude: 88.6011,
    tea_price: 15,
    tea_types: ["rong_cha", "dudh_cha", "ada_cha", "lebu_cha"],
    google_maps: {
      rating: 4.6,
      review_count: 3420,
      maps_url: "https://www.google.com/maps/search/?api=1&query=24.3636,88.6011",
      reviews: [
        {
          author: "Ashikur Zaman",
          rating: 5,
          text: "পদ্মার নির্মল বাতাসে বসে গরম চা খাওয়ার অনুভূতিই আলাদা।",
          relative_time: "2 weeks ago",
        },
      ],
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000015",
    name: "শিববাড়ী মোড় ও রূপসা চা কর্নার (Shibbari Tea Corner)",
    description:
      "খুলনা শহরের প্রাণকেন্দ্র শিববাড়ী মোড়ে সন্ধ্যা ও রাতের আড্ডায় কড়া দুধ চা ও মালাই চায়ের জনপ্রিয় ঠিকানা।",
    district: "খুলনা",
    upazila: "খুলনা সদর",
    address: "শিববাড়ী মোড়, কেডিএ অ্যাভিনিউ, খুলনা ৯১০০",
    latitude: 22.8155,
    longitude: 89.5535,
    tea_price: 15,
    tea_types: ["dudh_cha", "malai_cha", "lal_cha"],
    google_maps: {
      rating: 4.4,
      review_count: 760,
      maps_url: "https://www.google.com/maps/search/?api=1&query=22.8155,89.5535",
      reviews: [
        {
          author: "Noman Sheikh",
          rating: 4,
          text: "খুলনায় বন্ধুদের সাথে আড্ডা আর চায়ের জন্য দারুণ জমজমাট জায়গা।",
          relative_time: "1 month ago",
        },
      ],
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000016",
    name: "কান্দিরপাড় মালাই চা কর্নার (Kandirpar Malai Cha)",
    description:
      "কুমিল্লার খাঁটি দুধ ও মালাইয়ের স্বাদে তৈরি ঘন মালাই চা—কান্দিরপাড়ের সন্ধ্যায় চায়ের প্রেমীদের ভিড়।",
    district: "কুমিল্লা",
    upazila: "কুমিল্লা সদর",
    address: "কান্দিরপাড় টাউন হল সংলগ্ন, কুমিল্লা ৩৫০০",
    latitude: 23.4607,
    longitude: 91.1809,
    tea_price: 20,
    tea_types: ["malai_cha", "dudh_cha", "rong_cha"],
    google_maps: {
      rating: 4.5,
      review_count: 680,
      maps_url: "https://www.google.com/maps/search/?api=1&query=23.4607,91.1809",
      reviews: [
        {
          author: "Tariqul Islam",
          rating: 5,
          text: "কুমিল্লার আসল দুধের মালাই চা! স্বাদ মুখে লেগে থাকার মতো।",
          relative_time: "3 weeks ago",
        },
      ],
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000017",
    name: "জয়নুল আবেদিন পার্ক চা কর্নার (Park Tea Corner, Mymensingh)",
    description:
      "ব্রহ্মপুত্র নদের তীরে জয়নুল আবেদিন পার্কে হাঁটাহাঁটির পর চমৎকার রং চা ও আদা চায়ের আড্ডা।",
    district: "ময়মনসিংহ",
    upazila: "ময়মনসিংহ সদর",
    address: "জয়নুল আবেদিন পার্ক, ব্রহ্মপুত্র পাড়, ময়মনসিংহ ২২০০",
    latitude: 24.7564,
    longitude: 90.4065,
    tea_price: 15,
    tea_types: ["rong_cha", "ada_cha", "lebu_cha", "dudh_cha"],
    google_maps: {
      rating: 4.5,
      review_count: 920,
      maps_url: "https://www.google.com/maps/search/?api=1&query=24.7564,90.4065",
      reviews: [
        {
          author: "Shakil Ahmed",
          rating: 5,
          text: "নদীর পাড়ে বসে বিকেলে চায়ের কাপ হাতে সময় কাটানোর দারুণ জায়গা।",
          relative_time: "2 weeks ago",
        },
      ],
    },
  },
  {
    id: "00000000-0000-4000-8000-000000000018",
    name: "বেলস পার্ক টি স্টল (Bell's Park Tea Corner, Barishal)",
    description:
      "বরিশালের ঐতিহাসিক বেলস পার্কের পাশে সকাল-সন্ধ্যা জমজমাট চায়ের আসর।",
    district: "বরিশাল",
    upazila: "বরিশাল সদর",
    address: "বেলস পার্ক (বঙ্গবন্ধু উদ্যান) সংলগ্ন, বরিশাল ৮২০০",
    latitude: 22.6956,
    longitude: 90.3696,
    tea_price: 12,
    tea_types: ["lal_cha", "dudh_cha", "ada_cha"],
    google_maps: {
      rating: 4.4,
      review_count: 610,
      maps_url: "https://www.google.com/maps/search/?api=1&query=22.6956,90.3696",
      reviews: [
        {
          author: "Mehedi Hasan",
          rating: 4,
          text: "বরিশালের সবচেয়ে প্রাণবন্ত জায়গাগুলোর একটি, চা-ও বেশ ভালো।",
          relative_time: "1 month ago",
        },
      ],
    },
  },
];

export const GOOGLE_MAPS_STALL_MAP = new Map<string, CuratedGoogleMapsStall>(
  GOOGLE_MAPS_STALLS.map((s) => [s.id, s])
);

export function toHydratedGoogleMapsStall(
  item: CuratedGoogleMapsStall,
  distanceMeters?: number
): TeaStall {
  const now = "2026-01-01T00:00:00.000Z";
  return {
    id: item.id,
    name: item.name,
    description: item.description,
    district: item.district,
    upazila: item.upazila,
    address: item.address,
    latitude: item.latitude,
    longitude: item.longitude,
    tea_price: item.tea_price,
    tea_types: item.tea_types,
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
    distance_meters: distanceMeters,
    source: "google_maps",
    google_maps: item.google_maps,
  };
}
