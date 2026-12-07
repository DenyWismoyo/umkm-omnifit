"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Copy,
  Check,
  QrCode,
  Users,
  ShoppingCart,
  LayoutDashboard,
  Sparkles,
  Share2,
  Package,
  UtensilsCrossed,
  FolderKanban,
  AlertTriangle,
  Crown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { IndustryPack, OnboardingCashierDraft, TrialBlockReason } from "@/types";
import { INDUSTRY_METADATA } from "@/data/subscriptionPlans";
import { OnboardingApplyResult } from "@/services/firestore";
import { toast } from "sonner";

interface OnboardingSuccessCardProps {
  shopName: string;
  industry: IndustryPack;
  storeCode: string;
  cashiers: OnboardingCashierDraft[];
  setupResult: OnboardingApplyResult;
  trialBlocked?: boolean;
  trialBlockReason?: TrialBlockReason;
  trialBlockedHintEmail?: string;
  onGoToDashboard: () => void;
  onGoToPos: () => void;
  onGoToUpgrade?: () => void;
}

export function OnboardingSuccessCard({
  shopName,
  industry,
  storeCode,
  cashiers,
  setupResult,
  trialBlocked = false,
  trialBlockReason,
  trialBlockedHintEmail,
  onGoToDashboard,
  onGoToPos,
  onGoToUpgrade,
}: OnboardingSuccessCardProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);
  const meta = INDUSTRY_METADATA[industry] || INDUSTRY_METADATA.universal;

  const handleCopyStoreCode = () => {
    if (!storeCode) return;
    navigator.clipboard.writeText(storeCode);
    setCopiedCode(true);
    toast.success(`Kode Toko ${storeCode} disalin!`);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyCashierGuide = () => {
    const loginUrl =
      typeof window !== "undefined" ? `${window.location.origin}/login?tab=cashier` : "/login?tab=cashier";
    const lines = [
      `🏪 *Akses Login Kasir — ${shopName}*`,
      `🔗 Link Login: ${loginUrl}`,
      `🔑 Kode Toko: *${storeCode || "-"}*`,
      "",
      "👤 *Daftar PIN Staf:*",
      ...cashiers.map(
        (c, i) => `${i + 1}. ${c.name} (${c.role === "supervisor" ? "Supervisor" : "Kasir"}) — PIN: *${c.pin}*`
      ),
    ];
    navigator.clipboard.writeText(lines.join("\n"));
    setCopiedAll(true);
    toast.success("Panduan login kasir berhasil disalin! Siap kirim ke WhatsApp staf.");
    setTimeout(() => setCopiedAll(false), 2500);
  };

  return (
    <div className="bg-white rounded-3xl border border-emerald-200/90 shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-300">
      {/* Hero Header */}
      <div className="bg-gradient-to-br from-emerald-950 via-teal-900 to-slate-900 p-6 sm:p-8 text-white text-center space-y-3 relative overflow-hidden">
        <div className="absolute top-0 right-0 -mt-12 -mr-12 h-44 w-44 rounded-full bg-emerald-400/15 blur-2xl pointer-events-none" />
        <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/30 mx-auto">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <div className="space-y-1">
          {trialBlocked ? (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/25 border border-rose-400/50 px-3 py-0.5 text-[11px] font-black text-rose-200">
              <AlertTriangle className="h-3 w-3" />
              <span>AKUN BASIC AKTIF • KUOTA TRIAL PERANGKAT TERPAKAI</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-400/40 px-3 py-0.5 text-[11px] font-black text-amber-300">
              <Sparkles className="h-3 w-3" />
              <span>TRIAL PRO 30 HARI AKTIF</span>
            </div>
          )}
          <h2 className="text-xl sm:text-2xl font-black tracking-tight">
            {shopName} Siap Beroperasi! 🎉
          </h2>
          <p className="text-xs text-emerald-100/80 max-w-md mx-auto">
            Modul <strong>{meta.icon} {meta.name}</strong> dan seluruh pengaturan awal toko Anda berhasil diterapkan.
          </p>
        </div>
      </div>

      {/* Body Summary */}
      <div className="p-5 sm:p-7 space-y-5">
        {trialBlocked && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 space-y-2">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-extrabold">
                  {trialBlockReason === "phone_already_used"
                    ? "Nomor WhatsApp ini sudah pernah digunakan untuk Trial 30 Hari."
                    : trialBlockReason === "email_alias_used"
                    ? "Alamat email ini terdeteksi sudah pernah menggunakan Trial 30 Hari."
                    : "Perangkat ini terdeteksi sudah pernah menjalankan Trial 30 Hari sebelumnya."}
                </p>
                <p className="text-[11.5px] text-amber-900/90 leading-relaxed">
                  {trialBlockedHintEmail ? (
                    <>
                      Akun sebelumnya terdeteksi menggunakan email <strong>{trialBlockedHintEmail}</strong>.{" "}
                    </>
                  ) : null}
                  Akun baru Anda tetap dapat menggunakan fitur <strong>Kasir POS &amp; Produk (Paket Basic)</strong>. Untuk membuka kembali fitur PRO penuh, silakan masuk ke akun lama atau pilih paket berlangganan.
                </p>
              </div>
            </div>
            {onGoToUpgrade && (
              <div className="pt-1 flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  onClick={onGoToUpgrade}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs gap-1.5"
                >
                  <Crown className="h-3.5 w-3.5" />
                  <span>Lihat Paket Berlangganan PRO</span>
                </Button>
              </div>
            )}
          </div>
        )}
        {/* Quick Stats Created */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/70 p-3 text-center">
            <Users className="h-4 w-4 text-emerald-600 mx-auto mb-1" />
            <div className="text-base font-black text-slate-900">{cashiers.length}</div>
            <div className="text-[10.5px] font-semibold text-slate-600">Akun Kasir</div>
          </div>
          <div className="rounded-2xl bg-blue-50/70 border border-blue-200/70 p-3 text-center">
            <FolderKanban className="h-4 w-4 text-blue-600 mx-auto mb-1" />
            <div className="text-base font-black text-slate-900">
              {setupResult.seededCategoriesCount > 0 ? `+${setupResult.seededCategoriesCount}` : "Siap"}
            </div>
            <div className="text-[10.5px] font-semibold text-slate-600">Kategori Industri</div>
          </div>
          <div className="rounded-2xl bg-amber-50/70 border border-amber-200/70 p-3 text-center">
            <Package className="h-4 w-4 text-amber-600 mx-auto mb-1" />
            <div className="text-base font-black text-slate-900">
              {setupResult.seededProductsCount > 0 ? `+${setupResult.seededProductsCount}` : "Siap"}
            </div>
            <div className="text-[10.5px] font-semibold text-slate-600">Produk Awal</div>
          </div>
          <div className="rounded-2xl bg-purple-50/70 border border-purple-200/70 p-3 text-center">
            <UtensilsCrossed className="h-4 w-4 text-purple-600 mx-auto mb-1" />
            <div className="text-base font-black text-slate-900">
              {setupResult.seededTablesCount > 0 ? `${setupResult.seededTablesCount} Meja` : "Aktif"}
            </div>
            <div className="text-[10.5px] font-semibold text-slate-600">
              {setupResult.seededTablesCount > 0 ? "Denah Meja" : "Modul PRO"}
            </div>
          </div>
        </div>

        {/* Store Code & Cashier Credentials Card */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-slate-900 text-emerald-400 flex items-center justify-center shrink-0">
                <QrCode className="h-4 w-4" />
              </div>
              <div>
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 block">
                  Kode Toko (Untuk Login Kasir di HP/Tablet Lain)
                </span>
                <span className="text-lg font-mono font-black text-slate-900 tracking-wider">
                  {storeCode || "TK-AKTIF"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {storeCode && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyStoreCode}
                  className="h-8 text-xs font-bold rounded-xl gap-1.5 bg-white"
                >
                  {copiedCode ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedCode ? "Disalin" : "Salin Kode"}</span>
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyCashierGuide}
                className="h-8 text-xs font-bold rounded-xl gap-1.5 border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
              >
                {copiedAll ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Share2 className="h-3.5 w-3.5" />
                )}
                <span>{copiedAll ? "Tersalin!" : "Salin Info ke WA Staf"}</span>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {cashiers.map((c, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded-xl bg-white border border-slate-200/80 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-bold text-slate-900 block truncate">{c.name}</span>
                  <span className="text-[10px] text-slate-500 uppercase font-semibold">
                    {c.role === "supervisor" ? "Supervisor" : "Kasir POS"}
                  </span>
                </div>
                <span className="font-mono font-black text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg tracking-widest">
                  PIN: {c.pin}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <Button
            type="button"
            size="lg"
            variant="outline"
            onClick={onGoToDashboard}
            className="h-11 rounded-xl font-bold border-slate-300 gap-2"
            data-testid="onboarding-go-dashboard"
          >
            <LayoutDashboard className="h-4 w-4 text-slate-700" />
            <span>Masuk ke Dashboard</span>
          </Button>
          <Button
            type="button"
            size="lg"
            onClick={onGoToPos}
            className="h-11 rounded-xl font-black bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/25 gap-2"
            data-testid="onboarding-go-pos"
          >
            <ShoppingCart className="h-4 w-4" />
            <span>Langsung Buka Mesin Kasir POS</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
