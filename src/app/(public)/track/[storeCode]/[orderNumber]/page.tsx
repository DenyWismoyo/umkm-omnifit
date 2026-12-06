"use client";

import React, { useEffect, useState, use } from "react";
import { getPublicLaundryTracking } from "@/services/firestore";
import { PublicLaundryTracking, LaundryStatus } from "@/types";
import { formatRupiah } from "@/lib/utils";
import {
  Shirt,
  Clock,
  Sparkles,
  CheckCircle2,
  PackageCheck,
  Loader2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const STEPS: Array<{
  status: LaundryStatus;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { status: "pending", label: "Antrean Masuk", desc: "Nota diterima & menunggu proses cuci", icon: Clock },
  { status: "washing", label: "Proses Cuci", desc: "Pakaian sedang dicuci & dibilas", icon: Sparkles },
  { status: "ironing", label: "Setrika & Lipat", desc: "Sedang dirapikan & diberi parfum", icon: Shirt },
  { status: "ready", label: "Siap Diambil", desc: "Cucian selesai & siap diambil di rak", icon: PackageCheck },
  { status: "completed", label: "Sudah Diambil", desc: "Pesanan selesai dan diserahkan", icon: CheckCircle2 },
];

export default function PublicLaundryTrackPage({
  params,
}: {
  params: Promise<{ storeCode: string; orderNumber: string }>;
}) {
  const { storeCode, orderNumber } = use(params);
  const [tracking, setTracking] = useState<PublicLaundryTracking | null>(null);
  const [loading, setLoading] = useState(true);

  const loadTracking = async () => {
    try {
      setLoading(true);
      const data = await getPublicLaundryTracking(
        decodeURIComponent(storeCode),
        decodeURIComponent(orderNumber)
      );
      setTracking(data);
    } catch (err) {
      console.error(err);
      setTracking(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTracking();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeCode, orderNumber]);

  const currentStepIdx = tracking
    ? Math.max(0, STEPS.findIndex((s) => s.status === tracking.status))
    : 0;

  return (
    <div className="min-h-dvh bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white px-4 py-8 flex items-center justify-center">
      <div className="w-full max-w-md space-y-5">
        {loading ? (
          <div className="rounded-3xl bg-white/10 backdrop-blur-md border border-white/15 p-10 text-center space-y-3">
            <Loader2 className="h-8 w-8 animate-spin text-teal-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-200">
              Memeriksa status cucian #{decodeURIComponent(orderNumber)}...
            </p>
          </div>
        ) : !tracking ? (
          <div className="rounded-3xl bg-white/10 backdrop-blur-md border border-white/15 p-8 text-center space-y-3">
            <AlertCircle className="h-10 w-10 text-amber-400 mx-auto" />
            <h1 className="text-lg font-black">Nota Laundry Tidak Ditemukan</h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              Pastikan kode toko (<strong>{decodeURIComponent(storeCode)}</strong>) dan nomor nota (
              <strong>#{decodeURIComponent(orderNumber)}</strong>) sudah benar.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={loadTracking}
              className="border-white/20 bg-white/10 text-white hover:bg-white/20 text-xs font-bold gap-1.5"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Muat Ulang
            </Button>
          </div>
        ) : (
          <div className="rounded-3xl bg-white text-slate-900 shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-r from-indigo-700 via-teal-600 to-emerald-600 p-5 text-white space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider opacity-90">
                  {tracking.storeName}
                </span>
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-mono font-black">
                  #{tracking.orderNumber}
                </span>
              </div>
              <h1 className="text-xl font-black">Halo, {tracking.customerName}</h1>
              <p className="text-xs text-white/90">
                Layanan: <strong className="uppercase">{tracking.serviceType}</strong> ·{" "}
                {tracking.serviceType === "kiloan"
                  ? `${tracking.weightKg || 1} Kg`
                  : `${tracking.totalItems || 1} Item`}{" "}
                · Tagihan: <strong>{formatRupiah(tracking.totalAmount)}</strong>
              </p>
            </div>

            {/* Progress Timeline */}
            <div className="p-5 space-y-4">
              <div className="space-y-3">
                {STEPS.map((step, idx) => {
                  const Icon = step.icon;
                  const done = idx < currentStepIdx;
                  const active = idx === currentStepIdx;
                  return (
                    <div key={step.status} className="flex items-start gap-3">
                      <div
                        className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                          active
                            ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/30 scale-105"
                            : done
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-400"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="pt-0.5">
                        <p
                          className={`text-xs font-extrabold ${
                            active
                              ? "text-emerald-700"
                              : done
                              ? "text-slate-800"
                              : "text-slate-400"
                          }`}
                        >
                          {step.label} {active ? "• Saat Ini" : ""}
                        </p>
                        <p className="text-[11px] text-slate-500">{step.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {tracking.notes && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                  <strong>Catatan:</strong> {tracking.notes}
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                <span>
                  Diperbarui: {new Date(tracking.updatedAt).toLocaleString("id-ID")}
                </span>
                <button
                  type="button"
                  onClick={loadTracking}
                  className="font-bold text-emerald-700 hover:underline flex items-center gap-1"
                >
                  <RefreshCw className="h-3 w-3" /> Refresh
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
