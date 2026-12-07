"use client";

import React from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/shared/forms/CurrencyInput";
import { CustomerTierConfig, IndustryPack, ShopCustomerConfig } from "@/types";
import {
  CUSTOMER_INDUSTRY_PRESETS,
  getTierBadgeClasses,
} from "@/lib/customerConfig";
import { formatRupiah } from "@/lib/utils";
import {
  Users,
  Crown,
  Sparkles,
  Plus,
  Trash2,
  Gift,
  SlidersHorizontal,
  MessageSquare,
  CheckCircle2,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";

interface CustomerLoyaltyTabProps {
  formData: any;
  setFormData: React.Dispatch<React.SetStateAction<any>>;
  activeIndustry?: IndustryPack;
}

const TIER_COLORS: Array<{ id: CustomerTierConfig["color"]; label: string; dot: string }> = [
  { id: "slate", label: "Abu", dot: "bg-slate-400" },
  { id: "emerald", label: "Hijau", dot: "bg-emerald-500" },
  { id: "amber", label: "Emas", dot: "bg-amber-500" },
  { id: "indigo", label: "Biru", dot: "bg-indigo-500" },
  { id: "rose", label: "Mawar", dot: "bg-rose-500" },
];

export function CustomerLoyaltyTab({
  formData,
  setFormData,
  activeIndustry,
}: CustomerLoyaltyTabProps) {
  const cfg: ShopCustomerConfig = formData.customerConfig;

  const updateCfg = (patch: Partial<ShopCustomerConfig>) => {
    setFormData((prev: any) => ({
      ...prev,
      customerConfig: {
        ...prev.customerConfig,
        ...patch,
      },
    }));
  };

  const applyIndustryPreset = (industry: IndustryPack) => {
    const preset = CUSTOMER_INDUSTRY_PRESETS[industry];
    if (!preset) return;
    setFormData((prev: any) => ({
      ...prev,
      customerConfig: {
        ...preset.config,
        tiers: preset.config.tiers.map((t) => ({ ...t })),
      },
    }));
    toast.success(`Preset "${preset.label}" diterapkan! Klik Simpan Pengaturan untuk menyimpan.`);
  };

  const updateTier = (index: number, patch: Partial<CustomerTierConfig>) => {
    const next = cfg.tiers.map((t, i) => (i === index ? { ...t, ...patch } : t));
    updateCfg({ tiers: next });
  };

  const addTier = () => {
    if (cfg.tiers.length >= 6) {
      toast.error("Maksimal 6 tingkat (tier) pelanggan.");
      return;
    }
    const newTier: CustomerTierConfig = {
      id: `tier_${Date.now().toString(36)}`,
      name: `Tier ${cfg.tiers.length + 1}`,
      color: "indigo",
      discountPct: 5,
      pointsMultiplier: 1.5,
      allowDebt: true,
      maxDebtLimit: 500000,
    };
    updateCfg({ tiers: [...cfg.tiers, newTier] });
  };

  const removeTier = (index: number) => {
    if (cfg.tiers.length <= 1) {
      toast.error("Minimal harus ada 1 tier pelanggan.");
      return;
    }
    updateCfg({ tiers: cfg.tiers.filter((_, i) => i !== index) });
  };

  const sampleSpend = 100000;
  const sampleEarnedPoints =
    cfg.pointsPerAmount > 0 ? Math.floor(sampleSpend / cfg.pointsPerAmount) : 0;
  const sampleRedeemRupiah = sampleEarnedPoints * (cfg.pointRedeemValue || 0);

  return (
    <div className="animate-in fade-in duration-200 space-y-5">
      {/* 1. 1-Klik Preset Sesuai Jenis Usaha */}
      <Card className="border-emerald-200/80 bg-gradient-to-br from-emerald-50/40 to-white">
        <CardHeader className="pb-3 border-b border-emerald-100">
          <CardTitle className="text-sm sm:text-base flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-600" />
            <span>Preset Cepat Sesuai Jenis Usaha</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Pilih template siap pakai (label preferensi, tier member, &amp; aturan poin) lalu sesuaikan bebas di bawah.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {(["coffeeshop", "fnb", "retail", "salon", "laundry", "universal"] as IndustryPack[]).map(
              (packId) => {
                const preset = CUSTOMER_INDUSTRY_PRESETS[packId];
                const isCurrent = activeIndustry === packId;
                return (
                  <button
                    key={packId}
                    type="button"
                    onClick={() => applyIndustryPreset(packId)}
                    className={`touch-press text-left rounded-xl border p-3 transition-all cursor-pointer ${
                      isCurrent
                        ? "border-emerald-400 bg-emerald-50/70 shadow-2xs"
                        : "border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/30"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-extrabold text-slate-900">
                        {preset.label}
                      </span>
                      {isCurrent && (
                        <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                          Usaha Anda
                        </span>
                      )}
                    </div>
                    <p className="text-[10.5px] text-slate-500 mt-1 leading-snug">
                      {preset.description}
                    </p>
                  </button>
                );
              }
            )}
          </div>
        </CardContent>
      </Card>

      {/* 2. Alur Penawaran Pelanggan di POS & Struk */}
      <Card>
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="text-sm sm:text-base flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-slate-700" />
              <span>Alur Penawaran Pelanggan di Kasir POS</span>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.enabled}
                onChange={(e) => updateCfg({ enabled: e.target.checked })}
                className="h-4 w-4 rounded accent-emerald-600"
              />
              <span>Aktifkan di POS</span>
            </label>
          </CardTitle>
          <CardDescription className="text-xs">
            Atur seberapa aktif kasir diingatkan untuk memilih/mendaftarkan pelanggan tanpa memperlambat antrean.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-4 space-y-4 text-xs">
          {/* Prompt Mode */}
          <div className="space-y-2">
            <label className="font-bold text-slate-700 block">
              Mode Penawaran saat Transaksi
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                {
                  id: "optional" as const,
                  title: "Opsional (Santai)",
                  desc: "Bar pelanggan tipis di POS & Checkout. Cocok untuk antrean cepat.",
                },
                {
                  id: "highlight_checkout" as const,
                  title: "Tawarkan saat Bayar",
                  desc: "Tampilkan ajakan halus saat Checkout (mis. tanya member / kirim struk WA).",
                },
                {
                  id: "required" as const,
                  title: "Wajib Pilih Pelanggan",
                  desc: "Kasir wajib pilih/isi nama pelanggan sebelum bayar (cocok Salon/Laundry/Grosir).",
                },
              ].map((m) => {
                const active = cfg.posPromptMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => updateCfg({ posPromptMode: m.id })}
                    className={`touch-press text-left rounded-xl border p-3 transition-all cursor-pointer ${
                      active
                        ? "border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500/20"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold text-slate-900">{m.title}</span>
                      {active && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />}
                    </div>
                    <p className="text-[10.5px] text-slate-500 mt-1 leading-relaxed">{m.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Form Field Customization */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Label Catatan Preferensi Pelanggan
              </label>
              <Input
                value={cfg.preferenceLabel}
                onChange={(e) => updateCfg({ preferenceLabel: e.target.value })}
                placeholder="Contoh: Preferensi Minuman / Gaya Rambut / Parfum"
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Contoh Isian (Placeholder)
              </label>
              <Input
                value={cfg.preferencePlaceholder}
                onChange={(e) => updateCfg({ preferencePlaceholder: e.target.value })}
                placeholder="Contoh: Less sugar, oat milk"
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[
              {
                key: "requirePhoneOnQuickAdd" as const,
                label: "Wajib isi No. WA saat daftar cepat di POS",
              },
              {
                key: "showPreferencesOnQuickAdd" as const,
                label: "Tampilkan kolom Preferensi saat daftar cepat",
              },
              {
                key: "showAddressOnQuickAdd" as const,
                label: "Tampilkan kolom Alamat saat daftar cepat",
              },
              {
                key: "offerSaveOnReceiptWa" as const,
                label: "Tawarkan simpan No. WA jadi member saat klik Kirim WA di Struk",
              },
            ].map((opt) => (
              <label
                key={opt.key}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 cursor-pointer hover:bg-slate-100/60"
              >
                <input
                  type="checkbox"
                  checked={Boolean(cfg[opt.key])}
                  onChange={(e) => updateCfg({ [opt.key]: e.target.checked })}
                  className="h-3.5 w-3.5 rounded accent-emerald-600 cursor-pointer shrink-0"
                />
                <span className="text-[11px] font-semibold text-slate-700">{opt.label}</span>
              </label>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 3. Kustomisasi Grup / Tier Member & Benefit Otomatis */}
      <Card>
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="text-sm sm:text-base flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Crown className="h-4 w-4 text-amber-500" />
              <span>Tingkatan Member / Grup Pelanggan &amp; Benefit Otomatis</span>
            </div>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.enableMemberTiers}
                  onChange={(e) => updateCfg({ enableMemberTiers: e.target.checked })}
                  className="h-4 w-4 rounded accent-emerald-600"
                />
                <span>Aktifkan Tier</span>
              </label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={addTier}
                className="h-8 text-[11px] font-bold gap-1 border-emerald-300 text-emerald-700 hover:bg-emerald-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Tier</span>
              </Button>
            </div>
          </CardTitle>
          <CardDescription className="text-xs">
            Saat kasir memilih pelanggan dari tier tertentu, diskon member &amp; pengali poin langsung berlaku otomatis, dan batas kasbon dijaga oleh sistem.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-4 space-y-3 text-xs">
          {cfg.tiers.map((tier, idx) => (
            <div
              key={tier.id}
              className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10.5px] font-extrabold ${getTierBadgeClasses(
                      tier.color
                    )}`}
                  >
                    {tier.name || "Tier"}
                  </span>
                  {tier.discountPct > 0 && (
                    <span className="text-[10.5px] font-bold text-emerald-700">
                      Auto-Diskon {tier.discountPct}%
                    </span>
                  )}
                  <span className="text-[10.5px] text-slate-500">
                    • Poin {tier.pointsMultiplier}x
                  </span>
                </div>

                {cfg.tiers.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeTier(idx)}
                    className="text-rose-500 hover:text-rose-700 p-1 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                    title="Hapus tier ini"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-[10.5px] font-bold text-slate-600 block mb-1">
                    Nama Tier
                  </label>
                  <Input
                    value={tier.name}
                    onChange={(e) => updateTier(idx, { name: e.target.value })}
                    placeholder="Mis. VIP / Reseller"
                    className="h-9 bg-white text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="text-[10.5px] font-bold text-slate-600 block mb-1">
                    Diskon Otomatis (%)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={tier.discountPct}
                    onChange={(e) =>
                      updateTier(idx, {
                        discountPct: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                      })
                    }
                    className="h-9 bg-white text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="text-[10.5px] font-bold text-slate-600 block mb-1">
                    Pengali Poin (x)
                  </label>
                  <Input
                    type="number"
                    step="0.5"
                    min={0}
                    max={10}
                    value={tier.pointsMultiplier}
                    onChange={(e) =>
                      updateTier(idx, {
                        pointsMultiplier: Math.max(0, Math.min(10, Number(e.target.value) || 0)),
                      })
                    }
                    className="h-9 bg-white text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="text-[10.5px] font-bold text-slate-600 block mb-1">
                    Warna Badge
                  </label>
                  <div className="flex items-center gap-1.5 h-9 px-2 rounded-xl border border-slate-200 bg-white">
                    {TIER_COLORS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => updateTier(idx, { color: c.id })}
                        title={c.label}
                        className={`h-5 w-5 rounded-full ${c.dot} transition-transform cursor-pointer ${
                          tier.color === c.id ? "ring-2 ring-slate-900 scale-110" : "opacity-60 hover:opacity-100"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Aturan Kasbon per Tier */}
              <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-slate-200/70">
                <label className="inline-flex items-center gap-2 text-[11px] font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tier.allowDebt}
                    onChange={(e) => updateTier(idx, { allowDebt: e.target.checked })}
                    className="h-3.5 w-3.5 rounded accent-amber-600"
                  />
                  <span>Izinkan Kasbon / Piutang</span>
                </label>

                {tier.allowDebt && (
                  <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                    <span className="text-[10.5px] font-semibold text-slate-500 whitespace-nowrap">
                      Limit Kasbon (0 = Bebas):
                    </span>
                    <div className="max-w-[160px]">
                      <CurrencyInput
                        value={tier.maxDebtLimit}
                        onChange={(v) => updateTier(idx, { maxDebtLimit: Math.max(0, v) })}
                        placeholder="Rp 0"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* 4. Sistem Poin Belanja / Loyalty */}
      <Card>
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="text-sm sm:text-base flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Gift className="h-4 w-4 text-purple-600" />
              <span>Sistem Poin Loyalty &amp; Tukar Potongan Harga</span>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.enableLoyaltyPoints}
                onChange={(e) => updateCfg({ enableLoyaltyPoints: e.target.checked })}
                className="h-4 w-4 rounded accent-purple-600"
              />
              <span>Aktifkan Poin</span>
            </label>
          </CardTitle>
          <CardDescription className="text-xs">
            Pelanggan otomatis mengumpulkan poin setiap transaksi dan dapat menukarnya menjadi potongan langsung di modal Checkout.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-4 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Setiap Belanja (Rp) = 1 Poin
              </label>
              <CurrencyInput
                value={cfg.pointsPerAmount}
                onChange={(v) => updateCfg({ pointsPerAmount: Math.max(1000, v) })}
                placeholder="Rp 10.000"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Nilai Tukar 1 Poin (Rp)
              </label>
              <CurrencyInput
                value={cfg.pointRedeemValue}
                onChange={(v) => updateCfg({ pointRedeemValue: Math.max(1, v) })}
                placeholder="Rp 100"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Minimal Poin untuk Tukar
              </label>
              <Input
                type="number"
                min={1}
                value={cfg.minPointsToRedeem}
                onChange={(e) =>
                  updateCfg({ minPointsToRedeem: Math.max(1, Number(e.target.value) || 1) })
                }
                className="h-10 text-xs font-bold"
              />
            </div>
          </div>

          <div className="rounded-xl border border-purple-200 bg-purple-50/60 p-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-purple-900">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-purple-600 shrink-0" />
              <span>
                <strong>Simulasi Otomatis:</strong> Belanja <strong>{formatRupiah(sampleSpend)}</strong> (Tier 1x) → dapat{" "}
                <strong>+{sampleEarnedPoints} poin</strong> → setara potongan{" "}
                <strong>{formatRupiah(sampleRedeemRupiah)}</strong> (
                {sampleSpend > 0 ? ((sampleRedeemRupiah / sampleSpend) * 100).toFixed(1) : "0"}% cashback).
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex items-start gap-2 text-[11px] text-slate-600">
            <ShieldAlert className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
            <span>
              Semua perubahan di tab ini berlaku langsung di Mesin Kasir (POS), Modal Checkout, Struk WhatsApp, dan halaman Pelanggan &amp; Kasbon setelah Anda klik <strong>Simpan Pengaturan</strong>.
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
