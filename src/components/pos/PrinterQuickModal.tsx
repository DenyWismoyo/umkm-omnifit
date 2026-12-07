"use client";

import React, { useEffect, useState } from "react";
import { AppModal } from "@/components/shared/modal/AppModal";
import { Button } from "@/components/ui/button";
import { ShopProfile } from "@/types";
import {
  BluetoothPrinterState,
  connectBluetoothPrinter,
  disconnectBluetoothPrinter,
  forgetBluetoothPrinter,
  getBluetoothPrinterState,
  printTestReceiptBluetooth,
  subscribeBluetoothPrinterState,
  tryAutoReconnectBluetoothPrinter,
} from "@/lib/bluetoothPrinter";
import { printTestReceiptBrowser } from "@/lib/receiptPrinter";
import {
  Bluetooth,
  CheckCircle2,
  Loader2,
  Printer,
  RefreshCw,
  Trash2,
  Unplug,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";

interface PrinterQuickModalProps {
  isOpen: boolean;
  onClose: () => void;
  shopProfile: ShopProfile | null;
}

export function PrinterQuickModal({
  isOpen,
  onClose,
  shopProfile,
}: PrinterQuickModalProps) {
  const [btState, setBtState] = useState<BluetoothPrinterState>(() =>
    getBluetoothPrinterState()
  );
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    return subscribeBluetoothPrinterState(setBtState);
  }, []);

  const handleConnect = async () => {
    try {
      setIsBusy(true);
      const name = await connectBluetoothPrinter();
      toast.success(`Printer "${name}" terhubung & siap cetak!`);
    } catch (err: any) {
      toast.error(err?.message || "Gagal menyambungkan printer Bluetooth.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleReconnect = async () => {
    try {
      setIsBusy(true);
      const name = await tryAutoReconnectBluetoothPrinter();
      if (name) {
        toast.success(`Printer "${name}" tersambung kembali!`);
      } else {
        const picked = await connectBluetoothPrinter();
        toast.success(`Printer "${picked}" terhubung!`);
      }
    } catch (err: any) {
      toast.error(err?.message || "Gagal menyambung ulang printer.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleTestBt = async () => {
    try {
      setIsBusy(true);
      await printTestReceiptBluetooth(shopProfile);
      toast.success("Struk uji coba berhasil dicetak via Bluetooth!");
    } catch (err: any) {
      toast.error(err?.message || "Gagal mencetak uji coba Bluetooth.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleTestBrowser = async () => {
    try {
      await printTestReceiptBrowser(shopProfile);
    } catch {
      toast.error("Gagal membuka dialog cetak browser.");
    }
  };

  const isConnected = btState.status === "connected" || btState.status === "printing";
  const isWorking =
    isBusy ||
    btState.status === "connecting" ||
    btState.status === "reconnecting" ||
    btState.status === "printing";

  return (
    <AppModal
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      size="xs"
      mobileBehavior="center"
      title="Printer Struk & Bluetooth"
      description={`Kertas aktif: ${shopProfile?.paperSize || "58mm"} • Otomatis siap saat transaksi`}
      icon={
        <div
          className={`flex h-9 w-9 items-center justify-center rounded-xl ${
            isConnected
              ? "bg-emerald-100 text-emerald-700"
              : "bg-blue-50 text-blue-600"
          }`}
        >
          <Bluetooth className="h-4.5 w-4.5" />
        </div>
      }
      bodyClassName="space-y-4 p-4 sm:p-5"
      footer={
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          className="w-full h-9 text-xs font-bold"
        >
          Tutup
        </Button>
      }
    >
      {/* Live Status Card */}
      <div
        className={`rounded-2xl border p-3.5 space-y-2 ${
          isConnected
            ? "border-emerald-200 bg-emerald-50/70"
            : btState.lastKnownName
            ? "border-amber-200 bg-amber-50/60"
            : "border-slate-200 bg-slate-50/80"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                isConnected
                  ? "bg-emerald-500 animate-pulse"
                  : btState.lastKnownName
                  ? "bg-amber-500"
                  : "bg-slate-300"
              }`}
            />
            <span className="text-xs font-extrabold text-slate-900 truncate">
              {isConnected
                ? btState.deviceName || "Printer Thermal"
                : btState.lastKnownName
                ? `${btState.lastKnownName} (Siaga)`
                : "Belum Ada Printer Bluetooth"}
            </span>
          </div>
          {isConnected && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white shrink-0">
              <CheckCircle2 className="h-3 w-3" />
              Siap
            </span>
          )}
        </div>

        <p className="text-[11px] text-slate-600 leading-relaxed">
          {!btState.supported
            ? "Browser ini belum mendukung Web Bluetooth. Gunakan tombol Cetak Biasa (USB / Wi-Fi / Android Print) atau buka via Google Chrome."
            : isConnected
            ? "Printer aktif dan siap mencetak instan setiap transaksi selesai tanpa perlu pairing ulang."
            : btState.lastKnownName
            ? "Printer terakhir tersimpan. Tekan Sambung Ulang atau langsung cetak — sistem akan menyambung otomatis."
            : "Nyalakan printer thermal Bluetooth Anda (RPP02N, Eppos, Panda, VSC, Zjiang, Xprinter, dll.) lalu klik Sambungkan."}
        </p>

        {btState.lastError && (
          <div className="flex items-start gap-1.5 rounded-xl bg-rose-50 border border-rose-200 px-2.5 py-2 text-[10.5px] text-rose-700">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            <span>{btState.lastError}</span>
          </div>
        )}
      </div>

      {/* Bluetooth Actions */}
      {btState.supported && (
        <div className="space-y-2">
          {!isConnected && btState.lastKnownName ? (
            <Button
              type="button"
              disabled={isWorking}
              onClick={handleReconnect}
              className="w-full h-10 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold gap-2 rounded-xl"
            >
              {isWorking ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              <span>Sambung Ulang ({btState.lastKnownName})</span>
            </Button>
          ) : (
            <Button
              type="button"
              disabled={isWorking}
              onClick={handleConnect}
              className="w-full h-10 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold gap-2 rounded-xl"
            >
              {isWorking ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Bluetooth className="h-4 w-4" />
              )}
              <span>{isConnected ? "Ganti Printer Bluetooth" : "Sambungkan Printer Bluetooth"}</span>
            </Button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isWorking}
              onClick={handleTestBt}
              className="h-9 text-xs font-bold gap-1.5 rounded-xl border-slate-200"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Tes Bluetooth</span>
            </Button>

            {isConnected ? (
              <Button
                type="button"
                variant="outline"
                disabled={isWorking}
                onClick={() => {
                  disconnectBluetoothPrinter();
                  toast.info("Koneksi Bluetooth diputus sementara.");
                }}
                className="h-9 text-xs font-bold gap-1.5 rounded-xl border-amber-200 text-amber-700 hover:bg-amber-50"
              >
                <Unplug className="h-3.5 w-3.5" />
                <span>Putuskan</span>
              </Button>
            ) : btState.lastKnownName ? (
              <Button
                type="button"
                variant="outline"
                disabled={isWorking}
                onClick={handleConnect}
                className="h-9 text-xs font-bold gap-1.5 rounded-xl border-slate-200"
              >
                <Bluetooth className="h-3.5 w-3.5" />
                <span>Pilih Baru</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={handleTestBrowser}
                className="h-9 text-xs font-bold gap-1.5 rounded-xl border-slate-200"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Tes Print Biasa</span>
              </Button>
            )}
          </div>

          {btState.lastKnownName && (
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={handleTestBrowser}
                className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 underline underline-offset-2"
              >
                Tes Print Browser (USB/Wi-Fi)
              </button>
              <button
                type="button"
                onClick={() => {
                  forgetBluetoothPrinter();
                  toast.info("Riwayat printer Bluetooth dihapus.");
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700"
              >
                <Trash2 className="h-3 w-3" />
                <span>Lupakan</span>
              </button>
            </div>
          )}
        </div>
      )}

      {!btState.supported && (
        <Button
          type="button"
          onClick={handleTestBrowser}
          className="w-full h-10 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold gap-2 rounded-xl"
        >
          <Printer className="h-4 w-4" />
          <span>Tes Cetak Struk (Dialog Browser)</span>
        </Button>
      )}
    </AppModal>
  );
}
