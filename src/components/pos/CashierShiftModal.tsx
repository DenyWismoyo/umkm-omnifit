"use client";

import React, { useState } from "react";
import { AppModal } from "@/components/shared/modal/AppModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import { UserCheck, KeyRound, ShieldCheck, Lock, Unlock, Users, Plus } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

interface CashierShiftModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CashierShiftModal({ isOpen, onClose }: CashierShiftModalProps) {
  const {
    cashiers,
    activeCashier,
    activeRole,
    shopProfile,
    loginCashierWithPin,
    switchRoleToOwner,
  } = useAuth();

  const [selectedCashierId, setSelectedCashierId] = useState<string>("");
  const [pinInput, setPinInput] = useState<string>("");
  const [ownerPinPrompt, setOwnerPinPrompt] = useState(false);
  const [ownerPinInput, setOwnerPinInput] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const router = useRouter();

  const handleKeypadPress = (digit: string) => {
    if (pinInput.length < 6) {
      setPinInput((prev) => prev + digit);
    }
  };

  const handleBackspace = () => {
    setPinInput((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setPinInput("");
  };

  const handleLoginCashier = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!pinInput.trim()) {
      toast.error("Masukkan PIN Kasir!");
      return;
    }

    try {
      setIsVerifying(true);
      const success = await loginCashierWithPin(pinInput.trim(), selectedCashierId || undefined);

      if (success) {
        toast.success(`✨ Berhasil masuk shift kasir!`);
        setPinInput("");
        onClose();
        router.push("/pos");
      } else {
        toast.error("PIN Kasir salah atau akun tidak aktif!");
        setPinInput("");
      }
    } catch (err: any) {
      toast.error("Gagal verifikasi: " + err.message);
    } finally {
      setIsVerifying(false);
    }
  };

  const handleBackToOwner = async () => {
    const requiresOwnerPin = Boolean(shopProfile?.ownerPin && shopProfile.ownerPin.trim().length > 0);
    if (requiresOwnerPin && !ownerPinPrompt) {
      setOwnerPinPrompt(true);
      setOwnerPinInput("");
      return;
    }

    try {
      setIsVerifying(true);
      const res = await switchRoleToOwner(requiresOwnerPin ? ownerPinInput : undefined);
      if (res.success) {
        toast.success("Beralih kembali ke Mode Pemilik Toko (Owner).");
        setOwnerPinPrompt(false);
        setOwnerPinInput("");
        onClose();
      } else {
        toast.error(res.message || "PIN Pemilik salah.");
        setOwnerPinInput("");
      }
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <AppModal
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      size="sm"
      testId="cashier-shift-modal"
      icon={
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
          <UserCheck className="h-4 w-4" />
        </div>
      }
      title="Ganti Shift Kasir / Kunci Layar"
      description="Pilih staf bertugas dan masukkan PIN 4–6 digit."
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} className="w-full sm:w-auto">
            Batal
          </Button>
          <Button
            type="button"
            onClick={() => handleLoginCashier()}
            disabled={isVerifying || pinInput.length < 4}
            className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md shadow-emerald-600/20"
          >
            {isVerifying ? "Memverifikasi..." : "Mulai Shift Kasir"}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 text-xs">
          {/* Current Active Status */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between">
            <div>
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                Status Pengguna Saat Ini:
              </span>
              <p className="text-sm font-extrabold text-slate-900 mt-0.5">
                {activeRole === "cashier" ? `Kasir: ${activeCashier?.name || "Kasir"}` : "Mode Pemilik (Owner Full Access)"}
              </p>
            </div>
            {activeRole === "cashier" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleBackToOwner}
                className="text-[11px] font-bold border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 h-8"
              >
                <Unlock className="h-3 w-3 mr-1 text-amber-600" />
                <span>Mode Owner</span>
              </Button>
            ) : (
              <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
                Owner
              </span>
            )}
          </div>

          {/* Owner PIN Verification Box when returning to Owner mode */}
          {ownerPinPrompt && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-2.5 animate-in fade-in duration-150">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-amber-950 flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-amber-600" />
                  <span>Verifikasi PIN Pemilik</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setOwnerPinPrompt(false);
                    setOwnerPinInput("");
                  }}
                  className="text-[10px] font-bold text-amber-700 hover:underline cursor-pointer"
                >
                  Batal
                </button>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={ownerPinInput}
                  onChange={(e) => setOwnerPinInput(e.target.value.replace(/\D/g, ""))}
                  placeholder="PIN Pemilik (4–6 digit)"
                  className="h-9 bg-white border-amber-300 font-mono tracking-widest text-center text-sm font-black"
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={isVerifying || ownerPinInput.length < 4}
                  onClick={handleBackToOwner}
                  className="h-9 bg-amber-600 hover:bg-amber-700 text-white font-bold shrink-0"
                >
                  Verifikasi
                </Button>
              </div>
            </div>
          )}

          {/* Select Cashier */}
          <div>
            <label className="font-bold text-slate-700 block mb-1.5">
              Pilih Akun Kasir yang Bertugas:
            </label>
            <select
              value={selectedCashierId}
              onChange={(e) => {
                setSelectedCashierId(e.target.value);
                setPinInput("");
              }}
              className="w-full h-10 rounded-xl border border-slate-200 bg-white text-slate-900 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
            >
              <option value="">-- Semua Kasir (Cek Berdasarkan PIN) --</option>
              {cashiers
                .filter((c) => c.isActive)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.role === "supervisor" ? "Supervisor" : "Kasir"})
                  </option>
                ))}
            </select>
          </div>

          {/* PIN Input Display */}
          <div>
            <label className="font-bold text-slate-700 block mb-1.5 text-center">
              Masukkan PIN Kasir (4 - 6 Digit):
            </label>
            <div className="flex justify-center mb-3">
              <Input
                type="password"
                maxLength={6}
                readOnly
                value={pinInput}
                placeholder="• • • •"
                className="w-48 text-center text-2xl tracking-[0.5em] font-black h-12 bg-slate-50 border-emerald-300"
              />
            </div>

            {/* Quick Keypad */}
            <div className="grid grid-cols-3 gap-2 max-w-[240px] mx-auto">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
                <Button
                  key={num}
                  type="button"
                  variant="outline"
                  onClick={() => handleKeypadPress(num)}
                  className="h-11 text-base font-bold rounded-xl hover:bg-emerald-50 hover:text-emerald-800 border-slate-200"
                >
                  {num}
                </Button>
              ))}
              <Button
                type="button"
                variant="ghost"
                onClick={handleClear}
                className="h-11 text-xs font-bold text-slate-400 hover:text-slate-700"
              >
                Clear
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleKeypadPress("0")}
                className="h-11 text-base font-bold rounded-xl hover:bg-emerald-50 hover:text-emerald-800 border-slate-200"
              >
                0
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={handleBackspace}
                className="h-11 text-xs font-bold text-rose-500 hover:text-rose-700"
              >
                ⌫
              </Button>
            </div>
          </div>
      </div>
    </AppModal>
  );
}
