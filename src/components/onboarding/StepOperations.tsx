"use client";

import React from "react";
import {
  Printer,
  Percent,
  UtensilsCrossed,
  Sparkles,
  Receipt,
  Landmark,
  ArrowLeft,
  ChevronRight,
  PackagePlus,
  FolderKanban,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IndustryPack } from "@/types";
import { INDUSTRY_METADATA } from "@/data/subscriptionPlans";
import { INDUSTRY_ONBOARDING_PRESETS } from "@/data/onboardingPresets";

interface StepOperationsProps {
  industry: IndustryPack;
  paperSize: "58mm" | "80mm";
  setPaperSize: (v: "58mm" | "80mm") => void;
  taxPercentage: number;
  setTaxPercentage: (v: number) => void;
  receiptFooter: string;
  setReceiptFooter: (v: string) => void;
  tableCount: number;
  setTableCount: (v: number) => void;
  includeIndustryCategories: boolean;
  setIncludeIndustryCategories: (v: boolean) => void;
  includeSampleProducts: boolean;
  setIncludeSampleProducts: (v: boolean) => void;
  bankName: string;
  setBankName: (v: string) => void;
  bankAccountNumber: string;
  setBankAccountNumber: (v: string) => void;
  bankAccountName: string;
  setBankAccountName: (v: string) => void;
  isSubmitting: boolean;
  isAuthenticated: boolean;
  onBack: () => void;
  onConfirm: () => void;
}

const TAX_PRESETS = [
  { value: 0, label: "0%", sub: "Tanpa Pajak" },
  { value: 10, label: "10%", sub: "PB1 / Resto" },
  { value: 11, label: "11%", sub: "PPN Standar" },
];

const TABLE_PRESETS = [0, 5, 8, 12, 20];

export function StepOperations({
  industry,
  paperSize,
  setPaperSize,
  taxPercentage,
  setTaxPercentage,
  receiptFooter,
  setReceiptFooter,
  tableCount,
  setTableCount,
  includeIndustryCategories,
  setIncludeIndustryCategories,
  includeSampleProducts,
  setIncludeSampleProducts,
  bankName,
  setBankName,
  bankAccountNumber,
  setBankAccountNumber,
  bankAccountName,
  setBankAccountName,
  isSubmitting,
  isAuthenticated,
  onBack,
  onConfirm,
}: StepOperationsProps) {
  const meta = INDUSTRY_METADATA[industry] || INDUSTRY_METADATA.universal;
  const preset = INDUSTRY_ONBOARDING_PRESETS[industry] || INDUSTRY_ONBOARDING_PRESETS.universal;

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-7 shadow-sm border border-slate-200/80 space-y-5 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
        <div className="h-9 w-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
          <Printer className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
            Pengaturan Struk, Pajak & Data Awal
          </h2>
          <p className="text-[11px] text-slate-500">
            Sesuaikan operasional awal agar mesin kasir langsung siap dipakai untuk modul{" "}
            <strong className="text-slate-700">{meta.shortName}</strong>.
          </p>
        </div>
      </div>

      {/* 1. Ukuran Kertas Struk & Pajak */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Kertas Thermal */}
        <div className="rounded-2xl border border-slate-200/90 p-4 space-y-2.5 bg-slate-50/40">
          <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
            <Printer className="h-4 w-4 text-emerald-600" />
            <span>Ukuran Kertas Printer Thermal</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: "58mm", title: "58 mm", desc: "Bluetooth Mini (Populer)" },
                { id: "80mm", title: "80 mm", desc: "Lebar / Meja Kasir" },
              ] as const
            ).map((opt) => {
              const active = paperSize === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPaperSize(opt.id)}
                  className={`touch-press rounded-xl border p-3 text-left transition-all cursor-pointer ${
                    active
                      ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/20"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <span
                    className={`text-sm font-black block ${
                      active ? "text-emerald-800" : "text-slate-900"
                    }`}
                  >
                    {opt.title}
                  </span>
                  <span className="text-[10.5px] text-slate-500">{opt.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Pajak Default */}
        <div className="rounded-2xl border border-slate-200/90 p-4 space-y-2.5 bg-slate-50/40">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
              <Percent className="h-4 w-4 text-emerald-600" />
              <span>Pajak / PPN Default</span>
            </div>
            <div className="flex items-center gap-1">
              <Input
                type="number"
                min={0}
                max={30}
                step={0.5}
                value={taxPercentage}
                onChange={(e) => setTaxPercentage(Math.max(0, Math.min(30, Number(e.target.value) || 0)))}
                className="w-16 h-7 text-xs text-center font-bold bg-white px-1.5"
              />
              <span className="text-xs font-bold text-slate-500">%</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {TAX_PRESETS.map((tp) => {
              const active = taxPercentage === tp.value;
              return (
                <button
                  key={tp.value}
                  type="button"
                  onClick={() => setTaxPercentage(tp.value)}
                  className={`touch-press rounded-xl border p-2.5 text-center transition-all cursor-pointer ${
                    active
                      ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/20"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <span
                    className={`text-xs font-black block ${
                      active ? "text-emerald-800" : "text-slate-900"
                    }`}
                  >
                    {tp.label}
                  </span>
                  <span className="text-[10px] text-slate-500">{tp.sub}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. Khusus FnB / Coffee Shop: Jumlah Meja */}
      {preset.supportsTables && (
        <div className="rounded-2xl border border-amber-200/90 bg-amber-50/40 p-4 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UtensilsCrossed className="h-4 w-4 text-amber-600" />
              <div>
                <h3 className="text-xs font-extrabold text-slate-900">
                  Jumlah Meja Dine-In (Otomatis Dibuatkan Denah Meja)
                </h3>
                <p className="text-[11px] text-slate-600">
                  Pilih 0 jika usaha Anda khusus Takeaway / Ghost Kitchen.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Input
                type="number"
                min={0}
                max={50}
                value={tableCount}
                onChange={(e) => setTableCount(Math.max(0, Math.min(50, Number(e.target.value) || 0)))}
                className="w-20 h-8 text-xs font-bold text-center bg-white"
              />
              <span className="text-xs font-semibold text-slate-600">Meja</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {TABLE_PRESETS.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setTableCount(num)}
                className={`touch-press px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  tableCount === num
                    ? "bg-amber-600 text-white border-amber-700 shadow-xs"
                    : "bg-white text-slate-700 border-amber-200 hover:bg-amber-50"
                }`}
              >
                {num === 0 ? "Tanpa Meja (Takeaway)" : `${num} Meja`}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 3. Data Awal Cerdas (Kategori & Produk Starter) */}
      <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-950">
          <Sparkles className="h-4 w-4 text-emerald-600" />
          <span>Siapkan Ruang Kerja Otomatis (Siap Tes Kasir dalam 10 Detik)</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex items-start gap-3 p-3 rounded-xl bg-white border border-emerald-200/70 cursor-pointer hover:border-emerald-400 transition-colors">
            <input
              type="checkbox"
              checked={includeIndustryCategories}
              onChange={(e) => setIncludeIndustryCategories(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded text-emerald-600 border-slate-300 focus:ring-emerald-500 cursor-pointer"
            />
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <FolderKanban className="h-3.5 w-3.5 text-emerald-600" />
                <span>Kategori Khusus {meta.shortName}</span>
              </div>
              <p className="text-[10.5px] text-slate-500 leading-snug">
                Otomatis buat: {preset.categories.map((c) => c.name).join(", ")}.
              </p>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3 rounded-xl bg-white border border-emerald-200/70 cursor-pointer hover:border-emerald-400 transition-colors">
            <input
              type="checkbox"
              checked={includeSampleProducts}
              onChange={(e) => setIncludeSampleProducts(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded text-emerald-600 border-slate-300 focus:ring-emerald-500 cursor-pointer"
            />
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <PackagePlus className="h-3.5 w-3.5 text-emerald-600" />
                <span>{preset.sampleProducts.length} Contoh Produk Starter</span>
              </div>
              <p className="text-[10.5px] text-slate-500 leading-snug">
                Isi contoh produk agar langsung bisa tes transaksi POS (bisa edit/hapus kapan saja).
              </p>
            </div>
          </label>
        </div>
      </div>

      {/* 4. Ucapan Footer Struk & Rekening Transfer (Opsional) */}
      <div className="space-y-3">
        <div className="space-y-1">
          <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Receipt className="h-3.5 w-3.5 text-slate-500" />
            <span>Catatan / Ucapan Bawah Struk</span>
          </label>
          <Input
            value={receiptFooter}
            onChange={(e) => setReceiptFooter(e.target.value)}
            placeholder={preset.defaultReceiptFooter}
            className="h-10 text-xs"
          />
        </div>

        <details className="rounded-2xl border border-slate-200/80 bg-slate-50/40 px-4 py-3 group">
          <summary className="text-xs font-bold text-slate-700 cursor-pointer flex items-center justify-between list-none">
            <span className="flex items-center gap-2">
              <Landmark className="h-3.5 w-3.5 text-slate-500" />
              <span>Info Rekening Transfer Toko (Opsional — bisa diisi nanti di Pengaturan)</span>
            </span>
            <span className="text-[10.5px] text-emerald-700 font-semibold group-open:hidden">
              + Isi Sekarang
            </span>
          </summary>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 mt-3 border-t border-slate-200/60">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600">Nama Bank</label>
              <Input
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="BCA / Mandiri / BRI"
                className="h-9 text-xs bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600">Nomor Rekening</label>
              <Input
                value={bankAccountNumber}
                onChange={(e) => setBankAccountNumber(e.target.value)}
                placeholder="1234567890"
                className="h-9 text-xs bg-white font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600">Atas Nama</label>
              <Input
                value={bankAccountName}
                onChange={(e) => setBankAccountName(e.target.value)}
                placeholder="Nama Pemilik Rekening"
                className="h-9 text-xs bg-white"
              />
            </div>
          </div>
        </details>
      </div>

      {/* Navigation Footer */}
      <div className="pt-4 flex flex-col-reverse sm:flex-row items-center justify-between gap-3 border-t border-slate-100">
        <Button
          type="button"
          variant="ghost"
          className="text-slate-500 w-full sm:w-auto"
          onClick={onBack}
          disabled={isSubmitting}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Kembali ke Pengaturan Kasir
        </Button>

        <Button
          type="button"
          size="lg"
          onClick={onConfirm}
          disabled={isSubmitting}
          className="w-full sm:w-auto min-w-[230px] h-11 px-6 font-black bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-lg shadow-emerald-600/25"
          data-testid="onboarding-open-confirm"
        >
          <span>
            {isAuthenticated
              ? "Tinjau & Simpan Pengaturan"
              : "Tinjau & Aktifkan Trial 30 Hari"}
          </span>
          <ChevronRight className="h-4 w-4 ml-1.5" />
        </Button>
      </div>
    </div>
  );
}
