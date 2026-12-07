"use client";

import React, { useState } from "react";
import { AppModal } from "@/components/shared/modal/AppModal";
import { DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer, MessageSquare, Check, Bluetooth, Loader2, Ban } from "lucide-react";
import { Transaction, ShopProfile } from "@/types";
import { formatRupiah } from "@/lib/utils";
import {
  DEFAULT_WA_RECEIPT_TEMPLATE,
  getEffectivePosConfig,
  renderWaTemplate,
} from "@/lib/posConfig";
import {
  isBluetoothPrintSupported,
  printReceiptBluetooth,
} from "@/lib/bluetoothPrinter";
import { toast } from "sonner";

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  transaction: Transaction | null;
  shopProfile: ShopProfile | null;
  customerPhone?: string;
}

export function ReceiptModal({
  isOpen,
  onClose,
  transaction,
  shopProfile,
  customerPhone,
}: ReceiptModalProps) {
  const [isPrintingBt, setIsPrintingBt] = useState(false);

  if (!transaction) return null;

  const isCancelled = transaction.status === "cancelled";
  const posConfig = getEffectivePosConfig(shopProfile);

  const handlePrint = () => {
    window.print();
  };

  const handleBluetoothPrint = async () => {
    try {
      setIsPrintingBt(true);
      await printReceiptBluetooth(transaction, shopProfile);
      toast.success("Struk berhasil dicetak ke Printer Bluetooth!");
    } catch (err: any) {
      toast.error(err?.message || "Gagal mencetak via Bluetooth.");
    } finally {
      setIsPrintingBt(false);
    }
  };

  const handleSendWhatsApp = () => {
    if (!transaction) return;

    const itemsText = transaction.items
      .map((it) => {
        const label = it.variantName ? `${it.productName} (${it.variantName})` : it.productName;
        const modStr =
          it.modifiers && it.modifiers.length > 0
            ? ` [+${it.modifiers.map((m) => m.name).join(", ")}]`
            : "";
        return `• ${label}${modStr} x${it.quantity} = ${formatRupiah(it.subtotal)}`;
      })
      .join("\n");

    const extraLines =
      (transaction.discount > 0 ? `Diskon: -${formatRupiah(transaction.discount)}\n` : "") +
      (transaction.taxAmount > 0
        ? `Pajak (${transaction.taxRate}%): ${formatRupiah(transaction.taxAmount)}\n`
        : "");

    const rawTemplate = posConfig.waReceiptTemplate.trim() || DEFAULT_WA_RECEIPT_TEMPLATE;
    const message =
      (isCancelled ? `*[TRANSAKSI DIBATALKAN / VOID]*\n` : "") +
      renderWaTemplate(rawTemplate, {
        nama_toko: shopProfile?.shopName || "STRUK PENJUALAN",
        nama_pelanggan: transaction.customerName || "Pelanggan",
        faktur: transaction.invoiceNumber,
        tanggal: new Date(transaction.date).toLocaleString("id-ID"),
        kasir: transaction.cashierName || shopProfile?.ownerName || "Kasir",
        daftar_item: itemsText,
        subtotal: formatRupiah(transaction.subtotal),
        rincian_tambahan: extraLines,
        total: formatRupiah(transaction.totalAmount),
        metode: transaction.paymentMethod.toUpperCase(),
        bayar: formatRupiah(transaction.amountPaid),
        kembalian: formatRupiah(transaction.changeAmount),
        footer: shopProfile?.receiptFooter || "Terima kasih atas kunjungan Anda!",
      });

    const cleanPhone = (customerPhone || "").replace(/\D/g, "");
    const formattedPhone = cleanPhone.startsWith("0")
      ? `62${cleanPhone.slice(1)}`
      : cleanPhone;

    const url = formattedPhone
      ? `https://api.whatsapp.com/send?phone=${formattedPhone}&text=${encodeURIComponent(message)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank");
  };

  return (
    <AppModal
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      size="sm"
      variant="dark-header"
      testId="receipt-modal"
      contentClassName="border-slate-700"
      bodyClassName="bg-slate-100 p-4 sm:p-5"
      footerClassName="bg-white border-t border-slate-200 p-3.5 sm:p-4"
      customHeader={
        <div className="bg-slate-900 px-5 pt-6 sm:pt-5 pb-4 text-center text-white">
          <div
            className={`mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-full ${
              isCancelled
                ? "bg-rose-500/20 text-rose-400"
                : "bg-emerald-500/20 text-emerald-400"
            }`}
          >
            {isCancelled ? <Ban className="h-5 w-5" /> : <Check className="h-5 w-5" />}
          </div>
          <DialogTitle className="text-base sm:text-lg font-extrabold text-white">
            {isCancelled ? "Transaksi Dibatalkan (VOID)" : "Transaksi Berhasil!"}
          </DialogTitle>
          <p className="text-xs text-slate-300 mt-0.5">
            Faktur: {transaction.invoiceNumber}
          </p>
        </div>
      }
      footer={
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="default"
              className="w-full gap-1.5 bg-slate-900 hover:bg-slate-800 text-xs font-bold"
              onClick={handlePrint}
            >
              <Printer className="h-4 w-4" />
              <span>Cetak Struk</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isPrintingBt || !isBluetoothPrintSupported()}
              className="w-full gap-1.5 border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100 text-xs font-bold"
              onClick={handleBluetoothPrint}
              title={
                isBluetoothPrintSupported()
                  ? "Cetak langsung ke Printer Thermal Bluetooth ESC/POS"
                  : "Web Bluetooth hanya tersedia di Chrome Android/Desktop"
              }
            >
              {isPrintingBt ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Bluetooth className="h-4 w-4" />
              )}
              <span>Bluetooth</span>
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              className="w-full gap-1.5 border-emerald-200 text-emerald-700 hover:bg-emerald-50 text-xs font-bold"
              onClick={handleSendWhatsApp}
            >
              <MessageSquare className="h-4 w-4" />
              <span>Kirim WA</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="w-full text-xs font-bold"
              onClick={onClose}
            >
              Selesai
            </Button>
          </div>
        </div>
      }
    >
      {/* Printable Receipt Paper Visual — block + mx-auto menjamin scroll vertikal 100% mulus */}
      <div
        id="printable-receipt"
        className="mx-auto w-full max-w-[320px] bg-white p-4 sm:p-5 rounded-xl shadow-md border border-slate-200 text-slate-800 text-[12px] font-mono leading-relaxed relative"
      >
            {isCancelled && (
              <div className="mb-2 rounded border border-rose-300 bg-rose-50 px-2 py-1 text-center text-[10px] font-bold text-rose-700">
                VOID / DIBATALKAN {transaction.voidReason ? `— ${transaction.voidReason}` : ""}
              </div>
            )}

            {/* Store Header */}
            <div className="text-center pb-3 border-b border-dashed border-slate-300">
              {posConfig.receiptShowLogo && shopProfile?.logoUrl && (
                <img
                  src={shopProfile.logoUrl}
                  alt={shopProfile.shopName || "Logo"}
                  className="h-12 w-12 object-contain mx-auto mb-1.5 rounded"
                />
              )}
              <h3 className="font-bold text-sm tracking-wider text-slate-950 uppercase">
                {shopProfile?.shopName || "TOKO UMKM"}
              </h3>
              {posConfig.receiptHeaderNote && (
                <p className="text-[10.5px] text-slate-600 mt-0.5">{posConfig.receiptHeaderNote}</p>
              )}
              {posConfig.receiptShowAddress && shopProfile?.address && (
                <p className="text-[11px] text-slate-600 mt-0.5">{shopProfile.address}</p>
              )}
              {posConfig.receiptShowPhone && shopProfile?.phoneNumber && (
                <p className="text-[11px] text-slate-600">Telp: {shopProfile.phoneNumber}</p>
              )}
            </div>

            {/* Meta Info */}
            <div className="py-2.5 border-b border-dashed border-slate-300 space-y-0.5 text-[11px]">
              <div className="flex justify-between">
                <span>No: {transaction.invoiceNumber}</span>
                <span>{new Date(transaction.date).toLocaleDateString("id-ID")}</span>
              </div>
              {posConfig.receiptShowCashier && (
                <div className="flex justify-between">
                  <span>Kasir: {transaction.cashierName || shopProfile?.ownerName || "Kasir"}</span>
                  <span>
                    {new Date(transaction.date).toLocaleTimeString("id-ID", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              )}
              {transaction.customerName && (
                <div className="flex justify-between font-semibold text-slate-900">
                  <span>Pelanggan:</span>
                  <span>{transaction.customerName}</span>
                </div>
              )}
              {transaction.stylistName && (
                <div className="flex justify-between text-slate-700">
                  <span>Kapster / Staf:</span>
                  <span>{transaction.stylistName}</span>
                </div>
              )}
            </div>

            {/* Items */}
            <div className="py-3 border-b border-dashed border-slate-300 space-y-2">
              {transaction.items.map((item, idx) => (
                <div key={idx} className="space-y-0.5">
                  <div className="font-semibold text-slate-900">
                    {item.productName}
                    {item.variantName ? ` (${item.variantName})` : ""}
                  </div>
                  {item.modifiers && item.modifiers.length > 0 && (
                    <div className="text-[10px] text-slate-500">
                      + {item.modifiers.map((m) => m.name).join(", ")}
                    </div>
                  )}
                  <div className="flex justify-between text-[11px] text-slate-600">
                    <span>
                      {item.quantity} x {formatRupiah(item.sellingPrice)}
                      {item.discount > 0 ? ` (disc: ${formatRupiah(item.discount)})` : ""}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatRupiah(item.subtotal)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Total Calculations */}
            <div className="py-2.5 border-b border-dashed border-slate-300 space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatRupiah(transaction.subtotal)}</span>
              </div>
              {transaction.taxAmount > 0 && (
                <div className="flex justify-between">
                  <span>Pajak ({transaction.taxRate}%)</span>
                  <span>{formatRupiah(transaction.taxAmount)}</span>
                </div>
              )}
              {transaction.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>
                    Diskon{transaction.promoCode ? ` (${transaction.promoCode})` : ""}
                  </span>
                  <span>-{formatRupiah(transaction.discount)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-sm text-slate-950 pt-1 border-t border-slate-200">
                <span>TOTAL</span>
                <span>{formatRupiah(transaction.totalAmount)}</span>
              </div>
              <div className="flex justify-between pt-1">
                <span>Metode ({transaction.paymentMethod.toUpperCase()})</span>
                <span>{formatRupiah(transaction.amountPaid)}</span>
              </div>
              <div className="flex justify-between font-semibold text-emerald-700">
                <span>Kembalian</span>
                <span>{formatRupiah(transaction.changeAmount)}</span>
              </div>
            </div>

            {/* Receipt Footer */}
            <div className="text-center pt-3 text-[10px] text-slate-500 space-y-1">
              {posConfig.receiptWifiName && (
                <p className="font-semibold text-slate-700">
                  Wi-Fi: {posConfig.receiptWifiName}
                  {posConfig.receiptWifiPassword ? ` • Pass: ${posConfig.receiptWifiPassword}` : ""}
                </p>
              )}
              {posConfig.receiptShowSocial && (shopProfile?.instagram || shopProfile?.tiktok) && (
                <p className="text-[9.5px] text-slate-600">
                  {[shopProfile.instagram, shopProfile.tiktok].filter(Boolean).join(" • ")}
                </p>
              )}
              <p className="italic">{shopProfile?.receiptFooter || "Terima kasih telah berbelanja!"}</p>
              {!shopProfile?.hideWatermark && (
                <p className="mt-0.5 text-[9px] not-italic text-slate-400">
                  Powered by POS UMKM Pro
                </p>
              )}
            </div>
      </div>
    </AppModal>
  );
}
