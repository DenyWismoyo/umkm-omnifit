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
import { IdleLockOverlay } from "@/components/layout/IdleLockOverlay";
import { initBluetoothAutoReconnectOnce } from "@/lib/bluetoothPrinter";
import { Loader2, MailWarning, X } from "lucide-react";
import { toast } from "sonner";

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, shopProfile, isEmailUnverified, resendVerificationEmail } = useAuth();
  const router = useRouter();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isShiftModalOpen, setIsShiftModalOpen] = useState(false);
  const [dismissedVerifyBanner, setDismissedVerifyBanner] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);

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

      {/* Email Verification Reminder Banner (OWASP ASVS) */}
      {isEmailUnverified && !dismissedVerifyBanner && (
        <div className="bg-amber-50 border-b border-amber-200 px-3 sm:px-5 py-2 text-xs text-amber-950 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <MailWarning className="h-4 w-4 text-amber-600 shrink-0" />
            <span className="truncate">
              Email <strong>{user.email}</strong> belum diverifikasi. Verifikasi email untuk keamanan &amp; pemulihan akun.
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={resendingVerify}
              onClick={async () => {
                try {
                  setResendingVerify(true);
                  await resendVerificationEmail();
                  toast.success("Email verifikasi berhasil dikirim ulang!");
                } catch {
                  toast.error("Gagal mengirim ulang email verifikasi. Coba sebentar lagi.");
                } finally {
                  setResendingVerify(false);
                }
              }}
              className="rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-bold px-2.5 py-1 text-[11px] cursor-pointer"
            >
              {resendingVerify ? "Mengirim..." : "Kirim Ulang"}
            </button>
            <button
              type="button"
              onClick={() => setDismissedVerifyBanner(true)}
              className="p-1 text-amber-700 hover:text-amber-950 cursor-pointer"
              aria-label="Tutup pengingat"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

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

      {/* Auto-Lock Idle Overlay untuk perangkat kasir */}
      <IdleLockOverlay />
    </div>
  );
}
