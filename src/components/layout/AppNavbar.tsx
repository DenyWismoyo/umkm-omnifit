"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useBrand } from "@/context/BrandContext";
import {
  Store,
  ShoppingCart,
  LogOut,
  User,
  Settings,
  UserCheck,
  Menu,
  Crown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CashierShiftModal } from "@/components/pos/CashierShiftModal";
import { ProfileDropdown } from "@/components/layout/ProfileDropdown";
import { toast } from "sonner";

interface AppNavbarProps {
  onOpenDrawer?: () => void;
}

export function AppNavbar({ onOpenDrawer }: AppNavbarProps) {
  const {
    user,
    shopProfile,
    activeCashier,
    activeRole,
    activeTier,
    signOut,
    isTrialActive,
    trialDaysLeft,
    openUpgradeModal,
  } = useAuth();
  const brand = useBrand();
  const router = useRouter();
  const pathname = usePathname();
  const [isShiftModalOpen, setIsShiftModalOpen] = useState(false);

  const handleSignOut = async () => {
    try {
      await signOut();
      toast.success("Berhasil keluar dari akun.");
      router.replace("/login");
    } catch (error) {
      toast.error("Gagal logout. Silakan coba lagi.");
    }
  };

  const isCashier = activeRole === "cashier";

  return (
    <>
      <header className="sticky top-0 z-40 flex h-14 sm:h-15 w-full items-center justify-between border-b border-slate-200/75 bg-white/95 px-3 sm:px-5 backdrop-blur-md">
        {/* Left: Hamburger (Mobile) + Brand & Store Name */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {/* Hamburger Trigger for Mobile & Tablet */}
          {onOpenDrawer && (
            <button
              type="button"
              onClick={onOpenDrawer}
              className="touch-press xl:hidden flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 shrink-0"
              title="Buka Menu Lengkap"
              aria-label="Buka Menu Lengkap"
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
                className="h-8 w-8 sm:h-10 sm:w-10 rounded-xl object-contain bg-white border border-slate-200 p-0.5 shadow-2xs shrink-0"
              />
            ) : (
              <div
                className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-xl text-white shadow-sm shrink-0"
                style={{
                  background: `linear-gradient(135deg, ${brand.primaryColor || "#059669"}, ${
                    brand.secondaryColor || "#14b8a6"
                  })`,
                }}
              >
                <Store className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 leading-tight">
                <span className="text-[13px] sm:text-sm font-extrabold tracking-tight text-slate-900 truncate max-w-[165px] sm:max-w-[220px]">
                  {shopProfile?.shopName || brand.appName}
                </span>
                {brand.mode !== "dedicated" && !brand.hidePlatformBranding && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      openUpgradeModal();
                    }}
                    className={`hidden sm:inline-flex touch-press items-center rounded-full px-1.5 py-0.2 text-[10px] font-bold shrink-0 ${
                      isTrialActive
                        ? "bg-amber-100 text-amber-900 border border-amber-300"
                        : activeTier === "basic"
                        ? "bg-slate-100 text-slate-700 border border-slate-300"
                        : "bg-emerald-100 text-emerald-800 border border-emerald-300"
                    }`}
                    title="Klik untuk Kelola Langganan"
                  >
                    {isTrialActive
                      ? `Trial ${trialDaysLeft}h`
                      : activeTier === "basic"
                      ? "BASIC"
                      : activeTier.toUpperCase()}
                  </button>
                )}
              </div>
              <p className="hidden sm:block text-xs text-slate-500 truncate">
                {shopProfile?.ownerName || user?.displayName || "Pemilik Toko"}
              </p>
            </div>
          </Link>
        </div>

        {/* Right Action Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Upgrade PRO Button (hanya di desktop lebar xl+; tablet sudah punya di rail kiri) */}
          {!isCashier && brand.mode !== "dedicated" && !brand.hidePlatformBranding && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openUpgradeModal}
              className="hidden xl:inline-flex touch-press gap-1 text-xs font-black h-9 px-3 bg-gradient-to-r from-amber-50 to-orange-50 border-amber-300 text-amber-950 hover:bg-amber-100 shadow-2xs rounded-xl"
            >
              <Crown className="h-3.5 w-3.5 text-amber-600" />
              <span>Upgrade PRO</span>
            </Button>
          )}

          {/* Shift / Cashier Quick Switch Button */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsShiftModalOpen(true)}
            className={`touch-press gap-1.5 text-[11px] sm:text-xs font-bold h-8.5 sm:h-9 px-2.5 sm:px-3 rounded-xl ${
              isCashier
                ? "bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100"
                : "bg-emerald-50/80 text-emerald-900 border-emerald-200 hover:bg-emerald-100"
            }`}
          >
            <UserCheck className={`h-3.5 w-3.5 ${isCashier ? "text-amber-600" : "text-emerald-600"}`} />
            <span className="hidden sm:inline max-w-[120px] truncate">
              {isCashier ? activeCashier?.name || "Kasir" : "Owner"}
            </span>
            <span className="sm:hidden text-[11px]">
              {isCashier ? "Kasir" : "Owner"}
            </span>
          </Button>

          {/* Desktop POS Quick Open (xl+; tablet & HP sudah ada di sidebar/bottom nav) */}
          {pathname !== "/pos" && (
            <Link href="/pos" className="hidden xl:inline-flex">
              <Button
                size="sm"
                variant="default"
                className="touch-press items-center gap-2 bg-emerald-600 hover:bg-emerald-700 font-bold h-9 text-xs shadow-xs rounded-xl"
              >
                <ShoppingCart className="h-4 w-4" />
                <span>Buka Kasir POS</span>
              </Button>
            </Link>
          )}

          {/* Desktop Settings Link */}
          {!isCashier && (
            <Link href="/settings" className="hidden sm:inline-flex">
              <Button variant="ghost" size="iconSm" title="Pengaturan Toko" className="touch-press">
                <Settings className="h-4 w-4 text-slate-600" />
              </Button>
            </Link>
          )}

          {/* Interactive Profile Dropdown (Top-Right) */}
          <div className="flex items-center border-l border-slate-200 pl-1.5 sm:pl-2.5">
            <ProfileDropdown />
          </div>
        </div>
      </header>

      {/* MODAL GANTI SHIFT KASIR */}
      <CashierShiftModal
        isOpen={isShiftModalOpen}
        onClose={() => setIsShiftModalOpen(false)}
      />
    </>
  );
}
