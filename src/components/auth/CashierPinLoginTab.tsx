"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Building2, KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface CashierPinLoginTabProps {
  lockedStoreCode: string;
  loginWithStoreCodeAndPin: (
    storeCode: string,
    pin: string
  ) => Promise<{ success: boolean; message: string }>;
}

export function CashierPinLoginTab({
  lockedStoreCode,
  loginWithStoreCodeAndPin,
}: CashierPinLoginTabProps) {
  const router = useRouter();
  const [storeCodeInput, setStoreCodeInput] = useState<string>(lockedStoreCode);
  const [pinInput, setPinInput] = useState<string>("");
  const [isVerifyingPin, setIsVerifyingPin] = useState(false);

  useEffect(() => {
    if (lockedStoreCode) {
      setStoreCodeInput(lockedStoreCode);
    } else {
      const savedLastCode = localStorage.getItem("pos_last_store_code");
      if (savedLastCode) setStoreCodeInput(savedLastCode);
    }
  }, [lockedStoreCode]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!storeCodeInput.trim()) {
      toast.error("Masukkan Kode Toko dari pemilik toko!");
      return;
    }
    if (pinInput.length < 4) {
      toast.error("PIN Kasir minimal 4 digit angka!");
      return;
    }

    try {
      setIsVerifyingPin(true);
      const res = await loginWithStoreCodeAndPin(storeCodeInput, pinInput);
      if (res.success) {
        localStorage.setItem("pos_last_store_code", storeCodeInput.toUpperCase().trim());
        toast.success(res.message);
        router.push("/pos");
      } else {
        toast.error(res.message);
        setPinInput("");
      }
    } catch (err: any) {
      toast.error("Gagal masuk kasir: " + err.message);
    } finally {
      setIsVerifyingPin(false);
    }
  };

  return (
    <div className="space-y-3 pt-2 text-left">
      <div className="rounded-xl border border-amber-500/20 bg-amber-950/20 p-2.5 text-[11px] text-amber-300 space-y-0.5">
        <p className="font-bold flex items-center gap-1.5 text-amber-400">
          <KeyRound className="h-3.5 w-3.5" />
          <span>Login Kasir (Tanpa Email)</span>
        </p>
        <p className="text-slate-400 leading-tight">
          Masukkan <strong>Kode Toko</strong> &amp; <strong>PIN Kasir</strong> dari pemilik.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-2.5 text-xs">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="font-bold text-slate-300 text-[11px]">Kode Toko:</label>
            {lockedStoreCode && (
              <span className="text-[11px] font-bold text-emerald-400">
                ✓ Terisi dari domain
              </span>
            )}
          </div>
          <div className="relative">
            <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
            <Input
              type="text"
              value={storeCodeInput}
              onChange={(e) => setStoreCodeInput(e.target.value.toUpperCase())}
              placeholder="CONTOH: TK-849201"
              className="pl-8 h-9 font-mono font-bold tracking-wider uppercase text-white bg-slate-900 border-slate-700 text-xs focus:border-amber-400"
            />
          </div>
        </div>

        <div>
          <label className="font-bold text-slate-300 block mb-1 text-[11px]">
            PIN Kasir (4–6 Digit):
          </label>
          <Input
            type="password"
            maxLength={6}
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ""))}
            placeholder="• • • •"
            className="text-center text-lg tracking-[0.4em] font-mono font-black h-10 bg-slate-900 border-amber-500/50 text-amber-400"
          />
        </div>

        <div className="grid grid-cols-3 gap-1 max-w-[200px] mx-auto pt-0.5">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => pinInput.length < 6 && setPinInput((p) => p + num)}
              className="h-8 text-xs font-bold rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 transition-colors cursor-pointer active:scale-95"
            >
              {num}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPinInput("")}
            className="h-8 text-[11px] font-bold text-slate-400 hover:text-slate-200 rounded-lg bg-slate-900/50 cursor-pointer"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => pinInput.length < 6 && setPinInput((p) => p + "0")}
            className="h-8 text-xs font-bold rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 transition-colors cursor-pointer active:scale-95"
          >
            0
          </button>
          <button
            type="button"
            onClick={() => setPinInput((p) => p.slice(0, -1))}
            className="h-8 text-xs font-bold text-rose-400 hover:text-rose-300 rounded-lg bg-slate-900/50 cursor-pointer"
          >
            ⌫
          </button>
        </div>

        <button
          type="submit"
          disabled={isVerifyingPin || !storeCodeInput.trim() || pinInput.length < 4}
          className="w-full h-10 text-xs font-black bg-amber-500 hover:bg-amber-600 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 rounded-xl shadow-md shadow-amber-500/20 mt-1 cursor-pointer transition-all flex items-center justify-center gap-2"
        >
          {isVerifyingPin ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-slate-950" />
              <span>Memverifikasi PIN...</span>
            </>
          ) : (
            <span>Buka Kasir</span>
          )}
        </button>
      </form>
    </div>
  );
}
