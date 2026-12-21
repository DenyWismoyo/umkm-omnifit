"use client";

import React, { useEffect, useState, use, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { getPaymentTransaction } from "@/services/firestore";
import { Button } from "@/components/ui/button";
import {
  CheckCircle2,
  Crown,
  Sparkles,
  ArrowRight,
  Clock,
  RefreshCw,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import confetti from "canvas-confetti";
import { toast } from "sonner";

type VerifyState = "checking" | "paid" | "pending" | "failed";

export default function CheckoutReturnPage({
  params,
}: {
  params: Promise<{ transactionId: string }>;
}) {
  const resolvedParams = use(params);
  const transactionId = resolvedParams.transactionId;
  const router = useRouter();
  const { user, subscription, refreshSubscription } = useAuth();
  const [verifyState, setVerifyState] = useState<VerifyState>("checking");
  const [statusMessage, setStatusMessage] = useState(
    "Memverifikasi status pembayaran ke server Mayar..."
  );

  const verifyPayment = useCallback(async () => {
    if (!user) return;
    setVerifyState("checking");
    setStatusMessage("Memverifikasi status pembayaran ke server Mayar...");

    try {
      // 1. Cek dokumen transaksi lokal (updated oleh Cloud Function webhook yang aman)
      const txDoc = await getPaymentTransaction(transactionId);

      // Jika sudah PAID di Firestore atau subscription aktif dengan paymentId yang sama
      if (
        txDoc?.status === "PAID" ||
        (subscription?.status === "active" && subscription?.lastPaymentId === transactionId)
      ) {
        await refreshSubscription();
        setVerifyState("paid");
        setStatusMessage("Pembayaran Anda telah terverifikasi dan paket PRO aktif.");
        try {
          confetti({
            particleCount: 100,
            spread: 75,
            origin: { y: 0.6 },
            colors: ["#059669", "#10b981", "#34d399", "#f59e0b"],
          });
        } catch {
          // ignore
        }
        return;
      }

      // 2. Verifikasi langsung ke server Mayar V2 melalui API route server-side (anti-bypass + auto aktivasi)
      const qs = new URLSearchParams({
        transactionId,
        userId: user.uid,
      });
      if (txDoc?.mayarTransactionId) {
        qs.set("mayarId", txDoc.mayarTransactionId);
      }
      if (txDoc?.planId) {
        qs.set("planId", txDoc.planId);
      }

      const idToken = await user.getIdToken();
      const res = await fetch(`/api/payment/verify?${qs.toString()}`, {
        cache: "no-store",
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const result = await res.json();

      if (res.ok && result.paid) {
        // Refresh subscription setelah webhook memproses aktivasi
        await refreshSubscription();
        setVerifyState("paid");
        setStatusMessage(
          "Pembayaran terkonfirmasi oleh Mayar! Akun Anda sedang disinkronkan ke status PRO."
        );
        toast.success("Pembayaran berhasil diverifikasi!");
        try {
          confetti({
            particleCount: 100,
            spread: 75,
            origin: { y: 0.6 },
            colors: ["#059669", "#10b981", "#34d399", "#f59e0b"],
          });
        } catch {
          // ignore
        }
      } else {
        setVerifyState("pending");
        setStatusMessage(
          "Pembayaran belum terkonfirmasi lunas oleh Mayar. Jika Anda baru saja membayar, tunggu beberapa detik lalu tekan Cek Status."
        );
      }
    } catch (err: any) {
      console.error("Payment verification error:", err);
      setVerifyState("failed");
      setStatusMessage(
        err?.message || "Gagal memeriksa status pembayaran. Silakan coba lagi."
      );
    }
  }, [user, transactionId, subscription, refreshSubscription]);

  useEffect(() => {
    if (user) {
      verifyPayment();
    }
  }, [user, verifyPayment]);

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center bg-slate-900 p-4 text-white">
      <div className="max-w-md w-full rounded-3xl bg-slate-950 border border-slate-800 p-6 sm:p-8 text-center space-y-6 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 -mt-12 -mr-12 h-48 w-48 rounded-full bg-emerald-500/20 blur-3xl pointer-events-none" />

        {/* Status Icon */}
        <div className="flex justify-center">
          <div
            className={`flex h-20 w-20 items-center justify-center rounded-3xl font-black shadow-lg ${
              verifyState === "paid"
                ? "bg-gradient-to-tr from-emerald-500 to-teal-400 text-slate-950 shadow-emerald-500/25"
                : verifyState === "pending"
                ? "bg-amber-500/20 text-amber-400 border border-amber-500/40"
                : verifyState === "failed"
                ? "bg-rose-500/20 text-rose-400 border border-rose-500/40"
                : "bg-slate-800 text-emerald-400"
            }`}
          >
            {verifyState === "checking" ? (
              <Loader2 className="h-10 w-10 animate-spin" />
            ) : verifyState === "paid" ? (
              <Crown className="h-10 w-10" />
            ) : verifyState === "pending" ? (
              <Clock className="h-10 w-10" />
            ) : (
              <AlertTriangle className="h-10 w-10" />
            )}
          </div>
        </div>

        <div className="space-y-2">
          <div
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border ${
              verifyState === "paid"
                ? "bg-emerald-500/20 border-emerald-500/30 text-emerald-400"
                : verifyState === "pending"
                ? "bg-amber-500/20 border-amber-500/30 text-amber-300"
                : verifyState === "failed"
                ? "bg-rose-500/20 border-rose-500/30 text-rose-300"
                : "bg-slate-800 border-slate-700 text-slate-300"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {verifyState === "checking"
                ? "Memverifikasi Pembayaran..."
                : verifyState === "paid"
                ? "Pembayaran Terverifikasi"
                : verifyState === "pending"
                ? "Menunggu Konfirmasi Mayar"
                : "Verifikasi Terkendala"}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            {verifyState === "paid"
              ? "Selamat Datang di POS UMKM PRO!"
              : verifyState === "pending"
              ? "Menunggu Pembayaran"
              : verifyState === "checking"
              ? "Mengecek Invoice..."
              : "Gagal Memverifikasi"}
          </h1>

          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            {statusMessage}
          </p>
        </div>

        <div className="bg-slate-900/80 p-4 rounded-2xl border border-slate-800 text-xs text-left space-y-2">
          <div className="flex items-center justify-between text-slate-400 gap-2">
            <span>ID Transaksi:</span>
            <span className="font-mono text-slate-200 truncate">{transactionId}</span>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>Status Verifikasi:</span>
            <span
              className={`font-bold flex items-center gap-1 ${
                verifyState === "paid"
                  ? "text-emerald-400"
                  : verifyState === "pending"
                  ? "text-amber-400"
                  : "text-slate-300"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>
                {verifyState === "paid"
                  ? "LUNAS / PRO Aktif"
                  : verifyState === "pending"
                  ? "Menunggu Konfirmasi"
                  : verifyState === "checking"
                  ? "Memeriksa..."
                  : "Perlu Cek Ulang"}
              </span>
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {verifyState !== "paid" && (
            <Button
              type="button"
              onClick={verifyPayment}
              disabled={verifyState === "checking"}
              variant="outline"
              className="touch-press w-full h-11 rounded-2xl border-slate-700 bg-slate-900 text-white hover:bg-slate-800 font-bold text-xs gap-2"
            >
              <RefreshCw className={`h-4 w-4 ${verifyState === "checking" ? "animate-spin" : ""}`} />
              <span>Cek Status Pembayaran</span>
            </Button>
          )}

          <Button
            onClick={() => router.push("/dashboard")}
            className="touch-press w-full h-12 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-sm gap-2 shadow-lg shadow-emerald-500/20"
          >
            <span>Masuk ke Dashboard Toko</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
