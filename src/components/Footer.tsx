"use client";

import React from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { useLanguage } from "@/context/LanguageContext";

export function Footer() {
  const { lang } = useLanguage();

  return (
    <footer className="border-t border-[#e2dac9] bg-[#142a1f] text-[#dce5df]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <BrandLogo light />
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#b9c8be]">
              {lang === "bn"
                ? "বাংলাদেশের প্রতিটি অলিগলি, বিশ্ববিদ্যালয় ক্যাম্পাস, স্টেশন ও গ্রামের মোড়ের সেরা চায়ের দোকানগুলোর একটি উন্মুক্ত, কমিউনিটি-চালিত মানচিত্র।"
                : "An open, community-built living map of local tea stalls across every neighbourhood, campus, station, and village road in Bangladesh."}
            </p>
            <p className="mt-3 text-xs text-[#8fa798]">
              {lang === "bn"
                ? "কোনো অ্যাকাউন্ট বা ব্যক্তিগত তথ্য ছাড়াই বেনামে অংশগ্রহণ করুন।"
                : "100% anonymous community participation — no sign-up or personal data required."}
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#e0a255]">
              {lang === "bn" ? "অন্বেষণ করুন" : "Explore"}
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/explore" className="hover:text-white transition-colors">
                  {lang === "bn" ? "আশেপাশের চায়ের দোকান" : "Nearby Tea Stalls"}
                </Link>
              </li>
              <li>
                <Link href="/search" className="hover:text-white transition-colors">
                  {lang === "bn" ? "খুঁজুন ও ফিল্টার" : "Search & Filter"}
                </Link>
              </li>
              <li>
                <Link href="/add" className="hover:text-white transition-colors">
                  {lang === "bn" ? "নতুন দোকান যোগ করুন" : "Add a Tea Stall"}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#e0a255]">
              {lang === "bn" ? "প্ল্যাটফর্ম" : "Platform"}
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/about" className="hover:text-white transition-colors">
                  {lang === "bn" ? "আমাদের গল্প ও নীতিমালা" : "About & Privacy"}
                </Link>
              </li>
              <li>
                <a
                  href="https://github.com/drsumon200/cholen_cha_khai"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white transition-colors"
                >
                  GitHub Repository
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs text-[#8fa798] sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {lang === "bn" ? "চলেন চা খাই" : "Cholen Cha Khai"} —{" "}
            {lang === "bn" ? "চায়ের খোঁজে, পথে পথে।" : "In search of tea, along every road."}
          </p>
          <p>
            {lang === "bn"
              ? "সকল রেটিং কমিউনিটির প্রকৃত অভিজ্ঞতা থেকে Bayesian গড়ে হিসাবকৃত।"
              : "All rankings use Bayesian-weighted real community ratings."}
          </p>
        </div>
      </div>
    </footer>
  );
}
