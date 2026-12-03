"use client";

import React, { useState } from "react";
import { CheckCircle2, Flag, Lock, MapPin, ShieldCheck, XCircle } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { useLanguage } from "@/context/LanguageContext";

interface PendingStallItem {
  id: string;
  name: string;
  district: string;
  upazila: string;
  address: string;
  latitude: number;
  longitude: number;
  created_at: string;
}

interface OpenReportItem {
  id: string;
  tea_stall_id: string;
  report_reason: string;
  description: string | null;
  created_at: string;
}

export default function ModerationPage() {
  const { lang } = useLanguage();
  const { showToast } = useToast();

  const [token, setToken] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pendingStalls, setPendingStalls] = useState<PendingStallItem[]>([]);
  const [openReports, setOpenReports] = useState<OpenReportItem[]>([]);

  const loadQueue = async (adminToken: string) => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/moderation", {
        headers: { "x-admin-token": adminToken },
      });
      if (!res.ok) {
        setUnlocked(false);
        showToast(
          lang === "bn" ? "অবৈধ অ্যাডমিন টোকেন।" : "Invalid moderation token.",
          "error"
        );
        return;
      }
      const data = (await res.json()) as {
        pending_stalls: PendingStallItem[];
        open_reports: OpenReportItem[];
      };
      setPendingStalls(data.pending_stalls ?? []);
      setOpenReports(data.open_reports ?? []);
      setUnlocked(true);
    } catch {
      showToast("Failed to load moderation queue.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleStallAction = async (
    stallId: string,
    status: "approved" | "rejected"
  ) => {
    const res = await fetch("/api/admin/moderation", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-admin-token": token,
      },
      body: JSON.stringify({ stallId, status }),
    });
    if (res.ok) {
      setPendingStalls((prev) => prev.filter((s) => s.id !== stallId));
      showToast(
        status === "approved"
          ? lang === "bn"
            ? "দোকানটি অনুমোদিত হয়েছে।"
            : "Stall approved."
          : lang === "bn"
            ? "দোকানটি বাতিল করা হয়েছে।"
            : "Stall rejected.",
        "success"
      );
    }
  };

  const handleReportAction = async (
    reportId: string,
    reportStatus: "resolved" | "dismissed"
  ) => {
    const res = await fetch("/api/admin/moderation", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-admin-token": token,
      },
      body: JSON.stringify({ reportId, reportStatus }),
    });
    if (res.ok) {
      setOpenReports((prev) => prev.filter((r) => r.id !== reportId));
      showToast("Report updated.", "success");
    }
  };

  return (
    <div className="bg-tea-paper py-10">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <div className="rounded-3xl border border-[#e2dac9] bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1a3a2a]">
            <ShieldCheck className="h-4 w-4 text-[#2f6347]" />
            <span>
              {lang === "bn" ? "মডারেশন কিউ (অ্যাডমিন)" : "Community Moderation Queue"}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-bold text-[#142a1e]">
            {lang === "bn"
              ? "নতুন চায়ের দোকান ও রিপোর্ট যাচাই"
              : "Review Pending Stalls & Reports"}
          </h1>

          {!unlocked ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadQueue(token);
              }}
              className="mt-6 flex flex-col gap-3 sm:flex-row"
            >
              <div className="relative flex-1">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6d8575]" />
                <input
                  type="password"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="ADMIN_MODERATION_TOKEN"
                  className="w-full rounded-xl border border-[#e2dac9] bg-[#faf7f0] py-2.5 pl-9 pr-3 text-sm text-[#1b241e]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="rounded-xl bg-[#1a3a2a] px-5 py-2.5 text-sm font-semibold text-[#faf7f0] hover:bg-[#12291e]"
              >
                {loading
                  ? "..."
                  : lang === "bn"
                    ? "কিউ খুলুন"
                    : "Unlock Queue"}
              </button>
            </form>
          ) : (
            <div className="mt-6 space-y-8">
              <section>
                <h2 className="text-base font-bold text-[#1a3a2a]">
                  {lang === "bn"
                    ? `অপেক্ষমান দোকান (${pendingStalls.length})`
                    : `Pending Stalls (${pendingStalls.length})`}
                </h2>
                {pendingStalls.length === 0 ? (
                  <p className="mt-2 text-xs text-[#56645b]">
                    {lang === "bn"
                      ? "অপেক্ষমান কোনো দোকান নেই।"
                      : "No pending stalls right now."}
                  </p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {pendingStalls.map((stall) => (
                      <div
                        key={stall.id}
                        className="flex flex-col justify-between gap-3 rounded-2xl border border-[#e2dac9] bg-[#faf7f0] p-4 sm:flex-row sm:items-center"
                      >
                        <div>
                          <h3 className="font-bold text-[#1b241e]">{stall.name}</h3>
                          <p className="mt-0.5 flex items-center gap-1 text-xs text-[#56645b]">
                            <MapPin className="h-3.5 w-3.5" />
                            {stall.upazila}, {stall.district} — {stall.address}
                          </p>
                          <p className="mt-1 font-mono text-[11px] text-[#6d8575]">
                            {stall.latitude.toFixed(6)}, {stall.longitude.toFixed(6)}
                          </p>
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleStallAction(stall.id, "approved")}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{lang === "bn" ? "অনুমোদন" : "Approve"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStallAction(stall.id, "rejected")}
                            className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>{lang === "bn" ? "বাতিল" : "Reject"}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section>
                <h2 className="text-base font-bold text-[#1a3a2a]">
                  {lang === "bn"
                    ? `রিপোর্ট (${openReports.length})`
                    : `Open Reports (${openReports.length})`}
                </h2>
                {openReports.length === 0 ? (
                  <p className="mt-2 text-xs text-[#56645b]">
                    {lang === "bn" ? "কোনো খোলা রিপোর্ট নেই।" : "No open reports."}
                  </p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {openReports.map((rep) => (
                      <div
                        key={rep.id}
                        className="flex flex-col justify-between gap-3 rounded-2xl border border-[#e2dac9] bg-[#faf7f0] p-4 sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="inline-flex items-center gap-1 text-xs font-bold text-[#b8543b]">
                            <Flag className="h-3.5 w-3.5" />
                            {rep.report_reason}
                          </p>
                          {rep.description && (
                            <p className="mt-1 text-xs text-[#1b241e]">{rep.description}</p>
                          )}
                          <p className="mt-1 font-mono text-[11px] text-[#6d8575]">
                            Stall ID: {rep.tea_stall_id}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleReportAction(rep.id, "resolved")}
                            className="rounded-xl bg-[#1a3a2a] px-3 py-2 text-xs font-semibold text-white"
                          >
                            Resolve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReportAction(rep.id, "dismissed")}
                            className="rounded-xl border border-[#e2dac9] bg-white px-3 py-2 text-xs font-semibold text-[#56645b]"
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
