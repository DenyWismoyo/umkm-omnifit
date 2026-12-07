"use client";

import React, { useState, useEffect } from "react";
import { AppModal } from "@/components/shared/modal/AppModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CurrencyInput } from "@/components/shared/forms/CurrencyInput";
import { CashierShift, ShopProfile, UserRole } from "@/types";
import {
  openCashierShift,
  addShiftCashMovement,
  closeCashierShift,
  getShifts,
} from "@/services/firestore";
import { formatRupiah } from "@/lib/utils";
import { getEffectivePosConfig } from "@/lib/posConfig";
import {
  printShiftSummaryBluetooth,
  isBluetoothPrintSupported,
} from "@/lib/bluetoothPrinter";
import {
  Wallet,
  ArrowDownCircle,
  ArrowUpCircle,
  Lock,
  Unlock,
  History,
  MessageSquare,
  Bluetooth,
  CheckCircle2,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";

interface CashDrawerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeUid: string;
  activeShift: CashierShift | null;
  cashierName: string;
  role: UserRole;
  shopProfile: ShopProfile | null;
  onShiftChanged: () => Promise<void> | void;
}

export function CashDrawerModal({
  open,
  onOpenChange,
  activeUid,
  activeShift,
  cashierName,
  role,
  shopProfile,
  onShiftChanged,
}: CashDrawerModalProps) {
  const [tab, setTab] = useState<"active" | "close" | "history">("active");
  const [openingCash, setOpeningCash] = useState<number>(200000);
  const [openNotes, setOpenNotes] = useState("");

  // Cash in/out movement state
  const [mvType, setMvType] = useState<"in" | "out">("out");
  const [mvAmount, setMvAmount] = useState<number>(0);
  const [mvReason, setMvReason] = useState("");

  // Closing shift state
  const [actualCash, setActualCash] = useState<number>(0);
  const [closeNotes, setCloseNotes] = useState("");
  const [lastClosedShift, setLastClosedShift] = useState<CashierShift | null>(null);

  const [history, setHistory] = useState<CashierShift[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setLastClosedShift(null);
      setTab("active");
      if (activeShift) {
        setActualCash(activeShift.expectedCash || 0);
      }
      getShifts(activeUid, 20)
        .then(setHistory)
        .catch(() => {});
    }
  }, [open, activeUid, activeShift]);

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      await openCashierShift(activeUid, {
        cashierName,
        role,
        openingCash,
        notes: openNotes,
      });
      toast.success(`Shift kasir dibuka dengan modal laci ${formatRupiah(openingCash)}.`);
      setOpenNotes("");
      await onShiftChanged();
    } catch (err: any) {
      toast.error(err?.message || "Gagal membuka shift kasir.");
    } finally {
      setLoading(false);
    }
  };

  const handleAddMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShift) return;
    if (mvAmount <= 0) {
      toast.error("Masukkan nominal kas yang valid.");
      return;
    }
    try {
      setLoading(true);
      await addShiftCashMovement(activeUid, activeShift.id, {
        type: mvType,
        amount: mvAmount,
        reason: mvReason,
      });
      toast.success(
        mvType === "in"
          ? `Kas masuk ${formatRupiah(mvAmount)} dicatat ke laci.`
          : `Kas keluar ${formatRupiah(mvAmount)} dicatat dari laci.`
      );
      setMvAmount(0);
      setMvReason("");
      await onShiftChanged();
    } catch (err: any) {
      toast.error(err?.message || "Gagal mencatat mutasi kas.");
    } finally {
      setLoading(false);
    }
  };

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShift) return;
    try {
      setLoading(true);
      const closed = await closeCashierShift(activeUid, activeShift.id, {
        actualCash,
        notes: closeNotes,
      });
      setLastClosedShift(closed);
      setCloseNotes("");
      toast.success("Shift kasir berhasil ditutup & direkonsiliasi!");
      await onShiftChanged();
      const updatedHistory = await getShifts(activeUid, 20);
      setHistory(updatedHistory);
    } catch (err: any) {
      toast.error(err?.message || "Gagal menutup shift kasir.");
    } finally {
      setLoading(false);
    }
  };

  const handleShareWhatsApp = (shift: CashierShift) => {
    const diff = shift.discrepancy || 0;
    const msg =
      `*REKAP TUTUP SHIFT KASIR — ${shopProfile?.shopName || "POS UMKM"}*\n` +
      `Kasir: ${shift.cashierName}\n` +
      `Buka: ${new Date(shift.openedAt).toLocaleString("id-ID")}\n` +
      `Tutup: ${shift.closedAt ? new Date(shift.closedAt).toLocaleString("id-ID") : "-"}\n` +
      `Total Transaksi: ${shift.transactionCount}\n` +
      `--------------------------------\n` +
      `Modal Awal Laci: ${formatRupiah(shift.openingCash)}\n` +
      `Penjualan Tunai: ${formatRupiah(shift.cashSalesTotal)}\n` +
      `Penjualan Non-Tunai: ${formatRupiah(shift.nonCashSalesTotal)}\n` +
      `Kas Masuk: +${formatRupiah(shift.cashInTotal)}\n` +
      `Kas Keluar: -${formatRupiah(shift.cashOutTotal)}\n` +
      `--------------------------------\n` +
      `*Ekspektasi Uang Laci: ${formatRupiah(shift.expectedCash)}*\n` +
      `*Uang Fisik Dihitung: ${formatRupiah(shift.actualCash || 0)}*\n` +
      `*Selisih: ${diff >= 0 ? "+" : ""}${formatRupiah(diff)}* ${
        diff === 0 ? "✅ PAS" : diff > 0 ? "⬆️ LEBIH" : "⚠️ KURANG"
      }` +
      (shift.notes ? `\nCatatan: ${shift.notes}` : "");

    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const expectedNow = activeShift
    ? (activeShift.openingCash || 0) +
      (activeShift.cashSalesTotal || 0) +
      (activeShift.cashInTotal || 0) -
      (activeShift.cashOutTotal || 0)
    : 0;
  const previewDiff = actualCash - expectedNow;
  const posConfig = getEffectivePosConfig(shopProfile);
  const isBlindClose = role === "cashier" && posConfig.cashierBlindCloseShift;

  return (
    <AppModal
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      testId="cash-drawer-modal"
      icon={
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
          <Wallet className="h-4 w-4" />
        </div>
      }
      title="Laci Kasir & Rekonsiliasi Shift"
      description="Catat modal awal, kas masuk/keluar, dan hitung selisih uang fisik saat tutup kasir."
      bodyClassName="space-y-4"
    >

        {/* Sub Tabs */}
        <div className="flex gap-1.5 rounded-xl bg-slate-100 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab("active")}
            className={`flex-1 rounded-lg py-2 transition-all ${
              tab === "active"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            {activeShift ? "Shift Aktif" : "Buka Shift"}
          </button>
          {activeShift && (
            <button
              type="button"
              onClick={() => {
                setActualCash(isBlindClose ? 0 : expectedNow);
                setTab("close");
              }}
              className={`flex-1 rounded-lg py-2 transition-all ${
                tab === "close"
                  ? "bg-rose-600 text-white shadow-xs"
                  : "text-rose-700 hover:bg-rose-50"
              }`}
            >
              Tutup Shift
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab("history")}
            className={`flex-1 rounded-lg py-2 transition-all flex items-center justify-center gap-1 ${
              tab === "history"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span>Riwayat ({history.length})</span>
          </button>
        </div>

        {/* HASIL TUTUP SHIFT BARU SAJA */}
        {lastClosedShift ? (
          <div className="space-y-4 py-2">
            <div
              className={`rounded-2xl border p-4 text-center space-y-1.5 ${
                (lastClosedShift.discrepancy || 0) === 0
                  ? "bg-emerald-50 border-emerald-200"
                  : "bg-amber-50 border-amber-200"
              }`}
            >
              <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto" />
              <h4 className="font-black text-slate-900 text-base">
                Rekap Tutup Shift Tersimpan
              </h4>
              <p className="text-xs text-slate-600">
                Ekspektasi: <strong>{formatRupiah(lastClosedShift.expectedCash)}</strong> · Fisik:{" "}
                <strong>{formatRupiah(lastClosedShift.actualCash || 0)}</strong>
              </p>
              <p
                className={`text-sm font-black ${
                  (lastClosedShift.discrepancy || 0) < 0 ? "text-rose-600" : "text-emerald-700"
                }`}
              >
                Selisih: {(lastClosedShift.discrepancy || 0) >= 0 ? "+" : ""}
                {formatRupiah(lastClosedShift.discrepancy || 0)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleShareWhatsApp(lastClosedShift)}
                className="gap-1.5 border-emerald-200 text-emerald-700 hover:bg-emerald-50 font-bold text-xs"
              >
                <MessageSquare className="h-4 w-4" />
                Kirim Rekap WA Owner
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!isBluetoothPrintSupported()}
                onClick={async () => {
                  try {
                    await printShiftSummaryBluetooth(lastClosedShift, shopProfile);
                    toast.success("Rekap shift dicetak via Bluetooth!");
                  } catch (err: any) {
                    toast.error(err?.message || "Gagal mencetak via Bluetooth.");
                  }
                }}
                className="gap-1.5 border-blue-200 text-blue-700 hover:bg-blue-50 font-bold text-xs"
              >
                <Bluetooth className="h-4 w-4" />
                Cetak Thermal
              </Button>
            </div>
            <Button type="button" className="w-full" onClick={() => onOpenChange(false)}>
              Selesai
            </Button>
          </div>
        ) : tab === "active" && !activeShift ? (
          /* FORM BUKA SHIFT BARU */
          <form onSubmit={handleOpenShift} className="space-y-4 py-1">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1">
              <p className="font-bold text-slate-800">Kasir Bertugas: {cashierName}</p>
              <p className="text-slate-500">
                Masukkan jumlah uang kembalian (modal awal) yang ada di laci sebelum mulai berjualan.
              </p>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Modal Awal Laci (Rp)</label>
              <CurrencyInput value={openingCash} onChange={setOpeningCash} className="h-11 text-base font-bold" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Catatan Pembukaan (Opsional)</label>
              <Input
                value={openNotes}
                onChange={(e) => setOpenNotes(e.target.value)}
                placeholder="Contoh: Shift Pagi, pecahan 2rb & 5rb siap"
              />
            </div>
            <Button
              type="submit"
              disabled={loading}
              className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Unlock className="h-4 w-4" />}
              Buka Shift & Laci Kasir
            </Button>
          </form>
        ) : tab === "active" && activeShift ? (
          /* DASHBOARD SHIFT AKTIF + KAS MASUK/KELUAR */
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-xl border border-slate-200 p-2.5 bg-slate-50/70">
                <span className="text-[10px] text-slate-500 font-semibold block">Modal Awal</span>
                <span className="font-black text-slate-900 text-sm">
                  {formatRupiah(activeShift.openingCash)}
                </span>
              </div>
              <div className="rounded-xl border border-emerald-200 p-2.5 bg-emerald-50/70">
                <span className="text-[10px] text-emerald-700 font-semibold block">Jual Tunai</span>
                <span className="font-black text-emerald-900 text-sm">
                  {formatRupiah(activeShift.cashSalesTotal)}
                </span>
              </div>
              <div className="rounded-xl border border-blue-200 p-2.5 bg-blue-50/70">
                <span className="text-[10px] text-blue-700 font-semibold block">QRIS / Transfer</span>
                <span className="font-black text-blue-900 text-sm">
                  {formatRupiah(activeShift.nonCashSalesTotal)}
                </span>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900 text-white p-3.5 flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">
                  Ekspektasi Uang Tunai di Laci ({activeShift.transactionCount} Trx)
                </span>
                <span className="text-xl font-black text-emerald-400">
                  {formatRupiah(expectedNow)}
                </span>
              </div>
              <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/40 text-[10px]">
                Shift Aktif
              </Badge>
            </div>

            {/* Form Kas Masuk / Keluar Laci */}
            <form
              onSubmit={handleAddMovement}
              className="rounded-xl border border-slate-200 p-3 space-y-2.5 bg-slate-50/50"
            >
              <span className="text-xs font-extrabold text-slate-800 block">
                Catat Kas Masuk / Keluar Laci (Petty Cash)
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMvType("out")}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold border ${
                    mvType === "out"
                      ? "bg-rose-50 border-rose-300 text-rose-700"
                      : "bg-white border-slate-200 text-slate-500"
                  }`}
                >
                  <ArrowUpCircle className="h-3.5 w-3.5" /> Kas Keluar
                </button>
                <button
                  type="button"
                  onClick={() => setMvType("in")}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold border ${
                    mvType === "in"
                      ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                      : "bg-white border-slate-200 text-slate-500"
                  }`}
                >
                  <ArrowDownCircle className="h-3.5 w-3.5" /> Kas Masuk
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <CurrencyInput value={mvAmount} onChange={setMvAmount} placeholder="Nominal Rp" />
                <Input
                  value={mvReason}
                  onChange={(e) => setMvReason(e.target.value)}
                  placeholder="Keterangan (mis. Beli es batu / tambah receh)"
                  className="text-xs"
                />
              </div>
              <Button type="submit" size="sm" disabled={loading || mvAmount <= 0} className="w-full font-bold text-xs">
                Simpan Mutasi Kas
              </Button>
            </form>
          </div>
        ) : tab === "close" && activeShift ? (
          /* FORM TUTUP SHIFT & HITUNG SELISIH */
          <form onSubmit={handleCloseShift} className="space-y-4">
            {isBlindClose ? (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-950 space-y-1">
                <p className="font-extrabold">Mode Blind Close Shift Aktif</p>
                <p className="text-[11px] text-amber-800 leading-relaxed">
                  Hitung seluruh uang tunai fisik di laci kasir lalu masukkan jumlah sebenarnya di bawah. Selisih kas akan tercatat otomatis untuk rekap Pemilik Toko.
                </p>
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Modal Awal + Jual Tunai + Kas Masuk - Kas Keluar</span>
                </div>
                <div className="flex justify-between font-black text-slate-900 text-sm pt-1 border-t border-slate-200">
                  <span>Ekspektasi Uang di Laci:</span>
                  <span className="text-emerald-700">{formatRupiah(expectedNow)}</span>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Hitung &amp; Masukkan Uang Fisik Aktual di Laci (Rp) *
              </label>
              <CurrencyInput
                value={actualCash}
                onChange={setActualCash}
                className="h-12 text-lg font-black"
              />
            </div>

            {!isBlindClose && (
            <div
              className={`rounded-xl border p-3 flex items-center justify-between text-xs font-bold ${
                previewDiff === 0
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : previewDiff > 0
                  ? "bg-blue-50 border-blue-200 text-blue-800"
                  : "bg-rose-50 border-rose-200 text-rose-800"
              }`}
            >
              <span className="flex items-center gap-1.5">
                {previewDiff < 0 ? (
                  <AlertTriangle className="h-4 w-4 text-rose-600" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                )}
                Status Selisih Laci:
              </span>
              <span className="text-sm font-black">
                {previewDiff === 0
                  ? "PAS (Rp 0)"
                  : `${previewDiff > 0 ? "+" : ""}${formatRupiah(previewDiff)}`}
              </span>
            </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Catatan Tutup Shift</label>
              <Input
                value={closeNotes}
                onChange={(e) => setCloseNotes(e.target.value)}
                placeholder="Alasan selisih (jika ada) atau serah terima kas..."
              />
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-11 bg-rose-600 hover:bg-rose-700 text-white font-bold gap-2"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
              Konfirmasi Tutup Shift Kasir
            </Button>
          </form>
        ) : (
          /* RIWAYAT SHIFT */
          <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
            {history.length === 0 ? (
              <p className="text-center text-xs text-slate-400 py-8">Belum ada riwayat shift kasir.</p>
            ) : (
              history.map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-slate-200 p-3 text-xs space-y-1.5 bg-white"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{s.cashierName}</span>
                    <Badge variant={s.status === "open" ? "default" : "secondary"} className="text-[10px]">
                      {s.status === "open" ? "Aktif" : "Selesai"}
                    </Badge>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {new Date(s.openedAt).toLocaleString("id-ID")} · {s.transactionCount} transaksi
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                    <span>
                      Ekspektasi: <strong>{formatRupiah(s.expectedCash)}</strong>
                    </span>
                    {s.status === "closed" && (
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-black ${
                            (s.discrepancy || 0) < 0 ? "text-rose-600" : "text-emerald-700"
                          }`}
                        >
                          Selisih: {(s.discrepancy || 0) >= 0 ? "+" : ""}
                          {formatRupiah(s.discrepancy || 0)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleShareWhatsApp(s)}
                          className="text-emerald-600 hover:text-emerald-800"
                          title="Bagikan rekap WA"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
    </AppModal>
  );
}
