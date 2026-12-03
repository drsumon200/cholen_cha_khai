"use client";

import React from "react";
import Link from "next/link";
import { Award, Compass, MapPinPlus, ShieldCheck, Users } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

export default function AboutPage() {
  const { lang } = useLanguage();

  const pillars = [
    {
      icon: <Users className="h-5 w-5 text-[#1a3a2a]" />,
      titleBn: "সম্পূর্ণ বেনামে কমিউনিটি অবদান",
      titleEn: "Anonymous Community Contributions",
      bodyBn:
        "ভালো চায়ের দোকানের ঠিকানা শেয়ার করতে কোনো অ্যাকাউন্ট, ফোন নম্বর বা ইমেইলের প্রয়োজন নেই। আপনি দেশের যেকোনো প্রান্ত থেকে নতুন দোকান যোগ করতে ও রেটিং দিতে পারবেন।",
      bodyEn:
        "No sign-up, phone number, or email is needed to share a tea stall or leave an honest rating. Anyone across Bangladesh can contribute.",
    },
    {
      icon: <Award className="h-5 w-5 text-[#c47b2b]" />,
      titleBn: "বিশ্বাসযোগ্য Bayesian রেটিং",
      titleEn: "Trustworthy Bayesian Rating",
      bodyBn:
        "একজনের দেওয়া ৫ স্টার যেন শতাধিক মানুষের দেওয়া ৪.৭ স্টারকে ছাড়িয়ে না যায়, সেজন্য প্রতিটি দোকানের র‍্যাংকিংয়ে Bayesian weighted rating ব্যবহৃত হয়।",
      bodyEn:
        "We apply Bayesian weighted scoring so a stall with one 5-star rating does not unfairly outrank an established favourite with dozens of reviews.",
    },
    {
      icon: <ShieldCheck className="h-5 w-5 text-[#2f6347]" />,
      titleBn: "গোপনীয়তা ও স্প্যাম সুরক্ষা",
      titleEn: "Privacy & Anti-Spam Safeguards",
      bodyBn:
        "আমরা কখনোই ব্যবহারকারীর IP বা অবস্থান ডাটাবেসে সংরক্ষণ করি না। পাশাপাশি ডুপ্লিকেট শনাক্তকরণ, কো-অর্ডিনেট যাচাই ও মডারেশন কিউয়ের মাধ্যমে মানচিত্র পরিচ্ছন্ন রাখা হয়।",
      bodyEn:
        "We never publicly expose user IPs or store personal location trails. Duplicate detection, Bangladesh coordinate validation, and moderation keep data clean.",
    },
  ];

  return (
    <div className="bg-tea-paper py-12 sm:py-16">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#e2dac9] bg-white p-8 shadow-xs sm:p-10">
          <span className="inline-block rounded-full bg-[#e6ede8] px-3.5 py-1 text-xs font-semibold text-[#1a3a2a]">
            {lang === "bn" ? "চলেন চা খাই সম্পর্কে" : "About Cholen Cha Khai"}
          </span>

          <h1 className="mt-4 text-3xl font-bold text-[#142a1e] sm:text-4xl">
            {lang === "bn"
              ? "বাংলাদেশের চায়ের সংস্কৃতির একটি জীবন্ত মানচিত্র"
              : "A Living Community Map of Bangladesh's Tea Culture"}
          </h1>

          <p className="mt-4 text-base leading-relaxed text-[#4f5d54]">
            {lang === "bn"
              ? "নতুন কোনো শহরে, বিশ্ববিদ্যালয় ক্যাম্পাসে কিংবা গ্রামের পথে এক কাপ ভালো চা খুঁজে পাওয়া যেন সহজ হয় — সেই ভাবনা থেকেই 'চলেন চা খাই'-এর জন্ম। বড় রেস্তোরাঁ ডিরেক্টরিতে যে ছোট্ট টং, আদা-লেবু চায়ের দোকান বা মাটির ভাঁড়ের মালাই চায়ের ঠিকানা পাওয়া যায় না, সেগুলোই এখানে জায়গা পায়।"
              : "Cholen Cha Khai was built to make discovering an authentic local cup of tea effortless — whether you are in Dhaka, Sylhet, Chattogram, Rajshahi, Khulna, Rangpur, Barishal, Mymensingh, or a quiet village crossing."}
          </p>

          <div className="mt-8 grid gap-5 sm:grid-cols-3">
            {pillars.map((item) => (
              <div
                key={item.titleEn}
                className="rounded-2xl border border-[#e2dac9] bg-[#faf7f0] p-5"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-[#e2dac9]">
                  {item.icon}
                </div>
                <h2 className="mt-4 text-base font-bold text-[#142a1e]">
                  {lang === "bn" ? item.titleBn : item.titleEn}
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-[#56645b]">
                  {lang === "bn" ? item.bodyBn : item.bodyEn}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-10 flex flex-wrap gap-3 border-t border-[#e2dac9] pt-6">
            <Link
              href="/explore?locate=1"
              className="inline-flex items-center gap-2 rounded-xl bg-[#1a3a2a] px-5 py-3 text-sm font-semibold text-[#faf7f0] hover:bg-[#12291e]"
            >
              <Compass className="h-4 w-4 text-[#e0a255]" />
              <span>
                {lang === "bn" ? "আশেপাশের দোকান খুঁজুন" : "Explore Nearby Stalls"}
              </span>
            </Link>
            <Link
              href="/add"
              className="inline-flex items-center gap-2 rounded-xl border border-[#e2dac9] bg-white px-5 py-3 text-sm font-semibold text-[#1a3a2a] hover:bg-[#e6ede8]"
            >
              <MapPinPlus className="h-4 w-4 text-[#b8543b]" />
              <span>
                {lang === "bn" ? "একটি দোকান যোগ করুন" : "Contribute a Tea Stall"}
              </span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
