"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useConfirm } from "@/context/ConfirmContext";
import {
  UserCheck,
  Lock,
  Unlock,
  Crown,
  Sparkles,
  PanelLeftOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { checkRouteAccess } from "@/lib/routePermissions";
import { INDUSTRY_METADATA } from "@/data/subscriptionPlans";
import { INDUSTRY_NAV_CONFIG, NAV_ITEM_REGISTRY } from "@/lib/industryConfig";
import { TrialCountdownBanner } from "@/components/common/TrialCountdownBanner";

interface AppSidebarProps {
  onOpenDrawer?: () => void;
}

export function AppSidebar({ onOpenDrawer }: AppSidebarProps) {
  const pathname = usePathname();
  const confirmAction = useConfirm();
  const {
    shopProfile,
    activeRole,
    activeCashier,
    activeIndustry,
    activeTier,
    isTrialActive,
    trialDaysLeft,
    subscription,
    isAnonymousCashier,
    switchRoleToOwner,
    signOut,
  } = useAuth();

  const isCashier = activeRole === "cashier";
  const currentIndustry = INDUSTRY_METADATA[activeIndustry] || INDUSTRY_METADATA.fnb;
  const navSections = INDUSTRY_NAV_CONFIG[activeIndustry] || INDUSTRY_NAV_CONFIG.universal;

  // Flat list of visible nav items for the Tablet Touch Icon Rail (md..xl)
  const flatVisibleItems = navSections.flatMap((section) =>
    section.items
      .map((key) => NAV_ITEM_REGISTRY[key])
      .filter((item) => item && item.roles.includes(activeRole || "owner"))
  );

  return (
    <>
      {/* ================================================================
       * TABLET TOUCH ICON RAIL (md: 768px — xl: 1279px)
       * Menghemat 180px ruang horizontal tablet agar POS & Tabel lega!
       * ================================================================ */}
      <aside className="hidden md:flex xl:hidden w-[78px] shrink-0 border-r border-slate-200/80 bg-white sticky top-14 sm:top-16 h-[calc(100dvh-4rem)] flex-col items-center py-3 px-1.5 justify-between z-30">
        <div className="flex flex-col items-center w-full gap-1.5 overflow-y-auto no-scrollbar pb-2">
          {/* Expand Full Menu Trigger */}
          {onOpenDrawer && (
            <button
              type="button"
              onClick={onOpenDrawer}
              title="Buka Menu Lengkap"
              className="touch-press mb-1 flex flex-col items-center justify-center w-14 h-11 rounded-2xl bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 transition-colors shrink-0"
            >
              <PanelLeftOpen className="h-4 w-4" />
              <span className="text-[9px] font-bold mt-0.5">Menu</span>
            </button>
          )}

          {flatVisibleItems.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));
            const Icon = item.icon;
            const access = checkRouteAccess({
              pathname: item.href,
              role: activeRole,
              tier: activeTier,
              industry: activeIndustry,
              isTrial: isTrialActive,
            });
            const isLocked = !access.allowed;
            // Label singkat 1 kata untuk rail tablet
            const shortLabel = item.title
              .replace("Mesin Kasir (POS)", "Kasir")
              .replace("Produk & Stok", "Produk")
              .replace("Laporan Laba/Rugi", "Laporan")
              .replace("Pengeluaran Toko", "Biaya")
              .replace("Pelanggan & Kasbon", "Kasbon")
              .replace("Pengaturan Toko", "Setting")
              .replace("Kalkulator HPP", "HPP")
              .replace("Akademi & Simulator", "Akademi")
              .replace("Stok Bahan Baku", "Bahan")
              .replace("Antrean Pesanan", "Pesanan")
              .replace("Manajemen Meja", "Meja")
              .replace("Antrian Barista", "Barista")
              .replace("Loyalty & Stamp", "Loyalty")
              .replace("Antrean Laundry", "Laundry")
              .replace("Timbangan Kiloan", "Timbang")
              .replace("Antar Jemput", "Kurir")
              .replace("Jadwal Booking", "Jadwal")
              .replace("Manajemen Kapster", "Kapster")
              .replace("Katalog Servis", "Servis")
              .replace("Purchase Orders", "PO")
              .replace("Barcode Scanner", "Scan")
              .split(" ")[0];

            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.title}
                className={cn(
                  "touch-press relative flex flex-col items-center justify-center w-15 min-h-[52px] py-1.5 px-1 rounded-2xl transition-all shrink-0",
                  isActive
                    ? "bg-emerald-50 text-emerald-700 font-extrabold ring-1 ring-emerald-200 shadow-2xs"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                )}
              >
                <Icon
                  className={cn(
                    "h-5 w-5",
                    isActive ? "text-emerald-600 stroke-[2.4]" : "text-slate-500"
                  )}
                />
                <span className="text-[9.5px] mt-1 leading-none truncate max-w-[58px]">
                  {shortLabel}
                </span>
                {isLocked && (
                  <span className="absolute top-1 right-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                    <Lock className="h-2 w-2" />
                  </span>
                )}
              </Link>
            );
          })}
        </div>

        {/* Tablet Rail Bottom Status Pill */}
        <div className="pt-2 border-t border-slate-100 w-full flex flex-col items-center shrink-0">
          <Link
            href={isCashier ? "/pos" : "/upgrade"}
            title={isTrialActive ? `Trial ${trialDaysLeft} Hari` : activeTier.toUpperCase()}
            className="touch-press flex flex-col items-center justify-center w-14 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900"
          >
            <Crown className="h-4 w-4 text-amber-600" />
            <span className="text-[8.5px] font-black uppercase mt-0.5">
              {isTrialActive ? `${trialDaysLeft}h` : activeTier}
            </span>
          </Link>
        </div>
      </aside>

      {/* ================================================================
       * FULL DESKTOP SIDEBAR (xl: >= 1280px)
       * ================================================================ */}
      <aside className="w-64 shrink-0 border-r border-slate-200/80 bg-white sticky top-16 h-[calc(100dvh-4rem)] p-4 flex-col justify-between hidden xl:flex">
        <div className="space-y-1 flex flex-col min-h-0 flex-1">
          {/* Industry & Role Indicator Header */}
          <div className="flex items-center justify-between px-3 mb-3 shrink-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs">{currentIndustry.icon}</span>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 truncate max-w-[120px]">
                {currentIndustry.shortName}
              </p>
            </div>

            {isCashier ? (
              <span className="text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Kasir
              </span>
            ) : (
              <span
                className={cn(
                  "text-[9px] font-black uppercase px-2 py-0.5 rounded-full border flex items-center gap-1",
                  activeTier === "pro" || isTrialActive
                    ? "bg-amber-50 text-amber-900 border-amber-300"
                    : "bg-slate-100 text-slate-700 border-slate-200"
                )}
              >
                {isTrialActive ? "TRIAL" : activeTier.toUpperCase()}
              </span>
            )}
          </div>

          {/* Navigation List with Smart Feature Gating */}
          <div className="flex-1 min-h-0 overflow-y-auto pr-1 -mr-1 space-y-4">
            {navSections.map((section) => {
              const visibleItems = section.items
                .map((key) => NAV_ITEM_REGISTRY[key])
                .filter((item) => item && item.roles.includes(activeRole || "owner"));

              if (visibleItems.length === 0) return null;

              return (
                <div key={section.section} className="space-y-1">
                  <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    {section.section}
                  </p>
                  {visibleItems.map((item) => {
                    const isActive =
                      pathname === item.href ||
                      (item.href !== "/dashboard" && pathname.startsWith(item.href));
                    const Icon = item.icon;

                    const access = checkRouteAccess({
                      pathname: item.href,
                      role: activeRole,
                      tier: activeTier,
                      industry: activeIndustry,
                      isTrial: isTrialActive,
                    });

                    const isLocked = !access.allowed;

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          "flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all group",
                          isActive
                            ? "bg-emerald-50 text-emerald-700 font-semibold shadow-xs"
                            : isLocked
                            ? "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <Icon
                            className={cn(
                              "h-5 w-5 transition-colors",
                              isActive
                                ? "text-emerald-600"
                                : isLocked
                                ? "text-slate-400 group-hover:text-amber-600"
                                : "text-slate-400 group-hover:text-slate-600"
                            )}
                          />
                          <span className="text-xs">{item.title}</span>
                        </div>

                        {isLocked ? (
                          <div className="flex items-center gap-1 bg-amber-100/70 text-amber-800 text-[9px] font-black px-1.5 py-0.5 rounded-md border border-amber-200/60">
                            <Lock className="h-2.5 w-2.5" />
                            <span>PRO</span>
                          </div>
                        ) : (
                          item.badge && (
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                                isActive
                                  ? "bg-emerald-600 text-white"
                                  : "bg-emerald-100 text-emerald-800"
                              )}
                            >
                              {item.badge}
                            </span>
                          )
                        )}
                      </Link>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Mode & Status Kasir / Trial Countdown / Upgrade Promo */}
        <div className="pt-3 shrink-0">
          {isCashier ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-amber-950">
                <UserCheck className="h-4 w-4 text-amber-600" />
                <span>Shift: {activeCashier?.name || "Kasir Aktif"}</span>
              </div>
              <p className="text-[11px] text-amber-800 leading-tight">
                Menu laporan keuangan dan HPP dibatasi demi keamanan toko.
              </p>
              {!isAnonymousCashier ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    if (shopProfile?.ownerPin && shopProfile.ownerPin.trim().length > 0) {
                      const pin = window.prompt(
                        "Masukkan PIN Pemilik (4–6 digit) untuk kembali ke Mode Owner:"
                      );
                      if (!pin) return;
                      const res = await switchRoleToOwner(pin);
                      if (res.success) {
                        toast.info("Beralih ke Mode Pemilik Toko (Full Access).");
                      } else {
                        toast.error(res.message || "PIN Pemilik salah.");
                      }
                      return;
                    }
                    const ok = await confirmAction({
                      title: "Kembali ke Mode Pemilik?",
                      description:
                        "Anda akan beralih dari mode shift kasir ke akses penuh Pemilik Toko.",
                      variant: "warning",
                      confirmText: "Ya, Masuk Mode Owner",
                    });
                    if (ok) {
                      const res = await switchRoleToOwner();
                      if (res.success) {
                        toast.info("Beralih ke Mode Pemilik Toko (Full Access).");
                      } else {
                        toast.error(res.message || "Gagal beralih ke Mode Owner.");
                      }
                    }
                  }}
                  className="w-full h-8 text-[11px] font-bold border-amber-300 bg-white hover:bg-amber-100 text-amber-950 gap-1.5"
                >
                  <Unlock className="h-3 w-3 text-amber-600" />
                  <span>Masuk Mode Owner</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    await signOut();
                    toast.info("Berhasil keluar dari sesi kasir.");
                  }}
                  className="w-full h-8 text-[11px] font-bold border-rose-300 bg-white hover:bg-rose-50 text-rose-700 gap-1.5"
                >
                  <Lock className="h-3 w-3 text-rose-500" />
                  <span>Akhiri Shift Kasir</span>
                </Button>
              )}
            </div>
          ) : isTrialActive ? (
            <TrialCountdownBanner
              daysLeft={trialDaysLeft}
              industryName={currentIndustry.shortName}
            />
          ) : subscription?.status === "expired" ? (
            <TrialCountdownBanner
              daysLeft={0}
              isExpired
              industryName={currentIndustry.shortName}
            />
          ) : activeTier === "basic" ? (
            <div className="rounded-2xl border border-amber-300/80 bg-gradient-to-br from-amber-500/10 to-orange-500/10 p-3.5 text-xs space-y-2">
              <div className="flex items-center gap-1.5 font-black text-amber-950 text-[11px]">
                <Crown className="h-3.5 w-3.5 text-amber-600" />
                <span>Paket {currentIndustry.shortName} Basic</span>
              </div>
              <p className="text-[10.5px] text-slate-600 leading-tight">
                Upgrade ke PRO untuk fitur lengkap & otomatisasi bisnis Anda.
              </p>
              <Link href="/upgrade" className="block">
                <Button
                  size="sm"
                  className="w-full h-7 text-[10.5px] font-black bg-amber-600 hover:bg-amber-700 text-white shadow-xs"
                >
                  Upgrade ke PRO →
                </Button>
              </Link>
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50/50 to-teal-50/50 p-4 text-xs">
              <div className="flex items-center gap-2 font-bold text-emerald-900 mb-1">
                <Sparkles className="h-4 w-4 text-emerald-600" />
                <span>Mode Pemilik ({activeTier.toUpperCase()})</span>
              </div>
              <p className="text-slate-600 leading-relaxed text-[11px]">
                Akses penuh ke seluruh modul {currentIndustry.shortName}, kalkulator HPP, pengeluaran, dan manajemen kasir.
              </p>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
