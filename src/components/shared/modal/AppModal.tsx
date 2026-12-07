"use client";

import React from "react";
import { X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export type AppModalSize = "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | "full";
export type AppModalVariant = "light" | "dark-header";

const SIZE_CLASSES: Record<AppModalSize, string> = {
  xs: "sm:max-w-sm",
  sm: "sm:max-w-md",
  md: "sm:max-w-lg",
  lg: "sm:max-w-xl",
  xl: "sm:max-w-2xl",
  "2xl": "sm:max-w-4xl",
  full: "sm:max-w-5xl",
};

export interface AppModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  /** Custom header menggantikan header standar bila dibutuhkan (misal header hero bergambar/celebration) */
  customHeader?: React.ReactNode;
  footer?: React.ReactNode;
  size?: AppModalSize;
  variant?: AppModalVariant;
  mobileBehavior?: "sheet" | "center";
  hideCloseButton?: boolean;
  noBodyPadding?: boolean;
  contentClassName?: string;
  headerClassName?: string;
  bodyClassName?: string;
  footerClassName?: string;
  testId?: string;
  children: React.ReactNode;
}

/**
 * AppModal — Komponen Modal Universal POS UMKM Pro (HP, Tablet, Desktop)
 *
 * Keunggulan arsitektur:
 * 1. Menggunakan CSS Grid 3-zona (`grid-rows-[auto_minmax(0,1fr)_auto]`) di dalam shell `max-h-[92dvh] sm:max-h-[88dvh]`
 *    sehingga area body DIJAMIN selalu bisa di-scroll di iOS Safari, Chrome Android, Tablet, maupun Desktop.
 * 2. Header & Footer selalu sticky (tidak ikut hilang saat scroll & tombol Close X tidak pernah menimpa judul).
 * 3. Di layar HP (< 640px) otomatis menjadi Native Bottom Sheet dengan handle bar + safe-area-inset-bottom.
 * 4. Terintegrasi otomatis dengan Back / Swipe-Back browser via <Dialog>.
 */
export function AppModal({
  open,
  onOpenChange,
  title,
  description,
  icon,
  badge,
  customHeader,
  footer,
  size = "md",
  variant = "light",
  mobileBehavior = "sheet",
  hideCloseButton = false,
  noBodyPadding = false,
  contentClassName,
  headerClassName,
  bodyClassName,
  footerClassName,
  testId,
  children,
}: AppModalProps) {
  const isDarkHeader = variant === "dark-header";
  const hasHeader = Boolean(customHeader || title || description || icon || badge);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideCloseButton
        mobileBehavior={mobileBehavior}
        data-testid={testId}
        className={cn(
          // Override padding & flex-scroll default milik DialogContent agar Grid 3-zona mengontrol 100% tinggi
          "p-0 pb-0 sm:p-0 sm:pb-0 gap-0 overflow-hidden",
          "grid grid-rows-[auto_minmax(0,1fr)_auto]",
          SIZE_CLASSES[size],
          isDarkHeader ? "border-slate-700/80 bg-white" : "border-slate-200/90 bg-white",
          contentClassName
        )}
      >
        {/* ZONE 1: STICKY HEADER */}
        {hasHeader ? (
          customHeader ? (
            <div className={cn("relative shrink-0", headerClassName)}>
              {/* Mobile Sheet Drag Handle */}
              {mobileBehavior === "sheet" && (
                <div className="sm:hidden absolute top-2 left-1/2 -translate-x-1/2 z-20 h-1 w-10 rounded-full bg-white/30 pointer-events-none" />
              )}
              {customHeader}
              {!hideCloseButton && (
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label="Tutup modal"
                  className={cn(
                    "touch-press absolute right-3 top-3 sm:right-4 sm:top-4 z-30 flex h-8 w-8 items-center justify-center rounded-xl transition-colors cursor-pointer",
                    isDarkHeader
                      ? "bg-white/15 text-white hover:bg-white/25 ring-1 ring-white/20"
                      : "bg-white/90 text-slate-500 hover:bg-slate-100 hover:text-slate-900 ring-1 ring-slate-200/80 shadow-2xs"
                  )}
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          ) : (
            <div
              className={cn(
                "relative shrink-0 px-4 sm:px-5 pt-3 sm:pt-4 pb-3 border-b",
                isDarkHeader
                  ? "bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white border-slate-800"
                  : "bg-white text-slate-900 border-slate-100",
                headerClassName
              )}
            >
              {/* Mobile Sheet Drag Handle */}
              {mobileBehavior === "sheet" && (
                <div
                  className={cn(
                    "sm:hidden mx-auto mb-2.5 h-1 w-10 rounded-full",
                    isDarkHeader ? "bg-white/25" : "bg-slate-200"
                  )}
                />
              )}

              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  {icon && <div className="shrink-0 mt-0.5">{icon}</div>}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {title && (
                        <DialogTitle
                          className={cn(
                            "text-sm sm:text-base font-extrabold leading-snug tracking-tight",
                            isDarkHeader ? "text-white" : "text-slate-900"
                          )}
                        >
                          {title}
                        </DialogTitle>
                      )}
                      {badge && <div className="shrink-0">{badge}</div>}
                    </div>
                    {description && (
                      <DialogDescription
                        className={cn(
                          "text-xs leading-relaxed",
                          isDarkHeader ? "text-slate-300" : "text-slate-500"
                        )}
                      >
                        {description}
                      </DialogDescription>
                    )}
                  </div>
                </div>

                {!hideCloseButton && (
                  <button
                    type="button"
                    onClick={() => onOpenChange(false)}
                    aria-label="Tutup modal"
                    className={cn(
                      "touch-press shrink-0 flex h-8 w-8 items-center justify-center rounded-xl transition-colors cursor-pointer",
                      isDarkHeader
                        ? "bg-white/15 text-white hover:bg-white/25 ring-1 ring-white/20"
                        : "bg-slate-100/80 text-slate-500 hover:bg-slate-200/80 hover:text-slate-900"
                    )}
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          )
        ) : (
          <div className="shrink-0" />
        )}

        {/* ZONE 2: SCROLLABLE BODY (minmax(0,1fr) menjamin scroll selalu aktif!) */}
        <div
          className={cn(
            "min-h-0 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch]",
            !noBodyPadding && "p-4 sm:p-5",
            !footer && "pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5",
            bodyClassName
          )}
        >
          {children}
        </div>

        {/* ZONE 3: STICKY FOOTER */}
        {footer ? (
          <div
            className={cn(
              "shrink-0 border-t border-slate-100 bg-slate-50/85 px-4 sm:px-5 py-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:pb-3.5",
              footerClassName
            )}
          >
            {footer}
          </div>
        ) : (
          <div className="shrink-0" />
        )}
      </DialogContent>
    </Dialog>
  );
}

export interface AppFormModalProps extends Omit<AppModalProps, "children"> {
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  children: React.ReactNode;
}

/**
 * AppFormModal — Varian AppModal khusus form dengan <form> membungkus Body + Sticky Footer,
 * sehingga tombol <Button type="submit"> di footer selalu bekerja & terlihat tanpa scroll!
 */
export function AppFormModal({
  open,
  onOpenChange,
  onSubmit,
  title,
  description,
  icon,
  badge,
  customHeader,
  footer,
  size = "md",
  variant = "light",
  mobileBehavior = "sheet",
  hideCloseButton = false,
  noBodyPadding = false,
  contentClassName,
  headerClassName,
  bodyClassName,
  footerClassName,
  testId,
  children,
}: AppFormModalProps) {
  const isDarkHeader = variant === "dark-header";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideCloseButton
        mobileBehavior={mobileBehavior}
        data-testid={testId}
        className={cn(
          "p-0 pb-0 sm:p-0 sm:pb-0 gap-0 overflow-hidden flex flex-col",
          SIZE_CLASSES[size],
          "border-slate-200/90 bg-white",
          contentClassName
        )}
      >
        <form
          onSubmit={onSubmit}
          className="grid grid-rows-[auto_minmax(0,1fr)_auto] min-h-0 flex-1 max-h-[92dvh] sm:max-h-[88dvh] w-full overflow-hidden"
        >
          {/* ZONE 1: STICKY HEADER */}
          {customHeader ? (
            <div className={cn("relative shrink-0", headerClassName)}>
              {customHeader}
              {!hideCloseButton && (
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label="Tutup modal"
                  className="touch-press absolute right-3 top-3 sm:right-4 sm:top-4 z-30 flex h-8 w-8 items-center justify-center rounded-xl bg-white/90 text-slate-500 hover:bg-slate-100 hover:text-slate-900 ring-1 ring-slate-200/80 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          ) : (
            <div
              className={cn(
                "relative shrink-0 px-4 sm:px-5 pt-3 sm:pt-4 pb-3 border-b",
                isDarkHeader
                  ? "bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white border-slate-800"
                  : "bg-white text-slate-900 border-slate-100",
                headerClassName
              )}
            >
              {mobileBehavior === "sheet" && (
                <div
                  className={cn(
                    "sm:hidden mx-auto mb-2.5 h-1 w-10 rounded-full",
                    isDarkHeader ? "bg-white/25" : "bg-slate-200"
                  )}
                />
              )}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  {icon && <div className="shrink-0 mt-0.5">{icon}</div>}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {title && (
                        <DialogTitle
                          className={cn(
                            "text-sm sm:text-base font-extrabold leading-snug tracking-tight",
                            isDarkHeader ? "text-white" : "text-slate-900"
                          )}
                        >
                          {title}
                        </DialogTitle>
                      )}
                      {badge && <div className="shrink-0">{badge}</div>}
                    </div>
                    {description && (
                      <DialogDescription
                        className={cn(
                          "text-xs leading-relaxed",
                          isDarkHeader ? "text-slate-300" : "text-slate-500"
                        )}
                      >
                        {description}
                      </DialogDescription>
                    )}
                  </div>
                </div>
                {!hideCloseButton && (
                  <button
                    type="button"
                    onClick={() => onOpenChange(false)}
                    aria-label="Tutup modal"
                    className={cn(
                      "touch-press shrink-0 flex h-8 w-8 items-center justify-center rounded-xl transition-colors cursor-pointer",
                      isDarkHeader
                        ? "bg-white/15 text-white hover:bg-white/25 ring-1 ring-white/20"
                        : "bg-slate-100/80 text-slate-500 hover:bg-slate-200/80 hover:text-slate-900"
                    )}
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ZONE 2: SCROLLABLE FORM BODY */}
          <div
            className={cn(
              "min-h-0 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch]",
              !noBodyPadding && "p-4 sm:p-5",
              !footer && "pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5",
              bodyClassName
            )}
          >
            {children}
          </div>

          {/* ZONE 3: STICKY FORM FOOTER */}
          {footer ? (
            <div
              className={cn(
                "shrink-0 border-t border-slate-100 bg-slate-50/85 px-4 sm:px-5 py-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:pb-3.5",
                footerClassName
              )}
            >
              {footer}
            </div>
          ) : (
            <div className="shrink-0" />
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
