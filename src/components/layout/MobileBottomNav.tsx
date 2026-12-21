"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  LayoutDashboard,
  ShoppingCart,
  BarChart3,
  Package,
  Menu,
  Lock,
  BellRing,
  Calendar,
  PackageCheck,
  Users,
  QrCode,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { checkRouteAccess } from "@/lib/routePermissions";

interface MobileBottomNavProps {
  onOpenMenu: () => void;
}

export function MobileBottomNav({ onOpenMenu }: MobileBottomNavProps) {
  const pathname = usePathname();
  const { activeRole, activeTier, activeIndustry, isTrialActive } = useAuth();

  const getDynamicNavTabs = (): Array<{
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    isPrimary?: boolean;
  }> => {
    const posTab = { href: "/pos", label: "Kasir", icon: ShoppingCart, isPrimary: true };
    const productsTab = { href: "/products", label: "Produk", icon: Package };
    const debtsTab = { href: "/debts", label: "Kasbon", icon: Users };

    // Operasional harian sesuai industri
    let opsTab = { href: "/orders", label: "Pesanan", icon: BellRing };
    if (activeIndustry === "laundry") {
      opsTab = { href: "/laundry-queue", label: "Antrean", icon: BellRing };
    } else if (activeIndustry === "salon") {
      opsTab = { href: "/appointments", label: "Jadwal", icon: Calendar };
    } else if (activeIndustry === "retail") {
      opsTab = { href: "/barcode-scanner", label: "Scan", icon: PackageCheck };
    } else if (activeIndustry === "coffeeshop") {
      opsTab = { href: "/barista-queue", label: "Barista", icon: BellRing };
    } else if (activeIndustry === "fnb") {
      opsTab = { href: "/tables", label: "Meja", icon: QrCode };
    }

    // Mode Kasir: 100% tab yang benar-benar bisa diakses kasir (tanpa gembok /dashboard & /reports)
    if (activeRole === "cashier") {
      return [posTab, opsTab, productsTab, debtsTab];
    }

    // Mode Owner / Supervisor
    const homeTab = { href: "/dashboard", label: "Beranda", icon: LayoutDashboard };
    const fourthTab =
      activeRole === "supervisor"
        ? opsTab
        : activeIndustry === "fnb" || activeIndustry === "universal"
        ? { href: "/reports", label: "Laporan", icon: BarChart3 }
        : opsTab;

    return [homeTab, productsTab, posTab, fourthTab];
  };

  const NAV_TABS = getDynamicNavTabs();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-2xl border-t border-slate-200/70 md:hidden shadow-[0_-4px_20px_rgba(15,23,42,0.05)] pb-[env(safe-area-inset-bottom)]">
      <div className="grid grid-cols-5 items-center h-[58px] px-1.5 max-w-md mx-auto">
        {NAV_TABS.map((item) => {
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
                "touch-press flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl transition-all relative",
                isActive
                  ? "text-emerald-700 font-extrabold"
                  : isLocked
                  ? "text-slate-400"
                  : "text-slate-500 hover:text-slate-800"
              )}
            >
              <div
                className={cn(
                  "relative flex items-center justify-center h-7 w-11 rounded-full transition-all",
                  item.isPrimary
                    ? isActive
                      ? "bg-emerald-600 text-white shadow-sm shadow-emerald-600/30"
                      : "bg-emerald-50 text-emerald-700"
                    : isActive
                    ? "bg-emerald-50 text-emerald-700"
                    : "text-slate-500"
                )}
              >
                <Icon
                  className={cn(
                    "h-[18px] w-[18px] transition-transform",
                    isActive ? "stroke-[2.4]" : "stroke-[2]"
                  )}
                />
                {isLocked && (
                  <span className="absolute -top-0.5 right-0.5 h-3.5 w-3.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 flex items-center justify-center">
                    <Lock className="h-2 w-2" />
                  </span>
                )}
              </div>
              <span
                className={cn(
                  "text-[10px] leading-none tracking-tight",
                  isActive ? "font-extrabold text-emerald-700" : "font-semibold"
                )}
              >
                {item.label}
              </span>
            </Link>
          );
        })}

        {/* Tab 5: Menu Lengkap (Drawer) */}
        <button
          type="button"
          onClick={onOpenMenu}
          className="touch-press flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl text-slate-500 hover:text-slate-800 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-center h-7 w-11 rounded-full">
            <Menu className="h-[18px] w-[18px] stroke-[2]" />
          </div>
          <span className="text-[10px] font-semibold leading-none tracking-tight">Menu</span>
        </button>
      </div>
    </nav>
  );
}
