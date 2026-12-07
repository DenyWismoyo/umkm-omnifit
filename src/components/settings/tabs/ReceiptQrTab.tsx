"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ShopPosConfig } from "@/types";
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
  Receipt,
  QrCode,
  ExternalLink,
  Tv,
  Printer,
  Bluetooth,
  Wifi,
  Eye,
  Loader2,
  CheckCircle2,
  RefreshCw,
  Unplug,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

interface ReceiptQrTabProps {
  formData: any;
  setFormData: React.Dispatch<React.SetStateAction<any>>;
  shopProfile: any;
  setIsQrModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

export function ReceiptQrTab({
  formData,
  setFormData,
  shopProfile,
  setIsQrModalOpen,
}: ReceiptQrTabProps) {
  const [btState, setBtState] = useState<BluetoothPrinterState>(() =>
    getBluetoothPrinterState()
  );
  const [isConnectingBt, setIsConnectingBt] = useState(false);
  const [isTestingBt, setIsTestingBt] = useState(false);

  useEffect(() => {
    return subscribeBluetoothPrinterState(setBtState);
  }, []);

  const posConfig: Required<ShopPosConfig> = formData.posConfig;

  const updatePosConfig = (patch: Partial<ShopPosConfig>) => {
    setFormData((prev: any) => ({
      ...prev,
      posConfig: {
        ...prev.posConfig,
        ...patch,
      },
    }));
  };

  const handleConnectBt = async () => {
    try {
      setIsConnectingBt(true);
      const name = await connectBluetoothPrinter();
      toast.success(`Printer Bluetooth "${name}" berhasil terhubung & siap cetak!`);
    } catch (err: any) {
      toast.error(err?.message || "Gagal menyambungkan printer Bluetooth.");
    } finally {
      setIsConnectingBt(false);
    }
  };

  const handleReconnectBt = async () => {
    try {
      setIsConnectingBt(true);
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
      setIsConnectingBt(false);
    }
  };

  const handleTestPrintBt = async () => {
    try {
      setIsTestingBt(true);
      await printTestReceiptBluetooth({
        ...(shopProfile || {}),
        ...formData,
      });
      toast.success("Struk uji coba berhasil dicetak ke Printer Bluetooth!");
    } catch (err: any) {
      toast.error(err?.message || "Gagal mencetak struk uji coba.");
    } finally {
      setIsTestingBt(false);
    }
  };

  const handleTestPrintBrowser = async () => {
    try {
      await printTestReceiptBrowser({
        ...(shopProfile || {}),
        ...formData,
      });
    } catch {
      toast.error("Gagal membuka dialog cetak browser.");
    }
  };

  const btSupported = btState.supported;
  const isBtConnected = btState.status === "connected" || btState.status === "printing";
  const printerName = btState.deviceName;

  return (
    <div className="animate-in fade-in duration-200 space-y-5">
      {/* 1. Kustomisasi Struk + Live Preview */}
      <Card>
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="text-sm sm:text-base flex items-center gap-2">
            <Receipt className="h-4 w-4 text-teal-600" />
            <span>Kustomisasi Format Struk Thermal &amp; Live Preview</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Atur informasi yang tampil di kertas struk (58mm/80mm) termasuk info Wi-Fi, header tambahan &amp; jumlah salinan.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-4 text-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Form Controls */}
            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Ukuran Kertas Thermal
                  </label>
                  <select
                    value={formData.paperSize}
                    onChange={(e) =>
                      setFormData({ ...formData, paperSize: e.target.value as any })
                    }
                    className="w-full h-9 rounded-xl border border-slate-200 bg-white text-slate-900 px-3 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="58mm">58 mm (Portable / Bluetooth)</option>
                    <option value="80mm">80 mm (Lebar / Desktop)</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Jumlah Salinan Cetak
                  </label>
                  <select
                    value={posConfig.receiptCopies}
                    onChange={(e) =>
                      updatePosConfig({ receiptCopies: Number(e.target.value) === 2 ? 2 : 1 })
                    }
                    className="w-full h-9 rounded-xl border border-slate-200 bg-white text-slate-900 px-3 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value={1}>1x Salinan (Pelanggan saja)</option>
                    <option value={2}>2x Salinan (Pelanggan + Arsip Kasir)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Catatan Header Tambahan (Di bawah Nama Toko)
                </label>
                <Input
                  value={posConfig.receiptHeaderNote}
                  onChange={(e) => updatePosConfig({ receiptHeaderNote: e.target.value })}
                  placeholder="Contoh: 100% Halal • Buka 08.00 - 22.00"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Catatan Kaki Struk (Footer Message)
                </label>
                <Input
                  value={formData.receiptFooter}
                  onChange={(e) =>
                    setFormData({ ...formData, receiptFooter: e.target.value })
                  }
                  placeholder="Terima kasih atas kunjungan Anda!"
                />
              </div>

              {/* Info Wi-Fi Kafe/Resto */}
              <div className="rounded-2xl border border-blue-200/80 bg-blue-50/30 p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 font-bold text-slate-800">
                  <Wifi className="h-3.5 w-3.5 text-blue-600" />
                  <span>Info Wi-Fi Pelanggan di Struk (Opsional)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <Input
                    value={posConfig.receiptWifiName}
                    onChange={(e) => updatePosConfig({ receiptWifiName: e.target.value })}
                    placeholder="Nama Wi-Fi (SSID)"
                    className="bg-white h-9 text-xs"
                  />
                  <Input
                    value={posConfig.receiptWifiPassword}
                    onChange={(e) => updatePosConfig({ receiptWifiPassword: e.target.value })}
                    placeholder="Password Wi-Fi"
                    className="bg-white h-9 text-xs font-mono"
                  />
                </div>
              </div>

              {/* Checklist Elemen Struk */}
              <div className="space-y-2">
                <label className="font-bold text-slate-700 block">
                  Elemen yang Ditampilkan pada Struk:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { key: "receiptShowLogo", label: "Logo Toko" },
                    { key: "receiptShowAddress", label: "Alamat Toko" },
                    { key: "receiptShowPhone", label: "Nomor WA / Telp" },
                    { key: "receiptShowCashier", label: "Nama Kasir" },
                    { key: "receiptShowSocial", label: "Instagram / TikTok" },
                    { key: "autoShowReceiptModal", label: "Auto-Buka Struk Pasca Bayar" },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 cursor-pointer hover:bg-slate-100/60"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean((posConfig as any)[item.key])}
                        onChange={(e) =>
                          updatePosConfig({ [item.key]: e.target.checked } as Partial<ShopPosConfig>)
                        }
                        className="h-3.5 w-3.5 rounded accent-emerald-600 cursor-pointer"
                      />
                      <span className="text-[11px] font-semibold text-slate-700">
                        {item.label}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Live Thermal Receipt Preview */}
            <div className="lg:col-span-5 rounded-2xl bg-slate-900 p-4 space-y-3 border border-slate-800 shadow-lg">
              <div className="flex items-center justify-between text-white text-[11px]">
                <span className="font-bold flex items-center gap-1.5 text-emerald-400">
                  <Eye className="h-3.5 w-3.5" />
                  <span>Live Preview Struk</span>
                </span>
                <span className="font-mono bg-slate-800 px-2 py-0.5 rounded text-[10px] text-slate-300">
                  {formData.paperSize} • {posConfig.receiptCopies}x
                </span>
              </div>

              <div
                className={`mx-auto bg-white rounded-lg p-4 text-slate-800 font-mono text-[10.5px] leading-relaxed shadow-md transition-all ${
                  formData.paperSize === "80mm" ? "max-w-[300px]" : "max-w-[240px]"
                }`}
              >
                <div className="text-center pb-2 border-b border-dashed border-slate-300 space-y-0.5">
                  {posConfig.receiptShowLogo && formData.logoUrl && (
                    <img
                      src={formData.logoUrl}
                      alt="Logo"
                      className="h-10 w-10 object-contain mx-auto mb-1 rounded"
                    />
                  )}
                  <div className="font-bold text-xs text-slate-950 uppercase">
                    {formData.shopName || "NAMA TOKO ANDA"}
                  </div>
                  {posConfig.receiptHeaderNote && (
                    <div className="text-[9.5px] text-slate-600">{posConfig.receiptHeaderNote}</div>
                  )}
                  {posConfig.receiptShowAddress && formData.address && (
                    <div className="text-[9.5px] text-slate-500">{formData.address}</div>
                  )}
                  {posConfig.receiptShowPhone && formData.phoneNumber && (
                    <div className="text-[9.5px] text-slate-500">Telp: {formData.phoneNumber}</div>
                  )}
                </div>

                <div className="py-1.5 border-b border-dashed border-slate-300 text-[9.5px] space-y-0.5">
                  <div className="flex justify-between">
                    <span>No: {posConfig.invoicePrefix || "INV"}-001</span>
                    <span>12:30</span>
                  </div>
                  {posConfig.receiptShowCashier && (
                    <div>Kasir: {formData.ownerName || "Owner"}</div>
                  )}
                </div>

                <div className="py-2 border-b border-dashed border-slate-300 space-y-1 text-[10px]">
                  <div className="font-bold">Es Kopi Susu Aren</div>
                  <div className="flex justify-between text-slate-600">
                    <span>2 x Rp 18.000</span>
                    <span className="font-bold text-slate-900">Rp 36.000</span>
                  </div>
                </div>

                <div className="py-1.5 border-b border-dashed border-slate-300 text-[10px] space-y-0.5">
                  {formData.taxPercentage > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Pajak ({formData.taxPercentage}%)</span>
                      <span>
                        Rp {Math.round((36000 * formData.taxPercentage) / 100).toLocaleString("id-ID")}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-xs text-slate-950">
                    <span>TOTAL</span>
                    <span>
                      Rp{" "}
                      {(
                        36000 +
                        (posConfig.taxMode === "exclusive"
                          ? Math.round((36000 * formData.taxPercentage) / 100)
                          : 0)
                      ).toLocaleString("id-ID")}
                    </span>
                  </div>
                </div>

                <div className="pt-2 text-center text-[9.5px] text-slate-500 space-y-1">
                  {posConfig.receiptWifiName && (
                    <div className="font-semibold text-slate-700">
                      Wi-Fi: {posConfig.receiptWifiName}
                      {posConfig.receiptWifiPassword ? ` / ${posConfig.receiptWifiPassword}` : ""}
                    </div>
                  )}
                  {posConfig.receiptShowSocial && (formData.instagram || formData.tiktok) && (
                    <div className="text-[9px] text-slate-600">
                      {[formData.instagram, formData.tiktok].filter(Boolean).join(" • ")}
                    </div>
                  )}
                  <p className="italic">
                    {formData.receiptFooter || "Terima kasih atas kunjungan Anda!"}
                  </p>
                  {!formData.hideWatermark && (
                    <p className="text-[8.5px] text-slate-400">Powered by POS UMKM Pro</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Panel Printer Thermal Bluetooth */}
      <Card className="border-blue-200/80 bg-gradient-to-br from-blue-50/30 to-white">
        <CardHeader className="pb-3 border-b border-blue-100">
          <CardTitle className="text-sm sm:text-base flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-slate-900">
              <Bluetooth className="h-4 w-4 text-blue-600" />
              <span>Printer Thermal Bluetooth (ESC/POS)</span>
            </div>
            {isBtConnected && printerName ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-[10.5px] font-bold">
                <CheckCircle2 className="h-3 w-3" />
                Siap: {printerName}
              </span>
            ) : btState.lastKnownName ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 text-[10.5px] font-bold">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                Siaga: {btState.lastKnownName}
              </span>
            ) : (
              <span className="text-[10.5px] font-semibold text-slate-500">
                Belum terhubung
              </span>
            )}
          </CardTitle>
          <CardDescription className="text-xs">
            Mendukung printer thermal 58mm/80mm (RPP02N, Eppos, Panda, VSC, Zjiang, Xprinter, Iware, Kassen) dengan auto-reconnect agar selalu siap saat transaksi.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {!isBtConnected && btState.lastKnownName && (
              <Button
                type="button"
                size="sm"
                disabled={!btSupported || isConnectingBt}
                onClick={handleReconnectBt}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold gap-1.5"
              >
                {isConnectingBt ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                <span>Sambung Ulang ({btState.lastKnownName})</span>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!btSupported || isConnectingBt}
              onClick={handleConnectBt}
              className="bg-white border-blue-300 text-blue-800 hover:bg-blue-50 font-bold gap-1.5"
            >
              {isConnectingBt ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Bluetooth className="h-3.5 w-3.5" />
              )}
              <span>{printerName || btState.lastKnownName ? "Ganti Printer Bluetooth" : "Sambungkan Printer"}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!btSupported || isTestingBt}
              onClick={handleTestPrintBt}
              className="bg-slate-900 hover:bg-slate-800 text-white font-bold gap-1.5"
            >
              {isTestingBt ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Printer className="h-3.5 w-3.5" />
              )}
              <span>Tes Cetak Bluetooth</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleTestPrintBrowser}
              className="bg-white border-slate-300 text-slate-700 hover:bg-slate-50 font-bold gap-1.5"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Tes Print Biasa</span>
            </Button>
            {isBtConnected && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  disconnectBluetoothPrinter();
                  toast.info("Koneksi Bluetooth diputus sementara.");
                }}
                className="bg-white border-amber-200 text-amber-700 hover:bg-amber-50 font-bold gap-1.5"
              >
                <Unplug className="h-3.5 w-3.5" />
                <span>Putuskan</span>
              </Button>
            )}
            {btState.lastKnownName && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  forgetBluetoothPrinter();
                  toast.info("Riwayat printer Bluetooth dihapus.");
                }}
                className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 font-bold gap-1"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Lupakan</span>
              </Button>
            )}
          </div>
          {!btSupported && (
            <p className="text-[11px] text-amber-700">
              Web Bluetooth tidak aktif di browser ini (gunakan Google Chrome Android/Desktop untuk Bluetooth, atau gunakan tombol Tes Print Biasa untuk printer USB/Wi-Fi).
            </p>
          )}
        </CardContent>
      </Card>

      {/* 3. Katalog Online & QR Meja */}
      <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50/40 to-teal-50/30 shadow-sm">
        <CardHeader className="pb-3 border-b border-emerald-100/80">
          <CardTitle className="text-sm sm:text-base flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-950 font-black">
              <QrCode className="h-4 w-4 text-emerald-600" />
              <span>Katalog Online &amp; QR Meja (Self-Order In-App)</span>
            </div>
            <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
              Gratis &amp; Cepat
            </span>
          </CardTitle>
          <CardDescription className="text-xs text-slate-600">
            Pelanggan kafe / warung Anda bisa scan barcode QR di meja untuk melihat menu, memilih pesanan, dan langsung kirim pesanan ke Kasir Toko tanpa antre.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-4 text-xs space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3.5 bg-white rounded-2xl border border-slate-200">
            <div className="space-y-0.5 min-w-0">
              <span className="font-extrabold text-slate-900 block text-xs">
                Link Menu Digital Toko Anda:
              </span>
              <code className="text-[11px] font-mono text-emerald-700 font-bold block truncate">
                /menu/{shopProfile?.storeCode || "KODE-TOKO"}
              </code>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const code = shopProfile?.storeCode;
                  if (code) window.open(`/menu/${code}`, "_blank");
                  else toast.error("Simpan profil toko terlebih dahulu.");
                }}
                className="touch-press text-xs font-bold gap-1.5 h-9"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Buka Menu</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const code = shopProfile?.storeCode;
                  if (code) window.open(`/display/${code}`, "_blank");
                  else toast.error("Simpan profil toko terlebih dahulu.");
                }}
                className="touch-press text-xs font-bold gap-1.5 h-9"
              >
                <Tv className="h-3.5 w-3.5 text-emerald-600" />
                <span>Layar TV Antrean</span>
              </Button>

              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={() => setIsQrModalOpen(true)}
                className="touch-press text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 h-9 shadow-xs"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Cetak Stand QR Meja</span>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
