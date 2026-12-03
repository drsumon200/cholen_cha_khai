"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Globe, Info, MapPinPlus, Menu, Search, X } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useLanguage } from "@/context/LanguageContext";

export function Navbar() {
  const pathname = usePathname();
  const { lang, toggleLang, t } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: "/", label: t.nav.home, icon: null },
    { href: "/explore", label: t.nav.explore, icon: Compass },
    { href: "/search", label: t.nav.search, icon: Search },
    { href: "/about", label: t.nav.about, icon: Info },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#e2dac9] bg-[#faf7f0]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1a3a2a] rounded-lg">
          <BrandLogo />
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary Navigation">
          {navLinks.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#e6ede8] text-[#1a3a2a]"
                    : "text-[#56645b] hover:bg-[#f2ece0] hover:text-[#1b241e]"
                }`}
              >
                {Icon && <Icon className="h-4 w-4" />}
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2dac9] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1b241e] transition-colors hover:border-[#1a3a2a]/30 hover:bg-[#f2ece0]"
            aria-label={lang === "bn" ? "Switch language to English" : "বাংলা ভাষায় পরিবর্তন করুন"}
          >
            <Globe className="h-3.5 w-3.5 text-[#2f6347]" />
            <span>{lang === "bn" ? "EN" : "বাংলা"}</span>
          </button>

          <Link
            href="/add"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#1a3a2a] px-3.5 py-2 text-sm font-semibold text-[#faf7f0] shadow-sm transition-colors hover:bg-[#12291e]"
          >
            <MapPinPlus className="h-4 w-4 text-[#e0a255]" />
            {t.nav.add}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#e2dac9] bg-white text-[#1b241e] md:hidden"
            aria-label="Toggle Menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#e2dac9] bg-[#faf7f0] px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile Navigation">
            {navLinks.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium ${
                    active
                      ? "bg-[#e6ede8] text-[#1a3a2a]"
                      : "text-[#1b241e] hover:bg-[#f2ece0]"
                  }`}
                >
                  {Icon && <Icon className="h-4 w-4 text-[#2f6347]" />}
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/add"
              onClick={() => setMobileOpen(false)}
              className="mt-2 flex items-center justify-center gap-2 rounded-lg bg-[#1a3a2a] px-4 py-2.5 text-sm font-semibold text-[#faf7f0]"
            >
              <MapPinPlus className="h-4 w-4 text-[#e0a255]" />
              {t.nav.add}
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
