"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RotateCcw, ShoppingBag } from "lucide-react";
import { reportClientError } from "@/lib/telemetry";

export default function AppSegmentError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[AppSegmentError]", error);
    reportClientError(error, "app-error");
  }, [error]);

  return (
    <div className="min-h-[70dvh] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-7 text-center shadow-lg space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-black text-slate-900">Halaman Gagal Dimuat</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            Terjadi kendala sementara saat menampilkan halaman ini. Keranjang belanja dan data toko Anda tetap aman.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
          <Button
            type="button"
            onClick={() => reset()}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs gap-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Coba Lagi</span>
          </Button>
          <Button asChild variant="outline" className="text-xs font-bold gap-1.5">
            <Link href="/pos">
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>Buka Mesin Kasir</span>
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
