"use client";

import React from "react";
import Link from "next/link";
import { ResolvedBrandConfig } from "@/types";
import {
  Store,
  Sparkles,
  ShieldCheck,
  Zap,
  Receipt,
  ArrowLeft,
  ChevronRight,
  Calculator,
} from "lucide-react";

interface LoginShowcasePanelProps {
  brand: ResolvedBrandConfig;
  isWhiteLabelPortal: boolean;
}

const INDUSTRY_BADGES = [
  { name: "🍽️ F&B", color: "text-amber-300 bg-amber-500/10 border-amber-500/20" },
  { name: "☕ Coffee Shop", color: "text-yellow-300 bg-yellow-500/10 border-yellow-500/20" },
  { name: "Retail", color: "text-emerald-300 bg-emerald-500/10 border-emerald-500/20" },
  { name: "✂️ Salon", color: "text-rose-300 bg-rose-500/10 border-rose-500/20" },
  { name: "🧺 Laundry", color: "text-blue-300 bg-blue-500/10 border-blue-500/20" },
  { name: "🏢 Universal", color: "text-emerald-300 bg-emerald-500/10 border-emerald-500/20" },
];

export function LoginShowcasePanel({
  brand,
  isWhiteLabelPortal,
}: LoginShowcasePanelProps) {
  return (
    <div className="relative flex-1 flex flex-col justify-between p-6 sm:p-8 lg:p-10 xl:p-12 overflow-hidden bg-slate-900 border-b lg:border-b-0 lg:border-r border-slate-800/80">
      <div className="absolute -top-24 -left-24 h-80 w-80 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-teal-500/15 blur-3xl pointer-events-none" />

      {/* Top Branding & Home Link */}
      <div className="relative z-10 flex items-center justify-between">
        <Link href={isWhiteLabelPortal ? "/login" : "/"} className="flex items-center gap-3 group">
          {brand.logoUrl ? (
            <img
              src={brand.logoUrl}
              alt={brand.appName}
              className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl object-contain bg-white p-1 shadow-lg"
            />
          ) : (
            <div
              className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl text-white shadow-lg group-hover:scale-105 transition-transform"
              style={{
                background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.secondaryColor})`,
              }}
            >
              <Store className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
          )}
          <div>
            <span className="text-base sm:text-lg font-black tracking-tight text-white flex items-center gap-1">
              {isWhiteLabelPortal ? (
                brand.appName
              ) : (
                <>
                  POS UMKM <span className="text-emerald-400">Pro</span>
                </>
              )}
            </span>
            <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">
              {isWhiteLabelPortal ? brand.tagline : `by ${brand.companyName}`}
            </p>
          </div>
        </Link>

        {!isWhiteLabelPortal ? (
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-emerald-400 transition-colors bg-slate-900/80 hover:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Beranda</span>
          </Link>
        ) : brand.storeCode ? (
          <Link
            href={`/menu/${encodeURIComponent(brand.storeCode)}`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 hover:text-white transition-colors bg-slate-900/80 hover:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-800"
          >
            <span>Menu Digital</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        ) : null}
      </div>

      {/* Center Pitch & Industry Badges */}
      <div className="relative z-10 my-auto py-6 sm:py-8 space-y-4 max-w-xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-400 backdrop-blur-sm">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Sistem Kasir Cloud Multi-Industri</span>
        </div>

        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-white leading-tight">
          Kelola Transaksi, Stok &amp; HPP Usaha dalam Satu Tempat.
        </h2>

        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          Kasir staf dapat masuk instan memakai <strong>Kode Toko &amp; PIN</strong> tanpa perlu akun email pemilik.
        </p>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {INDUSTRY_BADGES.map((ind) => (
            <span
              key={ind.name}
              className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${ind.color}`}
            >
              {ind.name}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3">
          <div className="flex items-start gap-2.5 rounded-xl border border-slate-800/80 bg-slate-900/60 p-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <Zap className="h-4 w-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-200">Kasir Cepat &amp; Struk</h4>
              <p className="text-[11px] text-slate-400">Printer Bluetooth 58/80mm &amp; QRIS dinamis.</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-slate-800/80 bg-slate-900/60 p-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/15 text-teal-400">
              <Calculator className="h-4 w-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-200">Kalkulator HPP</h4>
              <p className="text-[11px] text-slate-400">Hitung modal porsi &amp; laba bersih harian.</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-slate-800/80 bg-slate-900/60 p-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
              <Receipt className="h-4 w-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-200">Buku Kasbon</h4>
              <p className="text-[11px] text-slate-400">Catat piutang pelanggan &amp; cicilan.</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-slate-800/80 bg-slate-900/60 p-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-200">Trial 30 Hari &amp; Aman</h4>
              <p className="text-[11px] text-slate-400">Akses penuh PRO &amp; isolasi data tenant.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom copyright */}
      <div className="relative z-10 pt-4 border-t border-slate-850 flex items-center justify-between text-[11px] text-slate-500">
        <span>
          © 2026 {isWhiteLabelPortal ? brand.companyName : "POS UMKM Pro • Omnifit Cloud"}
        </span>
        <span className="text-emerald-500/80 font-mono">
          {isWhiteLabelPortal ? brand.hostname || "Portal Resmi" : "v2.1 Asia-Southeast1"}
        </span>
      </div>
    </div>
  );
}
