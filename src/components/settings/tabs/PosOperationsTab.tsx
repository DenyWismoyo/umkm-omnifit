"use client";

import React from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/shared/forms/CurrencyInput";
import { PaymentMethod, ShopPosConfig } from "@/types";
import {
  SlidersHorizontal,
  Banknote,
  QrCode,
  CreditCard,
  BookOpen,
  Percent,
  Volume2,
  PackageCheck,
  LayoutGrid,
  Hash,
  Wallet,
} from "lucide-react";

interface PosOperationsTabProps {
  formData: any;
  setFormData: React.Dispatch<React.SetStateAction<any>>;
}

const PAYMENT_OPTIONS: Array<{
  id: PaymentMethod;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "cash", label: "Tunai (Cash)", desc: "Pembayaran uang tunai & hitung kembalian", icon: Banknote },
  { id: "qris", label: "QRIS", desc: "Scan barcode QRIS statis toko", icon: QrCode },
  { id: "transfer", label: "Transfer Bank", desc: "Transfer rekening bank / e-wallet toko", icon: CreditCard },
  { id: "debt", label: "Kasbon / Piutang", desc: "Catat utang pelanggan tetap", icon: BookOpen },
];

const ROUNDING_OPTIONS: Array<{ value: 0 | 100 | 500 | 1000; label: string; sub: string }> = [
  { value: 0, label: "Tanpa Bulat", sub: "Nominal persis" },
  { value: 100, label: "Rp 100", sub: "Bulatkan ratusan" },
  { value: 500, label: "Rp 500", sub: "Bulatkan lima ratusan" },
  { value: 1000, label: "Rp 1.000", sub: "Bulatkan ribuan" },
];

export function PosOperationsTab({ formData, setFormData }: PosOperationsTabProps) {
  const posConfig: Required<ShopPosConfig> = formData.posConfig;

  const updatePosConfig = (patch: Partial<ShopPosConfig>) => {
    setFormData((prev: any) => ({
      ...prev,
      posConfig: {
        ...prev.posConfig,
        ...patch,
      },
    }));
  };

  const togglePaymentMethod = (method: PaymentMethod) => {
    const current = posConfig.enabledPaymentMethods || ["cash", "qris", "transfer", "debt"];
    const exists = current.includes(method);
    if (exists && current.length <= 1) return; // Minimal 1 metode aktif
    const next = exists ? current.filter((m) => m !== method) : [...current, method];
    updatePosConfig({ enabledPaymentMethods: next });
  };

  const updateQuickCash = (index: number, value: number) => {
    const next = [...(posConfig.quickCashPresets || [10000, 20000, 50000, 100000])];
    next[index] = Math.max(1000, value || 1000);
    updatePosConfig({ quickCashPresets: next });
  };

  return (
    <div className="animate-in fade-in duration-200 space-y-5">
      {/* 1. Metode Pembayaran Aktif di Kasir */}
      <Card>
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="text-sm sm:text-base flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-emerald-600" />
            <span>Metode Pembayaran Aktif di Layar Kasir</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Sembunyikan metode pembayaran yang tidak dipakai toko agar kasir lebih cepat dan tidak salah pilih saat checkout.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {PAYMENT_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = posConfig.enabledPaymentMethods.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => togglePaymentMethod(opt.id)}
                  className={`touch-press flex items-center justify-between p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                    active
                      ? "border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500/20"
                      : "border-slate-200 bg-slate-50/50 opacity-70 hover:opacity-100"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${
                        active ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-500"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-extrabold text-slate-900 block">
                        {opt.label}
                      </span>
                      <span className="text-[10.5px] text-slate-500 block truncate">
                        {opt.desc}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                      active ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {active ? "Aktif" : "Nonaktif"}
                  </span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* 2. Pajak, Service Charge & Pembulatan Harga */}
      <Card>
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="text-sm sm:text-base flex items-center gap-2">
            <Percent className="h-4 w-4 text-amber-600" />
            <span>Pajak, Biaya Layanan (Service Charge) &amp; Pembulatan</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Sesuaikan perhitungan harga akhir agar cocok dengan kebijakan PPN/PB1, service resto, dan uang kembalian.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Tarif Pajak / PB1 (%)
              </label>
              <Input
                type="number"
                min={0}
                max={30}
                step={0.5}
                value={formData.taxPercentage}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    taxPercentage: Math.max(0, Math.min(30, Number(e.target.value) || 0)),
                  })
                }
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Mode Perhitungan Pajak
              </label>
              <select
                value={posConfig.taxMode}
                onChange={(e) =>
                  updatePosConfig({ taxMode: e.target.value as "exclusive" | "inclusive" })
                }
                className="w-full h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="exclusive">Eksklusif (Ditambahkan ke total)</option>
                <option value="inclusive">Inklusif (Sudah termasuk di harga)</option>
              </select>
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Service Charge (%)
              </label>
              <Input
                type="number"
                min={0}
                max={25}
                step={0.5}
                value={posConfig.serviceChargePercentage}
                onChange={(e) =>
                  updatePosConfig({
                    serviceChargePercentage: Math.max(0, Math.min(25, Number(e.target.value) || 0)),
                  })
                }
                placeholder="0"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-bold text-slate-700 block">
              Pembulatan Total Otomatis (Rounding)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {ROUNDING_OPTIONS.map((r) => {
                const active = posConfig.priceRounding === r.value;
                return (
                  <button
                    key={r.value}
                    type="button"
                    onClick={() => updatePosConfig({ priceRounding: r.value })}
                    className={`touch-press rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                      active
                        ? "border-emerald-500 bg-emerald-50 ring-1 ring-emerald-500/20"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <span className={`font-black block ${active ? "text-emerald-800" : "text-slate-900"}`}>
                      {r.label}
                    </span>
                    <span className="text-[10px] text-slate-500">{r.sub}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3. Nominal Uang Cepat & Awalan Faktur */}
      <Card>
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="text-sm sm:text-base flex items-center gap-2">
            <Banknote className="h-4 w-4 text-teal-600" />
            <span>Nominal Uang Cepat (Quick Cash) &amp; Nomor Faktur</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Ubah 4 tombol uang cepat di layar pembayaran tunai dan awalan nomor invoice sesuai brand toko Anda.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4 space-y-4 text-xs">
          <div className="space-y-1.5">
            <label className="font-bold text-slate-700 block">
              4 Tombol Nominal Cepat Tunai (Checkout)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="space-y-1">
                  <span className="text-[10px] font-semibold text-slate-400">
                    Tombol #{idx + 1}
                  </span>
                  <CurrencyInput
                    value={posConfig.quickCashPresets[idx] ?? [10000, 20000, 50000, 100000][idx]}
                    onChange={(val) => updateQuickCash(idx, val)}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="font-bold text-slate-700 flex items-center gap-1.5 mb-1">
                <Hash className="h-3.5 w-3.5 text-slate-400" />
                <span>Awalan Nomor Faktur (Invoice Prefix)</span>
              </label>
              <Input
                maxLength={10}
                value={posConfig.invoicePrefix}
                onChange={(e) =>
                  updatePosConfig({
                    invoicePrefix: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ""),
                  })
                }
                placeholder="INV"
                className="font-mono font-bold uppercase"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Contoh hasil: <strong className="font-mono text-slate-600">{posConfig.invoicePrefix || "INV"}-20261207-4821</strong>
              </span>
            </div>

            <div>
              <label className="font-bold text-slate-700 flex items-center gap-1.5 mb-1">
                <PackageCheck className="h-3.5 w-3.5 text-slate-400" />
                <span>Batas Peringatan Stok Menipis Default</span>
              </label>
              <Input
                type="number"
                min={0}
                max={1000}
                value={posConfig.defaultMinStockAlert}
                onChange={(e) =>
                  updatePosConfig({ defaultMinStockAlert: Math.max(0, Number(e.target.value) || 0) })
                }
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Nilai default batas peringatan stok saat menambah produk baru.
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 4. Perilaku Kasir, Stok & Kepadatan Grid POS */}
      <Card>
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="text-sm sm:text-base flex items-center gap-2">
            <LayoutGrid className="h-4 w-4 text-indigo-600" />
            <span>Perilaku Kasir, Kontrol Stok &amp; Tampilan Katalog POS</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4 space-y-3 text-xs">
          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-slate-200/80 bg-slate-50/50 cursor-pointer hover:bg-slate-50">
            <div className="space-y-0.5">
              <span className="font-bold text-slate-900 block">
                Izinkan Transaksi Saat Stok 0 (Allow Negative Stock)
              </span>
              <span className="text-[10.5px] text-slate-500 block">
                Cocok untuk Kuliner/Kafe/Jasa yang tidak menghitung stok fisik harian. Matikan untuk Minimarket/Retail ketat.
              </span>
            </div>
            <input
              type="checkbox"
              checked={posConfig.allowNegativeStock}
              onChange={(e) => updatePosConfig({ allowNegativeStock: e.target.checked })}
              className="h-4 w-4 rounded accent-emerald-600 cursor-pointer shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-slate-200/80 bg-slate-50/50 cursor-pointer hover:bg-slate-50">
            <div className="space-y-0.5">
              <span className="font-bold text-slate-900 flex items-center gap-1.5">
                <Wallet className="h-3.5 w-3.5 text-emerald-600" />
                <span>Wajib Buka Shift Laci Kasir Sebelum Transaksi</span>
              </span>
              <span className="text-[10.5px] text-slate-500 block">
                Jika aktif, kasir akan diingatkan mencatat modal awal laci terlebih dahulu sebelum dapat memproses pembayaran.
              </span>
            </div>
            <input
              type="checkbox"
              checked={posConfig.requireOpenShift}
              onChange={(e) => updatePosConfig({ requireOpenShift: e.target.checked })}
              className="h-4 w-4 rounded accent-emerald-600 cursor-pointer shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-slate-200/80 bg-slate-50/50 cursor-pointer hover:bg-slate-50">
            <div className="space-y-0.5">
              <span className="font-bold text-slate-900 flex items-center gap-1.5">
                <Volume2 className="h-3.5 w-3.5 text-blue-600" />
                <span>Suara Beep Saat Tambah Produk / Scan Barcode</span>
              </span>
              <span className="text-[10.5px] text-slate-500 block">
                Memberikan umpan balik audio singkat setiap kali item masuk keranjang atau pembayaran berhasil.
              </span>
            </div>
            <input
              type="checkbox"
              checked={posConfig.soundFeedbackEnabled}
              onChange={(e) => updatePosConfig({ soundFeedbackEnabled: e.target.checked })}
              className="h-4 w-4 rounded accent-emerald-600 cursor-pointer shrink-0"
            />
          </label>

          <div className="pt-2 space-y-1.5">
            <label className="font-bold text-slate-700 block">
              Kepadatan Grid Katalog Produk di Kasir POS
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "compact", title: "Kompak", desc: "Muat banyak SKU" },
                  { id: "normal", title: "Standar", desc: "Seimbang HP/PC" },
                  { id: "comfortable", title: "Besar", desc: "Nyaman sentuh Tablet" },
                ] as const
              ).map((g) => {
                const active = posConfig.posGridDensity === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => updatePosConfig({ posGridDensity: g.id })}
                    className={`touch-press rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                      active
                        ? "border-emerald-500 bg-emerald-50 ring-1 ring-emerald-500/20"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <span className={`font-black block ${active ? "text-emerald-800" : "text-slate-900"}`}>
                      {g.title}
                    </span>
                    <span className="text-[10px] text-slate-500">{g.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
