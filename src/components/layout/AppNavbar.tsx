"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useBrand } from "@/context/BrandContext";
import {
  Store,
  ShoppingCart,
  UserCheck,
  Menu,
  Crown,
  Search,
  Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CashierShiftModal } from "@/components/pos/CashierShiftModal";
import { ProfileDropdown } from "@/components/layout/ProfileDropdown";
import { QuickNavPalette } from "@/components/layout/QuickNavPalette";

interface AppNavbarProps {
  onOpenDrawer?: () => void;
}

export function AppNavbar({ onOpenDrawer }: AppNavbarProps) {
  const {
    shopProfile,
    outlets,
    activeOutletId,
    setActiveOutletId,
    activeCashier,
    activeRole,
    activeTier,
    isTrialActive,
    trialDaysLeft,
    openUpgradeModal,
  } = useAuth();
  const activeOutlets = outlets.filter((o) => o.isActive !== false);
  const brand = useBrand();
  const pathname = usePathname();
  const [isShiftModalOpen, setIsShiftModalOpen] = useState(false);
  const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false);

  const isCashier = activeRole === "cashier";

  return (
    <>
      <header className="sticky top-0 z-40 flex h-13.5 sm:h-14 w-full items-center justify-between border-b border-slate-200 bg-white px-3 sm:px-5">
        {/* Left: Hamburger (Smartphone only — Tablet sudah punya rail kiri) + Brand */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          {onOpenDrawer && (
            <button
              type="button"
              onClick={onOpenDrawer}
              className="touch-press md:hidden flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 shrink-0"
              title="Menu"
              aria-label="Buka Menu"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}

          <Link
            href={isCashier ? "/pos" : "/dashboard"}
            className="flex items-center gap-2 font-bold text-slate-900 transition-opacity hover:opacity-90 min-w-0"
          >
            {shopProfile?.logoUrl || brand.logoUrl ? (
              <img
                src={shopProfile?.logoUrl || brand.logoUrl}
                alt={shopProfile?.shopName || brand.appName}
                className="h-8 w-8 rounded-xl object-contain bg-white border border-slate-200 p-0.5 shadow-2xs shrink-0"
              />
            ) : (
              <div
                className="flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-sm shrink-0"
                style={{
                  background: `linear-gradient(135deg, ${brand.primaryColor || "#059669"}, ${
                    brand.secondaryColor || "#14b8a6"
                  })`,
                }}
              >
                <Store className="h-4 w-4" />
              </div>
            )}
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[13px] sm:text-sm font-extrabold tracking-tight text-slate-900 truncate max-w-[155px] sm:max-w-[210px]">
                {shopProfile?.shopName || brand.appName}
              </span>
              {brand.mode !== "dedicated" && !brand.hidePlatformBranding && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    openUpgradeModal();
                  }}
                  className={`hidden sm:inline-flex touch-press items-center rounded-md px-2 py-0.5 text-[11px] font-semibold shrink-0 cursor-pointer ${
                    isTrialActive
                      ? "bg-amber-50 text-amber-900 border border-amber-200"
                      : activeTier === "basic"
                      ? "bg-slate-100 text-slate-700 border border-slate-200"
                      : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  }`}
                  title="Kelola Langganan"
                >
                  {isTrialActive
                    ? `Trial ${trialDaysLeft}h`
                    : activeTier === "basic"
                    ? "BASIC"
                    : activeTier.toUpperCase()}
                </button>
              )}
            </div>
          </Link>
        </div>

        {/* Center/Right: Multi-Outlet Switcher (muncul HANYA jika >= 2 cabang aktif) + Quick Search + Aksi Inti */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {!isCashier && activeOutlets.length >= 2 && (
            <div className="hidden md:inline-flex items-center gap-1.5 h-8.5 px-2 rounded-xl border border-slate-200 bg-slate-50 text-xs">
              <Building2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              <select
                value={activeOutletId}
                onChange={(e) => setActiveOutletId(e.target.value)}
                aria-label="Pilih Cabang Aktif"
                className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none max-w-[125px] truncate cursor-pointer"
              >
                <option value="default">Semua Cabang</option>
                {activeOutlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          {/* Quick Nav Search Trigger */}
          <button
            type="button"
            onClick={() => setIsQuickSearchOpen(true)}
            className="touch-press hidden md:inline-flex items-center gap-2 h-8.5 px-2.5 rounded-xl border border-slate-200 bg-slate-50/90 hover:bg-slate-100 text-xs text-slate-500 transition-colors cursor-pointer"
            title="Cari menu cepat (Ctrl+K)"
          >
            <Search className="h-3.5 w-3.5 text-slate-400" />
            <span className="hidden lg:inline">Cari menu...</span>
            <kbd className="hidden xl:inline-block rounded bg-white px-1.5 py-0.5 text-[11px] font-mono text-slate-400 border border-slate-200">
              Ctrl K
            </kbd>
          </button>

          {/* Upgrade PRO (hanya saat basic / trial, desktop lebar) */}
          {!isCashier &&
            (isTrialActive || activeTier === "basic") &&
            brand.mode !== "dedicated" &&
            !brand.hidePlatformBranding && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={openUpgradeModal}
                className="hidden xl:inline-flex touch-press gap-1 text-xs font-extrabold h-8.5 px-2.5 bg-amber-50 border-amber-300 text-amber-950 hover:bg-amber-100 rounded-xl"
              >
                <Crown className="h-3.5 w-3.5 text-amber-600" />
                <span>PRO</span>
              </Button>
            )}

          {/* Shift / Role Switch */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsShiftModalOpen(true)}
            className={`touch-press gap-1.5 text-[11px] sm:text-xs font-bold h-8.5 px-2.5 rounded-xl ${
              isCashier
                ? "bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100"
                : "bg-emerald-50/80 text-emerald-900 border-emerald-200 hover:bg-emerald-100"
            }`}
          >
            <UserCheck className={`h-3.5 w-3.5 ${isCashier ? "text-amber-600" : "text-emerald-600"}`} />
            <span className="max-w-[90px] sm:max-w-[110px] truncate">
              {isCashier ? activeCashier?.name || "Kasir" : "Owner"}
            </span>
          </Button>

          {/* Desktop Quick Open Kasir */}
          {pathname !== "/pos" && (
            <Link href="/pos" className="hidden xl:inline-flex">
              <Button
                size="sm"
                variant="default"
                className="touch-press items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 font-bold h-8.5 px-3 text-xs shadow-xs rounded-xl"
              >
                <ShoppingCart className="h-3.5 w-3.5" />
                <span>Kasir</span>
              </Button>
            </Link>
          )}

          {/* Profile Dropdown */}
          <div className="flex items-center border-l border-slate-200 pl-1.5 sm:pl-2">
            <ProfileDropdown />
          </div>
        </div>
      </header>

      <CashierShiftModal
        isOpen={isShiftModalOpen}
        onClose={() => setIsShiftModalOpen(false)}
      />

      <QuickNavPalette
        open={isQuickSearchOpen}
        onOpenChange={setIsQuickSearchOpen}
      />
    </>
  );
}
