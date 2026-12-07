"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { AppNavbar } from "./AppNavbar";
import { AppSidebar } from "./AppSidebar";
import { MobileBottomNav } from "./MobileBottomNav";
import { MobileDrawer } from "./MobileDrawer";
import { CashierShiftModal } from "@/components/pos/CashierShiftModal";
import { NetworkStatusBanner } from "@/components/common/NetworkStatusBanner";
import { initBluetoothAutoReconnectOnce } from "@/lib/bluetoothPrinter";
import { Loader2 } from "lucide-react";

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, shopProfile } = useAuth();
  const router = useRouter();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isShiftModalOpen, setIsShiftModalOpen] = useState(false);

  // Sinkronkan preferensi ukuran font UI kustom milik toko
  useEffect(() => {
    if (typeof document === "undefined") return;
    const scale = shopProfile?.posConfig?.uiFontScale;
    if (scale && scale !== "normal") {
      document.documentElement.setAttribute("data-font-scale", scale);
    } else {
      document.documentElement.removeAttribute("data-font-scale");
    }
  }, [shopProfile?.posConfig?.uiFontScale]);

  // Auto-reconnect diam-diam ke printer thermal Bluetooth terakhir (jika pernah dipasangkan)
  useEffect(() => {
    initBluetoothAutoReconnectOnce();
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="flex h-dvh w-full flex-col items-center justify-center bg-slate-50">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-600/10 text-emerald-600 mb-4 animate-pulse">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
        <p className="text-sm font-semibold text-slate-700">
          Memuat Data Usaha Anda...
        </p>
        <p className="text-xs text-slate-400 mt-1">
          Menghubungkan ke Firebase & Menyiapkan Ruang Data
        </p>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-dvh flex flex-col bg-slate-50 text-slate-900">
      {/* Offline / Reconnected Network Indicator */}
      <NetworkStatusBanner />

      {/* Top Navbar with Mobile Hamburger Trigger */}
      <AppNavbar onOpenDrawer={() => setIsDrawerOpen(true)} />

      {/* Main Content Area */}
      <div className="flex flex-1 min-w-0">
        <AppSidebar onOpenDrawer={() => setIsDrawerOpen(true)} />
        <main className="flex-1 min-w-0 p-2.5 sm:p-4 md:p-5 xl:p-7 pb-24 sm:pb-26 md:pb-6 overflow-x-clip max-w-7xl mx-auto w-full">
          {children}
        </main>
      </div>

      {/* Mobile-First Spacious Bottom Navigation (5 Primary Tabs) */}
      <MobileBottomNav onOpenMenu={() => setIsDrawerOpen(true)} />

      {/* Mobile Drawer (Hamburger Menu Sheet) */}
      <MobileDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onOpenShiftModal={() => setIsShiftModalOpen(true)}
      />

      {/* Shift Switch Modal triggered from drawer */}
      <CashierShiftModal
        isOpen={isShiftModalOpen}
        onClose={() => setIsShiftModalOpen(false)}
      />
    </div>
  );
}
