"use client";

import React, { useState } from "react";
import {
  Users,
  KeyRound,
  ShieldCheck,
  Plus,
  Minus,
  Eye,
  EyeOff,
  RefreshCw,
  ArrowLeft,
  ChevronRight,
  UserCheck,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OnboardingCashierDraft, UserRole } from "@/types";
import { generateDefaultPin } from "@/data/onboardingPresets";

interface StepCashiersProps {
  cashierCount: number;
  onChangeCashierCount: (count: number) => void;
  cashiers: OnboardingCashierDraft[];
  onChangeCashiers: (list: OnboardingCashierDraft[]) => void;
  ownerPin: string;
  setOwnerPin: (v: string) => void;
  cashierRoleHint?: string;
  isEditMode?: boolean;
  onBack: () => void;
  onNext: () => void;
}

const QUICK_COUNTS = [
  { count: 1, label: "1 Kasir", sub: "Solo / Owner" },
  { count: 2, label: "2 Kasir", sub: "Shift Pagi & Sore" },
  { count: 3, label: "3 Kasir", sub: "Tim Menengah" },
  { count: 4, label: "4 Kasir", sub: "Outlet Ramai" },
  { count: 5, label: "5+ Kasir", sub: "Skala Besar" },
];

export function StepCashiers({
  cashierCount,
  onChangeCashierCount,
  cashiers,
  onChangeCashiers,
  ownerPin,
  setOwnerPin,
  cashierRoleHint = "Staf kasir login aman dengan Kode Toko & PIN tanpa email pemilik.",
  isEditMode = false,
  onBack,
  onNext,
}: StepCashiersProps) {
  const [showPins, setShowPins] = useState(true);

  const updateCashierField = (
    idx: number,
    field: keyof OnboardingCashierDraft,
    value: string
  ) => {
    const next = [...cashiers];
    if (field === "pin") {
      // Hanya angka 0-9 maks 6 digit
      const digitsOnly = value.replace(/\D/g, "").slice(0, 6);
      next[idx] = { ...next[idx], pin: digitsOnly };
    } else if (field === "role") {
      next[idx] = { ...next[idx], role: value as UserRole };
    } else if (field === "name") {
      next[idx] = { ...next[idx], name: value };
    }
    onChangeCashiers(next);
  };

  const regeneratePin = (idx: number) => {
    const randomPin = String(Math.floor(1000 + Math.random() * 9000));
    updateCashierField(idx, "pin", randomPin);
  };

  const existingLockedCount = cashiers.filter((c) => c.isExisting).length;
  const minAllowedCount = Math.max(1, existingLockedCount);

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-7 shadow-sm border border-slate-200/80 space-y-5 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Users className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              Pengaturan Jumlah Kasir & PIN Akses
            </h2>
            <p className="text-[11px] text-slate-500">
              {cashierRoleHint}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowPins((s) => !s)}
          className="self-start sm:self-auto rounded-xl text-xs gap-1.5 h-8"
        >
          {showPins ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          <span>{showPins ? "Sembunyikan PIN" : "Tampilkan PIN"}</span>
        </Button>
      </div>

      {/* Selector Jumlah Kasir */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-slate-700">
            Berapa jumlah akun kasir yang dibutuhkan saat ini?
          </label>
          <div className="flex items-center gap-1.5 bg-slate-100 rounded-xl p-1">
            <button
              type="button"
              onClick={() => onChangeCashierCount(Math.max(minAllowedCount, cashierCount - 1))}
              disabled={cashierCount <= minAllowedCount}
              className="touch-press h-7 w-7 rounded-lg bg-white text-slate-700 border border-slate-200 flex items-center justify-center disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              aria-label="Kurangi jumlah kasir"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="w-8 text-center text-xs font-black text-slate-900">
              {cashierCount}
            </span>
            <button
              type="button"
              onClick={() => onChangeCashierCount(Math.min(10, cashierCount + 1))}
              disabled={cashierCount >= 10}
              className="touch-press h-7 w-7 rounded-lg bg-white text-slate-700 border border-slate-200 flex items-center justify-center disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              aria-label="Tambah jumlah kasir"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {QUICK_COUNTS.map((preset) => {
            const isSelected =
              preset.count === 5 ? cashierCount >= 5 : cashierCount === preset.count;
            const isDisabled = preset.count < minAllowedCount;
            return (
              <button
                key={preset.count}
                type="button"
                disabled={isDisabled}
                onClick={() => onChangeCashierCount(preset.count)}
                className={`touch-press rounded-2xl border p-2.5 text-left transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  isSelected
                    ? "border-emerald-500 bg-emerald-50/80 ring-2 ring-emerald-500/20"
                    : "border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-white"
                }`}
                data-testid={`cashier-count-${preset.count}`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-black ${
                      isSelected ? "text-emerald-800" : "text-slate-800"
                    }`}
                  >
                    {preset.label}
                  </span>
                  {isSelected && (
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  )}
                </div>
                <p className="text-[10px] text-slate-500 mt-0.5">{preset.sub}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Daftar Akun Kasir */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700">
            Detail Akun Staf ({cashiers.length} Kasir)
          </span>
          <span className="text-[10.5px] text-slate-400">
            PIN wajib 4–6 digit angka & unik per kasir
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[340px] overflow-y-auto pr-1">
          {cashiers.map((cashier, idx) => (
            <div
              key={cashier.id || `draft-${idx}`}
              className="rounded-2xl border border-slate-200/90 bg-slate-50/60 p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-600 text-white text-[11px] font-black">
                    {idx + 1}
                  </span>
                  <span className="text-xs font-bold text-slate-800">
                    {cashier.isExisting ? "Kasir Terdaftar" : `Akun Kasir #${idx + 1}`}
                  </span>
                </div>

                <select
                  value={cashier.role}
                  onChange={(e) => updateCashierField(idx, "role", e.target.value)}
                  className="text-[11px] font-bold rounded-lg border border-slate-200 bg-white px-2 py-1 text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  aria-label={`Peran kasir ${idx + 1}`}
                >
                  <option value="cashier">Kasir POS</option>
                  <option value="supervisor">Supervisor</option>
                </select>
              </div>

              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-7 space-y-1">
                  <label className="text-[10.5px] font-semibold text-slate-500 block">
                    Nama Staf
                  </label>
                  <div className="relative">
                    <UserCheck className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <Input
                      value={cashier.name}
                      onChange={(e) => updateCashierField(idx, "name", e.target.value)}
                      placeholder={`Kasir ${idx + 1}`}
                      className="pl-8 h-9 text-xs bg-white"
                    />
                  </div>
                </div>

                <div className="col-span-5 space-y-1">
                  <label className="text-[10.5px] font-semibold text-slate-500 block">
                    PIN Login
                  </label>
                  <div className="flex items-center gap-1">
                    <Input
                      type={showPins ? "text" : "password"}
                      inputMode="numeric"
                      maxLength={6}
                      value={cashier.pin}
                      onChange={(e) => updateCashierField(idx, "pin", e.target.value)}
                      placeholder={generateDefaultPin(idx)}
                      className="h-9 text-xs font-mono font-bold tracking-widest text-center bg-white px-2"
                    />
                    <button
                      type="button"
                      onClick={() => regeneratePin(idx)}
                      title="Acak PIN baru"
                      className="touch-press h-9 w-8 shrink-0 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Owner PIN (Opsional Keamanan) */}
      <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-4 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-xs font-extrabold text-slate-900">
                PIN Keamanan Pemilik / Owner{" "}
                <span className="font-normal text-slate-500">(Opsional, Disarankan)</span>
              </h3>
              <p className="text-[11px] text-slate-600 leading-snug">
                Dipakai untuk otorisasi Void/Refund transaksi dan kembali ke Mode Owner dari layar Kasir.
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-44 shrink-0">
            <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-indigo-500" />
            <Input
              type={showPins ? "text" : "password"}
              inputMode="numeric"
              maxLength={6}
              value={ownerPin}
              onChange={(e) => setOwnerPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="Misal: 889900"
              className="pl-8 h-9 text-xs font-mono font-bold tracking-widest bg-white"
              data-testid="onboarding-owner-pin"
            />
          </div>
        </div>
      </div>

      {isEditMode && existingLockedCount > 0 && (
        <div className="flex items-start gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] text-slate-600">
          <Info className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
          <span>
            Akun kasir yang sudah ada tetap aman dan tidak dihapus. Anda dapat memperbarui PIN atau menambahkan akun kasir baru di sini.
          </span>
        </div>
      )}

      {/* Navigation Footer */}
      <div className="pt-4 flex flex-col-reverse sm:flex-row items-center justify-between gap-3 border-t border-slate-100">
        <Button
          type="button"
          variant="ghost"
          className="text-slate-500 w-full sm:w-auto"
          onClick={onBack}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Kembali ke Jenis Usaha
        </Button>

        <Button
          type="button"
          size="lg"
          onClick={onNext}
          className="w-full sm:w-auto h-11 px-6 font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-md shadow-emerald-600/20"
          data-testid="onboarding-step3-next"
        >
          <span>Lanjut: Pengaturan Operasional</span>
          <ChevronRight className="h-4 w-4 ml-1.5" />
        </Button>
      </div>
    </div>
  );
}
