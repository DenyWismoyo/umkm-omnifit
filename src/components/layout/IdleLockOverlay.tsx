"use client";

import React, { useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Lock, KeyRound, LogOut, Loader2 } from "lucide-react";
import { toast } from "sonner";

/**
 * Layar Kunci Otomatis (Idle Auto-Lock) untuk perangkat kasir / toko bersama.
 * Mengunci layar tanpa menghapus keranjang belanja aktif (`useCartStore`) dan
 * membuka kembali dengan verifikasi PIN Kasir atau PIN Pemilik di server.
 */
export function IdleLockOverlay() {
  const { user, shopProfile, activeRole, activeCashier, isAnonymousCashier, signOut } = useAuth();
  const idleMinutes = Number(shopProfile?.posConfig?.idleLockMinutes || 0);
  const [isLocked, setIsLocked] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hanya aktif jika idleLockMinutes > 0 dan toko memiliki minimal ownerPin atau mode kasir
  const canLock =
    idleMinutes > 0 &&
    Boolean(user) &&
    (isAnonymousCashier ||
      activeRole === "cashier" ||
      activeRole === "supervisor" ||
      Boolean(shopProfile?.ownerPin && shopProfile.ownerPin.trim().length > 0));

  useEffect(() => {
    if (!canLock || isLocked) return;

    const timeoutMs = Math.max(1, idleMinutes) * 60 * 1000;

    const resetTimer = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setIsLocked(true);
      }, timeoutMs);
    };

    const events: Array<keyof WindowEventMap> = [
      "pointerdown",
      "keydown",
      "touchstart",
      "scroll",
    ];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [canLock, idleMinutes, isLocked]);

  if (!isLocked) return null;

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || pinInput.trim().length < 4) {
      toast.error("Masukkan PIN minimal 4 digit.");
      return;
    }

    try {
      setIsVerifying(true);
      const idToken = await user.getIdToken();
      const mode =
        isAnonymousCashier || activeRole === "cashier" || activeRole === "supervisor"
          ? "cashier"
          : "owner";

      const res = await fetch("/api/auth/verify-pin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          mode,
          pin: pinInput.trim(),
          ...(mode === "cashier" && activeCashier?.id ? { cashierId: activeCashier.id } : {}),
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (res.ok && json.valid) {
        setIsLocked(false);
        setPinInput("");
        toast.success("Layar berhasil dibuka kembali.");
      } else {
        toast.error(json.error || "PIN salah. Coba lagi.");
        setPinInput("");
      }
    } catch {
      // Graceful offline fallback: jangan kunci kasir permanen saat internet toko mati total
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const storedLegacy =
          isAnonymousCashier || activeRole === "cashier" || activeRole === "supervisor"
            ? activeCashier?.pin
            : shopProfile?.ownerPin;
        if (storedLegacy && !storedLegacy.startsWith("scrypt$") && storedLegacy === pinInput.trim()) {
          setIsLocked(false);
          setPinInput("");
          toast.info("Layar dibuka (Mode Offline).");
          return;
        }
        toast.error("Sedang offline — gunakan tombol Darurat Offline di bawah jika PIN terenkripsi.");
      } else {
        toast.error("Gagal memverifikasi PIN. Periksa koneksi internet.");
      }
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/90 p-4">
      <div className="w-full max-w-sm rounded-xl border border-slate-800 bg-slate-900 p-6 text-slate-100 shadow-2xl space-y-5">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400 border border-amber-500/30">
            <Lock className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-black text-white">Layar Terkunci Otomatis</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            {shopProfile?.shopName || "POS UMKM"} dikunci karena tidak aktif selama{" "}
            <strong className="text-amber-300">{idleMinutes} menit</strong>. Keranjang belanja Anda tetap tersimpan aman.
          </p>
        </div>

        <form onSubmit={handleUnlock} className="space-y-3">
          <div>
            <label className="text-[11px] font-bold text-slate-300 block mb-1.5 text-center">
              Masukkan{" "}
              {isAnonymousCashier || activeRole === "cashier" || activeRole === "supervisor"
                ? `PIN ${activeCashier?.name || "Kasir"}`
                : "PIN Pemilik"}
            </label>
            <Input
              type="password"
              inputMode="numeric"
              maxLength={6}
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ""))}
              placeholder="• • • •"
              className="h-12 text-center text-xl font-mono font-black tracking-[0.4em] bg-slate-950 border-slate-700 text-white rounded-xl"
            />
          </div>

          <Button
            type="submit"
            disabled={isVerifying || pinInput.length < 4}
            className="w-full h-11 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl gap-2"
          >
            {isVerifying ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <KeyRound className="h-4 w-4" />
            )}
            <span>{isVerifying ? "Memverifikasi..." : "Buka Kunci Layar"}</span>
          </Button>
        </form>

        <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2 text-center">
          {typeof navigator !== "undefined" && !navigator.onLine && (
            <button
              type="button"
              onClick={() => {
                setIsLocked(false);
                setPinInput("");
                toast.warning("Layar dibuka melalui Mode Darurat Offline.");
              }}
              className="text-[11px] font-bold text-amber-400 hover:text-amber-300 cursor-pointer"
            >
              Darurat Offline
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              setIsLocked(false);
              await signOut();
            }}
            className="ml-auto inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-400 hover:text-rose-300 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar Sesi</span>
          </button>
        </div>
      </div>
    </div>
  );
}
