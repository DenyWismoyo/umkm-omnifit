"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useConfirm } from "@/context/ConfirmContext";
import { useOverlayBackGuard } from "@/hooks/useOverlayBackGuard";
import {
  LayoutDashboard,
  ShoppingCart,
  PackageCheck,
  TrendingDown,
  Users,
  FileBarChart2,
  Settings,
  Store,
  Calculator,
  LogOut,
  X,
  GraduationCap,
  ChevronRight,
  Unlock,
  Download,
  Crown,
  Boxes,
  BellRing,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { usePwaInstall } from "@/components/common/PwaInstallPrompt";
import { checkRouteAccess } from "@/lib/routePermissions";
import { INDUSTRY_METADATA } from "@/data/subscriptionPlans";
import { INDUSTRY_NAV_CONFIG, NAV_ITEM_REGISTRY } from "@/lib/industryConfig";

interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenShiftModal?: () => void;
}

export function MobileDrawer({
  isOpen,
  onClose,
  onOpenShiftModal,
}: MobileDrawerProps) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    shopProfile,
    activeRole,
    activeCashier,
    activeIndustry,
    activeTier,
    isAnonymousCashier,
    switchRoleToOwner,
    signOut,
    isTrialActive,
    trialDaysLeft,
  } = useAuth();
  const { promptInstall } = usePwaInstall();
  const confirmAction = useConfirm();
  const touchStartXRef = useRef<number | null>(null);

  // Back / Swipe-Back + Escape + Lock body scroll saat drawer terbuka
  useOverlayBackGuard(isOpen, onClose, {
    lockBodyScroll: true,
    closeOnEscape: true,
  });

  const isCashier = activeRole === "cashier";
  const currentIndustry = INDUSTRY_METADATA[activeIndustry] || INDUSTRY_METADATA.fnb;
  const navSections = INDUSTRY_NAV_CONFIG[activeIndustry] || INDUSTRY_NAV_CONFIG.universal;

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const deltaX = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    // Gesture geser ke kiri minimal 60px -> tutup drawer dengan mulus
    if (deltaX < -60) {
      onClose();
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      toast.success("Berhasil logout.");
      onClose();
      router.replace("/login");
    } catch {
      toast.error("Gagal logout.");
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 xl:hidden flex animate-in fade-in duration-200">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Content */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative w-[85vw] max-w-xs bg-white h-dvh shadow-2xl flex flex-col z-10 animate-in slide-in-from-left duration-250 pb-[env(safe-area-inset-bottom)]"
      >
        {/* Drawer Header with Shop & User Profile */}
        <div className="p-4 bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 text-white space-y-3 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-bold">
                <Store className="h-5 w-5" />
              </div>
              <div className="min-w-0 leading-tight">
                <h3 className="text-xs font-black text-white truncate">
                  {shopProfile?.shopName || "POS UMKM"}
                </h3>
                <p className="text-[10px] text-slate-300 truncate">
                  {shopProfile?.ownerName || user?.displayName || "Pemilik Toko"}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="touch-press h-8 w-8 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Role & Industry Status Pill */}
          <div className="flex items-center justify-between bg-white/10 rounded-xl p-2 text-xs">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-xs">{currentIndustry.icon}</span>
              <span className="text-[10.5px] font-semibold text-slate-200 truncate">
                {isCashier
                  ? `Kasir: ${activeCashier?.name || "Aktif"}`
                  : `${currentIndustry.shortName} • ${activeTier.toUpperCase()}`}
              </span>
            </div>
            {onOpenShiftModal && isCashier && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenShiftModal();
                }}
                className="touch-press text-[10px] font-bold text-emerald-400 hover:underline shrink-0"
              >
                Shift
              </button>
            )}
          </div>

          {/* PRO / Trial Upgrade Banner */}
          {!isCashier && (
            <Link
              href="/upgrade"
              onClick={onClose}
              className="touch-press bg-gradient-to-r from-amber-500/20 to-emerald-500/20 border border-amber-400/40 rounded-xl p-2 flex items-center justify-between cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Crown className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <div className="leading-tight text-left">
                  <span className="text-[11px] font-black text-amber-300 block">
                    {isTrialActive
                      ? `Trial: ${trialDaysLeft} Hari Lagi`
                      : activeTier === "basic"
                      ? "Paket Basic (Upgrade ke PRO)"
                      : "Status: Akun PRO Aktif"}
                  </span>
                  <span className="text-[9px] text-slate-300">
                    {activeTier === "basic"
                      ? "Buka akses HPP & Laporan"
                      : isTrialActive
                      ? "Ketuk untuk langganan tanpa batas"
                      : "Semua fitur aktif"}
                  </span>
                </div>
              </div>
              <ChevronRight className="h-3.5 w-3.5 text-amber-400" />
            </Link>
          )}
        </div>

        {/* Drawer Scrollable Navigation Links */}
        <div className="flex-1 overflow-y-auto p-3 space-y-4 no-scrollbar">
          {navSections.map((section, sIdx) => {
            const visibleItems = section.items
              .map((key) => NAV_ITEM_REGISTRY[key])
              .filter(
                (item) =>
                  item && item.roles.includes(activeRole || "owner")
              );

            if (visibleItems.length === 0) return null;

            return (
              <div key={sIdx} className="space-y-1">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400 px-3">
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
                      onClick={onClose}
                      className={cn(
                        "touch-press flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold transition-all",
                        isActive
                          ? "bg-emerald-50 text-emerald-800 font-bold border border-emerald-200/80 shadow-2xs"
                          : isLocked
                          ? "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                          : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon
                          className={cn(
                            "h-4 w-4",
                            isActive
                              ? "text-emerald-600 stroke-[2.5]"
                              : isLocked
                              ? "text-slate-400 group-hover:text-amber-600"
                              : "text-slate-400"
                          )}
                        />
                        <span>{item.title}</span>
                      </div>

                      {isLocked ? (
                        <div className="flex items-center gap-1 bg-amber-100/80 text-amber-800 text-[9px] font-black px-1.5 py-0.5 rounded-md border border-amber-200">
                          <Lock className="h-2.5 w-2.5" />
                          <span>PRO</span>
                        </div>
                      ) : (
                        item.badge && (
                          <span
                            className="rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase bg-emerald-100 text-emerald-800"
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

          {/* Switch to Owner mode button ONLY for non-anonymous owner device */}
          {isCashier && !isAnonymousCashier && (
            <div className="p-3 rounded-2xl border border-amber-200 bg-amber-50/70 text-xs space-y-2">
              <span className="font-extrabold text-amber-950 block text-[11px]">
                Akses Dibatasi (Shift Kasir)
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={async () => {
                  if (shopProfile?.ownerPin && shopProfile.ownerPin.trim().length > 0) {
                    const pin = window.prompt(
                      "Masukkan PIN Pemilik (4–6 digit) untuk kembali ke Mode Owner:"
                    );
                    if (!pin) return;
                    const res = await switchRoleToOwner(pin);
                    if (res.success) {
                      onClose();
                      toast.info("Beralih ke Mode Pemilik Toko (Full Access).");
                    } else {
                      toast.error(res.message || "PIN Pemilik salah.");
                    }
                    return;
                  }
                  const ok = await confirmAction({
                    title: "Kembali ke Mode Pemilik?",
                    description:
                      "Anda akan beralih dari mode shift kasir ke akses penuh Pemilik Toko (laporan, HPP, dan pengaturan).",
                    variant: "warning",
                    confirmText: "Ya, Masuk Mode Owner",
                  });
                  if (ok) {
                    const res = await switchRoleToOwner();
                    if (res.success) {
                      onClose();
                      toast.info("Beralih ke Mode Pemilik Toko (Full Access).");
                    } else {
                      toast.error(res.message || "Gagal beralih ke Mode Owner.");
                    }
                  }
                }}
                className="touch-press w-full h-8 text-[11px] font-bold border-amber-300 bg-white text-amber-950 gap-1.5"
              >
                <Unlock className="h-3 w-3 text-amber-600" />
                <span>Masuk Mode Owner</span>
              </Button>
            </div>
          )}
        </div>

        {/* Drawer Footer with Install App & Logout */}
        <div className="p-3 border-t border-slate-100 bg-slate-50/80 shrink-0 space-y-1">
          {/* PWA Install Button */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              onClose();
              promptInstall();
            }}
            className="touch-press w-full h-9 justify-start text-emerald-800 bg-emerald-50/80 hover:bg-emerald-100 border-emerald-200 text-xs font-bold gap-2 px-3 rounded-xl"
          >
            <Download className="h-4 w-4 text-emerald-600" />
            <span>Install Aplikasi (PWA)</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleSignOut}
            className="touch-press w-full h-9 justify-start text-rose-600 hover:bg-rose-50 hover:text-rose-700 text-xs font-bold gap-2 px-3 rounded-xl"
          >
            <LogOut className="h-4 w-4" />
            <span>Keluar dari Akun</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
