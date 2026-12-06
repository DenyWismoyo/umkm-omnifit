"use client";

import React, { useEffect, useState } from "react";
import { WifiOff, Wifi } from "lucide-react";

/**
 * Banner status koneksi ringan untuk kasir UMKM.
 * Muncul halus hanya saat koneksi internet terputus, dan memberi konfirmasi singkat saat tersambung kembali.
 */
export function NetworkStatusBanner() {
  const [isOffline, setIsOffline] = useState(false);
  const [justReconnected, setJustReconnected] = useState(false);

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
      setTimeout(() => setJustReconnected(false), 3000);
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  if (!isOffline && !justReconnected) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`w-full px-3 py-1.5 text-center text-[11px] sm:text-xs font-bold flex items-center justify-center gap-2 transition-all animate-in fade-in slide-in-from-top-2 duration-200 ${
        isOffline
          ? "bg-amber-600 text-white"
          : "bg-emerald-600 text-white"
      }`}
    >
      {isOffline ? (
        <>
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>Koneksi internet terputus — beberapa aksi simpan menunggu jaringan pulih.</span>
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
