"use client";

import React, { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { UpgradePricingView } from "@/components/subscription/UpgradePricingView";
import { INDUSTRY_METADATA } from "@/data/subscriptionPlans";
import { ArrowLeft, Loader2, AlertTriangle } from "lucide-react";

function UpgradeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const featureParam = searchParams.get("feature") || undefined;
  const fromParam = searchParams.get("from") || "/dashboard";
  const reasonParam = searchParams.get("reason") || undefined;

  const { activeIndustry } = useAuth();

  // Gunakan industri yang sudah dipilih saat onboarding — tidak ada pilihan manual
  const industry = activeIndustry || "universal";
  const meta = INDUSTRY_METADATA[industry] || INDUSTRY_METADATA.universal;

  const handleGoBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(fromParam);
    }
  };

  return (
    <div className="max-w-2xl mx-auto pb-16 space-y-6">
      {/* Breadcrumb Navigation */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={handleGoBack}
          className="touch-press inline-flex items-center gap-2 rounded-xl px-2.5 py-1.5 -ml-2 text-xs font-bold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali</span>
        </button>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="text-base">{meta.icon}</span>
          <span className="font-bold text-slate-700">{meta.shortName}</span>
          <span>·</span>
          <span>Halaman Upgrade</span>
        </div>
      </div>

      {/* Notice Banner bila diarahkan dari Trial Expired atau Industry Mismatch */}
      {reasonParam === "trial_expired" && (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-xs text-rose-950 space-y-0.5">
            <p className="font-black">Masa Uji Coba Gratis 30 Hari Anda Telah Berakhir</p>
            <p className="text-rose-800">
              Data produk dan riwayat transaksi Anda tetap aman tersimpan. Pilih paket{" "}
              <strong>{meta.shortName}</strong> di bawah untuk membuka kembali akses{" "}
              {featureParam ? <strong>{featureParam}</strong> : "seluruh fitur PRO"}.
            </p>
          </div>
        </div>
      )}

      {reasonParam === "industry_mismatch" && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-950 space-y-0.5">
            <p className="font-black">Fitur Khusus Modul Industri Lain</p>
            <p className="text-amber-800">
              Fitur {featureParam ? <strong>{featureParam}</strong> : "ini"} berada di luar paket{" "}
              <strong>{meta.shortName}</strong>. Anda dapat{" "}
              <Link href="/onboarding?edit=true" className="underline font-bold">
                mengubah jenis industri
              </Link>{" "}
              atau upgrade ke paket Enterprise untuk akses semua industri.
            </p>
          </div>
        </div>
      )}

      {/* Pricing View — Fully Industry-Aware */}
      <UpgradePricingView
        industry={industry}
        highlightFeature={featureParam}
      />
    </div>
  );
}

export default function UpgradePage() {
  return (
    <DashboardLayout>
      <Suspense
        fallback={
          <div className="flex items-center justify-center min-h-[40vh]">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
          </div>
        }
      >
        <UpgradeContent />
      </Suspense>
    </DashboardLayout>
  );
}
