"use client";

import React, { useCallback, useEffect, useState } from "react";
import { WifiOff, Wifi, RefreshCw, CloudUpload } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  flushOfflineTransactionQueue,
  getPendingOfflineTransactions,
  subscribeOfflineQueue,
} from "@/lib/offlineQueue";
import { commitTransactionToFirestore } from "@/services/firestore";
import { toast } from "sonner";

/**
 * Banner status koneksi & sinkronisasi antrean transaksi offline untuk kasir UMKM.
 * Otomatis melakukan sync idempoten saat koneksi internet kembali pulih.
 */
export function NetworkStatusBanner() {
  const { storeOwnerUid, user } = useAuth();
  const activeUid = storeOwnerUid || user?.uid || "";

  const [isOffline, setIsOffline] = useState(false);
  const [justReconnected, setJustReconnected] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);

  const handleSyncNow = useCallback(
    async (silent = false) => {
      if (!activeUid || isSyncing) return;
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        if (!silent) toast.error("Masih offline. Sambungkan internet untuk sinkronisasi.");
        return;
      }
      const pending = getPendingOfflineTransactions(activeUid);
      if (pending.length === 0) return;

      try {
        setIsSyncing(true);
        const res = await flushOfflineTransactionQueue(activeUid, commitTransactionToFirestore);
        if (res.synced > 0) {
          toast.success(`${res.synced} transaksi offline berhasil disinkronkan ke cloud!`);
        }
        if (res.failed > 0 && !silent) {
          toast.warning(`${res.failed} transaksi masih menunggu koneksi stabil.`);
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [activeUid, isSyncing]
  );

  useEffect(() => {
    const unsub = subscribeOfflineQueue(() => {
      setPendingCount(getPendingOfflineTransactions(activeUid || undefined).length);
    });
    return unsub;
  }, [activeUid]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsOffline(!navigator.onLine);

    const handleOffline = () => {
      setIsOffline(true);
      setJustReconnected(false);
    };

    const handleOnline = () => {
      setIsOffline(false);
      setJustReconnected(true);
      void handleSyncNow(true);
      setTimeout(() => setJustReconnected(false), 3500);
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    // Sync otomatis saat aplikasi baru dibuka dalam kondisi online & masih ada antrean offline
    if (navigator.onLine && activeUid && getPendingOfflineTransactions(activeUid).length > 0) {
      void handleSyncNow(true);
    }

    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [activeUid, handleSyncNow]);

  if (!isOffline && !justReconnected && pendingCount === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`w-full px-3 py-1.5 text-center text-[11px] sm:text-xs font-bold flex flex-wrap items-center justify-center gap-2 transition-all animate-in fade-in slide-in-from-top-2 duration-200 ${
        isOffline
          ? "bg-amber-600 text-white"
          : pendingCount > 0
          ? "bg-emerald-600 text-white"
          : "bg-emerald-600 text-white"
      }`}
    >
      {isOffline ? (
        <>
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>
            Mode Offline Aktif — transaksi tetap bisa diproses &amp; disimpan lokal
            {pendingCount > 0 ? ` (${pendingCount} menunggu sync)` : ""}.
          </span>
        </>
      ) : pendingCount > 0 ? (
        <>
          <CloudUpload className="h-3.5 w-3.5 shrink-0" />
          <span>{pendingCount} transaksi offline menunggu sinkronisasi cloud.</span>
          <button
            type="button"
            disabled={isSyncing}
            onClick={() => handleSyncNow(false)}
            className="inline-flex items-center gap-1 rounded-lg bg-white/20 hover:bg-white/30 px-2.5 py-0.5 text-[11px] font-black cursor-pointer"
          >
            <RefreshCw className={`h-3 w-3 ${isSyncing ? "animate-spin" : ""}`} />
            <span>{isSyncing ? "Menyinkronkan..." : "Sinkronkan"}</span>
          </button>
        </>
      ) : (
        <>
          <Wifi className="h-3.5 w-3.5 shrink-0" />
          <span>Koneksi internet tersambung kembali.</span>
        </>
      )}
    </div>
  );
}
