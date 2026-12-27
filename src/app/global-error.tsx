"use client";

import React, { useEffect } from "react";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";
import { reportClientError } from "@/lib/telemetry";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[GlobalError]", error);
    reportClientError(error, "global-error");
  }, [error]);

  return (
    <html lang="id">
      <body className="min-h-dvh flex items-center justify-center bg-slate-950 text-slate-100 p-4 font-sans">
        <div className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-900 p-7 text-center shadow-2xl space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400 border border-rose-500/30">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-black text-white">Terjadi Gangguan Sistem</h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              Aplikasi mengalami kendala tak terduga. Data transaksi tersimpan aman di cloud — klik tombol di bawah untuk memuat ulang halaman.
            </p>
            {error?.digest && (
              <p className="text-[11px] font-mono text-slate-500 pt-1">
                Kode Referensi: {error.digest}
              </p>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-4 py-2.5 text-xs font-black text-slate-950 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Coba Muat Ulang</span>
            </button>
            <a
              href="/pos"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-4 py-2.5 text-xs font-bold text-slate-200 transition-colors"
            >
              <Home className="h-4 w-4" />
              <span>Kembali ke Kasir</span>
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
