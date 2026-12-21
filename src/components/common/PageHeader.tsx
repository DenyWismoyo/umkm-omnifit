"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  description?: string;
  badge?: string;
  actions?: React.ReactNode;
  className?: string;
  /** Tampilkan tombol Kembali (menggunakan router.back() dengan fallback ke backHref) */
  showBack?: boolean;
  /** Fallback tujuan jika pengguna membuka halaman langsung tanpa riwayat sebelumnya */
  backHref?: string;
}

export function PageHeader({
  title,
  description,
  badge,
  actions,
  className,
  showBack = false,
  backHref = "/dashboard",
}: PageHeaderProps) {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(backHref);
    }
  };

  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 pb-1",
        className
      )}
    >
      <div className="flex items-start gap-2.5 sm:gap-3 min-w-0">
        {showBack && (
          <button
            type="button"
            onClick={handleBack}
            className="touch-press mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-2xs hover:bg-slate-50 hover:text-slate-900"
            aria-label="Kembali ke halaman sebelumnya"
            title="Kembali"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}

        <div className="space-y-0.5 min-w-0">
          {badge && (
            <div className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/80 px-2 py-0.5 text-[10px] font-bold">
              <Sparkles className="h-2.5 w-2.5 text-emerald-600" />
              <span>{badge}</span>
            </div>
          )}
          <h1 className="text-base sm:text-xl font-extrabold tracking-tight text-slate-900 leading-tight truncate">
            {title}
          </h1>
          {description && (
            <p className="hidden sm:block text-xs text-slate-500 max-w-xl truncate">
              {description}
            </p>
          )}
        </div>
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
          {actions}
        </div>
      )}
    </div>
  );
}
