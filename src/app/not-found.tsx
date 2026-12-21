import React from "react";
import Link from "next/link";
import { Store, ArrowLeft, ShoppingBag } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-dvh flex items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
          <Store className="h-7 w-7" />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-black uppercase tracking-widest text-emerald-600">
            Error 404
          </p>
          <h1 className="text-2xl font-black text-slate-900">Halaman Tidak Ditemukan</h1>
          <p className="text-xs text-slate-500 leading-relaxed">
            Tautan yang Anda buka tidak tersedia atau sudah dipindahkan. Gunakan tombol di bawah untuk kembali ke aplikasi kasir.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
          <Link
            href="/pos"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white transition-colors"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Buka Kasir (POS)</span>
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Ke Dashboard</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
