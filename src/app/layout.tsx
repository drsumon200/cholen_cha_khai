import type { Metadata } from "next";
import { Hind_Siliguri, Noto_Sans_Bengali, Plus_Jakarta_Sans } from "next/font/google";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { ToastProvider } from "@/components/ToastProvider";
import { LanguageProvider } from "@/context/LanguageContext";
import "./globals.css";

const notoBengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-bengali",
  display: "swap",
});

const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali"],
  weight: ["500", "600", "700"],
  variable: "--font-hind-siliguri",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "চলেন চা খাই (Cholen Cha Khai) — বাংলাদেশের চায়ের মানচিত্র",
  description:
    "আপনার আশেপাশে কোথায় ভালো চা পাওয়া যায়? বাংলাদেশের কমিউনিটি-চালিত চায়ের দোকান খোঁজা, রেটিং ও নেভিগেশন প্ল্যাটফর্ম।",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="bn"
      className={`${notoBengali.variable} ${hindSiliguri.variable} ${plusJakarta.variable}`}
    >
      <body className="min-h-screen flex flex-col bg-[#faf7f0] text-[#1b241e] antialiased">
        <LanguageProvider>
          <ToastProvider>
            <Navbar />
            <main className="flex-1">{children}</main>
            <Footer />
          </ToastProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
