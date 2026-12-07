"use client";

import React from "react";
import Link from "next/link";
import { Clock, AlertTriangle, Crown, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface TrialCountdownBannerProps {
  daysLeft: number;
  isExpired?: boolean;
  industryName?: string;
}

/**
 * TrialCountdownBanner — 3 State Visual sesuai kebijakan Trial 30 Hari:
 * - daysLeft > 7: Info (biru)
 * - daysLeft 1–7: Warning (amber)
 * - daysLeft === 0 / isExpired: Danger (merah) + CTA Upgrade
 */
export function TrialCountdownBanner({
  daysLeft,
  isExpired = false,
  industryName = "POS UMKM",
}: TrialCountdownBannerProps) {
  const expired = isExpired || daysLeft <= 0;
  const isWarning = !expired && daysLeft <= 7;

  const containerClass = expired
    ? "border-rose-300/90 bg-gradient-to-br from-rose-50 to-orange-50/70"
    : isWarning
    ? "border-amber-300/90 bg-gradient-to-br from-amber-50 to-orange-50/70"
    : "border-blue-200/90 bg-gradient-to-br from-blue-50 to-indigo-50/60";

  const titleClass = expired
    ? "text-rose-950"
    : isWarning
    ? "text-amber-950"
    : "text-blue-950";

  const iconClass = expired
    ? "text-rose-600"
    : isWarning
    ? "text-amber-600"
    : "text-blue-600";

  const btnClass = expired
    ? "bg-rose-600 hover:bg-rose-700 text-white"
    : isWarning
    ? "bg-amber-600 hover:bg-amber-700 text-white"
    : "bg-blue-600 hover:bg-blue-700 text-white";

  const upgradeHref = expired
    ? "/upgrade?reason=trial_expired"
    : "/upgrade";

  return (
    <div
      data-testid="trial-countdown-banner"
      className={`rounded-2xl border p-3.5 text-xs space-y-2 ${containerClass}`}
    >
      <div className={`flex items-center gap-1.5 font-black text-[11px] ${titleClass}`}>
        {expired ? (
          <AlertTriangle className={`h-3.5 w-3.5 shrink-0 ${iconClass}`} />
        ) : (
          <Clock className={`h-3.5 w-3.5 shrink-0 ${iconClass}`} />
        )}
        <span>
          {expired
            ? "Masa Trial 30 Hari Berakhir"
            : `Trial PRO: ${daysLeft} Hari Tersisa`}
        </span>
      </div>

      <p className="text-[10.5px] text-slate-600 leading-tight">
        {expired
          ? `Akses kembali ke paket ${industryName} Basic. Upgrade untuk buka laporan, kasbon & HPP.`
          : isWarning
          ? `Segera amankan akses penuh ${industryName} PRO sebelum masa trial habis.`
          : `Nikmati seluruh fitur ${industryName} PRO gratis selama masa uji coba.`}
      </p>

      <Link href={upgradeHref} className="block">
        <Button
          size="sm"
          className={`w-full h-7 text-[10.5px] font-black shadow-xs gap-1 ${btnClass}`}
        >
          <Crown className="h-3 w-3" />
          <span>{expired ? "Aktifkan PRO Sekarang →" : "Pilih Paket PRO →"}</span>
        </Button>
      </Link>

      {!expired && (
        <Link
          href="/onboarding?edit=true"
          className="flex items-center justify-center gap-1 text-[10.5px] font-bold text-slate-600 hover:text-emerald-700 pt-0.5 transition-colors"
        >
          <SlidersHorizontal className="h-3 w-3" />
          <span>Setup Awal Usaha & Kasir</span>
        </Link>
      )}
    </div>
  );
}
