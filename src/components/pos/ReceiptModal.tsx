"use client";

import React, { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Printer,
  MessageSquare,
  Check,
  Bluetooth,
  Loader2,
  Ban,
  X,
  Settings2,
} from "lucide-react";
import { Transaction, ShopProfile } from "@/types";
import { formatRupiah } from "@/lib/utils";
import {
  DEFAULT_WA_RECEIPT_TEMPLATE,
  getEffectivePosConfig,
  renderWaTemplate,
} from "@/lib/posConfig";
import { getEffectiveCustomerConfig } from "@/lib/customerConfig";
import { useAuth } from "@/context/AuthContext";
import { createCustomer } from "@/services/firestore";
import {
  BluetoothPrinterState,
  connectBluetoothPrinter,
  getBluetoothPrinterState,
  printReceiptBluetooth,
  subscribeBluetoothPrinterState,
} from "@/lib/bluetoothPrinter";
import { printReceiptBrowser } from "@/lib/receiptPrinter";
import { PrinterQuickModal } from "@/components/pos/PrinterQuickModal";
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
  const { user, storeOwnerUid } = useAuth();
  const activeUid = storeOwnerUid || user?.uid || "";
  const [isPrintingBrowser, setIsPrintingBrowser] = useState(false);
  const [isPrintingBt, setIsPrintingBt] = useState(false);
  const [isPrinterSetupOpen, setIsPrinterSetupOpen] = useState(false);
  const [showQuickWaCapture, setShowQuickWaCapture] = useState(false);
  const [quickWaPhone, setQuickWaPhone] = useState("");
  const [quickWaName, setQuickWaName] = useState("");
  const [saveAsMember, setSaveAsMember] = useState(true);
  const [isSavingQuickWa, setIsSavingQuickWa] = useState(false);
  const [btState, setBtState] = useState<BluetoothPrinterState>(() =>
    getBluetoothPrinterState()
  );

  useEffect(() => {
    return subscribeBluetoothPrinterState(setBtState);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setShowQuickWaCapture(false);
      setQuickWaPhone("");
      setQuickWaName("");
      setSaveAsMember(true);
    }
  }, [isOpen, transaction?.id]);

  if (!transaction) return null;

  const isCancelled = transaction.status === "cancelled";
  const posConfig = getEffectivePosConfig(shopProfile);
  const customerConfig = getEffectiveCustomerConfig(shopProfile);
  const isBtConnected = btState.status === "connected" || btState.status === "printing";

  const handlePrint = async () => {
    try {
      setIsPrintingBrowser(true);
      await printReceiptBrowser(transaction, shopProfile);
    } catch (err: any) {
      toast.error(err?.message || "Gagal membuka jendela cetak struk.");
    } finally {
      setIsPrintingBrowser(false);
    }
  };

  const handleBluetoothPrint = async () => {
    try {
      setIsPrintingBt(true);
      await printReceiptBluetooth(transaction, shopProfile);
      toast.success(
        posConfig.receiptCopies === 2
          ? "2 salinan struk berhasil dicetak ke Printer Bluetooth!"
          : "Struk berhasil dicetak ke Printer Bluetooth!"
      );
    } catch (err: any) {
      toast.error(err?.message || "Gagal mencetak via Bluetooth.");
    } finally {
      setIsPrintingBt(false);
    }
  };

  const handleQuickConnectBt = async () => {
    try {
      const name = await connectBluetoothPrinter();
      toast.success(`Printer "${name}" terhubung & siap cetak!`);
    } catch (err: any) {
      toast.error(err?.message || "Gagal menyambungkan printer Bluetooth.");
    }
  };

  const openWhatsAppWithPhone = (targetPhone?: string) => {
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
      (transaction.pointsDiscountAmount && transaction.pointsDiscountAmount > 0
        ? `Tukar Poin (${transaction.pointsRedeemed || 0}): -${formatRupiah(transaction.pointsDiscountAmount)}\n`
        : "") +
      (transaction.taxAmount > 0
        ? `Pajak (${transaction.taxRate}%): ${formatRupiah(transaction.taxAmount)}\n`
        : "") +
      (transaction.pointsEarned && transaction.pointsEarned > 0
        ? `Poin Didapat: +${transaction.pointsEarned} Poin\n`
        : "");

    const rawTemplate = posConfig.waReceiptTemplate.trim() || DEFAULT_WA_RECEIPT_TEMPLATE;
    const message =
      (isCancelled ? `*[TRANSAKSI DIBATALKAN / VOID]*\n` : "") +
      renderWaTemplate(rawTemplate, {
        nama_toko: shopProfile?.shopName || "STRUK PENJUALAN",
        nama_pelanggan: quickWaName.trim() || transaction.customerName || "Pelanggan",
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

    const cleanPhone = (targetPhone ?? customerPhone ?? "").replace(/\D/g, "");
    const formattedPhone = cleanPhone.startsWith("0")
      ? `62${cleanPhone.slice(1)}`
      : cleanPhone;

    const url = formattedPhone
      ? `https://api.whatsapp.com/send?phone=${formattedPhone}&text=${encodeURIComponent(message)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank");
  };

  const handleSendWhatsApp = () => {
    if (
      !customerPhone &&
      !transaction.customerId &&
      customerConfig.enabled &&
      customerConfig.offerSaveOnReceiptWa &&
      !showQuickWaCapture
    ) {
      setShowQuickWaCapture(true);
      return;
    }
    openWhatsAppWithPhone(customerPhone);
  };

  const handleConfirmQuickWa = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = quickWaPhone.trim();
    if (saveAsMember && activeUid && (cleaned || quickWaName.trim())) {
      try {
        setIsSavingQuickWa(true);
        await createCustomer(activeUid, {
          name: quickWaName.trim() || `Pelanggan ${cleaned.slice(-4) || "WA"}`,
          ...(cleaned ? { phone: cleaned } : {}),
          tierId: customerConfig.tiers[0]?.id || "regular",
          loyaltyPoints: 0,
          visitCount: 1,
          totalDebt: 0,
          totalSpent: transaction.totalAmount,
        });
        toast.success("Nomor pelanggan berhasil disimpan ke daftar member!");
      } catch {
        // non-blocking, tetap lanjut kirim WA
      } finally {
        setIsSavingQuickWa(false);
      }
    }
    openWhatsAppWithPhone(cleaned);
    setShowQuickWaCapture(false);
  };

  return (
    <>
      <Dialog
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <DialogContent
          hideCloseButton
          mobileBehavior="center"
          data-testid="receipt-modal"
          className="p-0 pb-0 sm:p-0 sm:pb-0 gap-0 overflow-hidden w-[calc(100%-1.5rem)] max-w-[344px] max-h-[92dvh] sm:max-h-[88dvh] rounded-2xl border border-slate-200/80 bg-white shadow-2xl grid grid-rows-[minmax(0,1fr)_auto]"
        >
          <DialogTitle className="sr-only">
            {isCancelled
              ? `Struk VOID ${transaction.invoiceNumber}`
              : `Struk Transaksi ${transaction.invoiceNumber}`}
          </DialogTitle>

          {/* ZONE 1: PURE MINIMALIST RECEIPT PAPER (ZERO OUTER FRAME, FULL VERTICAL SCROLL) */}
          <div className="min-h-0 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch] bg-white">
            {/* Subtle inline status & close bar flush on receipt top */}
            <div className="print-hide flex items-center justify-between px-4 pt-3 pb-1">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold tracking-tight ${
                  isCancelled
                    ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200/80"
                    : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80"
                }`}
              >
                {isCancelled ? (
                  <>
                    <Ban className="h-3 w-3" />
                    <span>Dibatalkan (VOID)</span>
                  </>
                ) : (
                  <>
                    <Check className="h-3 w-3" />
                    <span>Transaksi Lunas</span>
                  </>
                )}
              </span>

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup struk"
                className="touch-press flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Clean Printable Thermal Receipt Content */}
            <div
              id="printable-receipt"
              className="px-5 pt-2 pb-5 bg-white text-slate-800 text-[12px] font-mono leading-relaxed"
            >
              {isCancelled && (
                <div className="mb-2.5 rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 py-1.5 text-center text-[10px] font-bold text-rose-700">
                  VOID / DIBATALKAN {transaction.voidReason ? `— ${transaction.voidReason}` : ""}
                </div>
              )}

              {/* Store Header */}
              <div className="text-center pb-3 border-b border-dashed border-slate-300">
                {posConfig.receiptShowLogo && shopProfile?.logoUrl && (
                  <img
                    src={shopProfile.logoUrl}
                    alt={shopProfile.shopName || "Logo"}
                    className="h-11 w-11 object-contain mx-auto mb-1.5 rounded"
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
                  <p className="text-[11px] text-slate-500">Telp: {shopProfile.phoneNumber}</p>
                )}
              </div>

              {/* Meta Info */}
              <div className="py-2.5 border-b border-dashed border-slate-300 space-y-0.5 text-[11px]">
                <div className="flex justify-between gap-2">
                  <span className="truncate">No: {transaction.invoiceNumber}</span>
                  <span className="shrink-0">
                    {new Date(transaction.date).toLocaleDateString("id-ID")}
                  </span>
                </div>
                {posConfig.receiptShowCashier ? (
                  <div className="flex justify-between gap-2">
                    <span className="truncate">
                      Kasir: {transaction.cashierName || shopProfile?.ownerName || "Kasir"}
                    </span>
                    <span className="shrink-0">
                      {new Date(transaction.date).toLocaleTimeString("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                ) : (
                  <div className="flex justify-between gap-2">
                    <span>Waktu</span>
                    <span>
                      {new Date(transaction.date).toLocaleTimeString("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                )}
                {transaction.customerName && (
                  <div className="flex justify-between gap-2 font-semibold text-slate-900">
                    <span>Pelanggan</span>
                    <span className="truncate">{transaction.customerName}</span>
                  </div>
                )}
                {transaction.stylistName && (
                  <div className="flex justify-between gap-2 text-slate-700">
                    <span>Kapster / Staf</span>
                    <span className="truncate">{transaction.stylistName}</span>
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
                    <div className="flex justify-between gap-2 text-[11px] text-slate-600">
                      <span>
                        {item.quantity} x {formatRupiah(item.sellingPrice)}
                        {item.discount > 0 ? ` (disc ${formatRupiah(item.discount)})` : ""}
                      </span>
                      <span className="font-semibold text-slate-900 shrink-0">
                        {formatRupiah(item.subtotal)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div className="py-2.5 border-b border-dashed border-slate-300 space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatRupiah(transaction.subtotal)}</span>
                </div>
                {transaction.taxAmount > 0 && (
                  <div className="flex justify-between">
                    <span>
                      Pajak ({transaction.taxRate}%{posConfig.taxMode === "inclusive" ? " incl." : ""})
                    </span>
                    <span>{formatRupiah(transaction.taxAmount)}</span>
                  </div>
                )}
                {transaction.discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>
                      Diskon
                      {transaction.customerTierName
                        ? ` (${transaction.customerTierName})`
                        : transaction.promoCode
                        ? ` (${transaction.promoCode})`
                        : ""}
                    </span>
                    <span>-{formatRupiah(transaction.discount)}</span>
                  </div>
                )}
                {transaction.pointsDiscountAmount && transaction.pointsDiscountAmount > 0 ? (
                  <div className="flex justify-between text-purple-700">
                    <span>Tukar {transaction.pointsRedeemed || 0} Poin</span>
                    <span>-{formatRupiah(transaction.pointsDiscountAmount)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between font-bold text-sm text-slate-950 pt-1.5 mt-1 border-t border-slate-200">
                  <span>TOTAL</span>
                  <span>{formatRupiah(transaction.totalAmount)}</span>
                </div>
                <div className="flex justify-between pt-0.5">
                  <span>Metode ({transaction.paymentMethod.toUpperCase()})</span>
                  <span>{formatRupiah(transaction.amountPaid)}</span>
                </div>
                <div className="flex justify-between font-semibold text-emerald-700">
                  <span>Kembalian</span>
                  <span>{formatRupiah(transaction.changeAmount)}</span>
                </div>
                {transaction.pointsEarned && transaction.pointsEarned > 0 ? (
                  <div className="flex justify-between text-purple-700 font-semibold pt-0.5">
                    <span>Poin Didapat</span>
                    <span>+{transaction.pointsEarned} Poin</span>
                  </div>
                ) : null}
              </div>

              {/* Footer */}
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
                <p className="italic">
                  {shopProfile?.receiptFooter || "Terima kasih telah berbelanja!"}
                </p>
                {!shopProfile?.hideWatermark && (
                  <p className="mt-0.5 text-[9px] not-italic text-slate-400">
                    Powered by POS UMKM Pro
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* ZONE 2: COMPACT STICKY ACTION DOCK */}
          <div className="print-hide shrink-0 border-t border-dashed border-slate-200 bg-slate-50/80 px-3.5 py-3 space-y-2">
            {/* Inline Quick WA Capture + Save as Customer */}
            {showQuickWaCapture && (
              <form
                onSubmit={handleConfirmQuickWa}
                className="rounded-xl border border-emerald-200 bg-white p-2.5 space-y-2 text-xs shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-emerald-900 text-[11px]">
                    Kirim Struk WA &amp; Simpan Pelanggan
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowQuickWaCapture(false)}
                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="tel"
                    autoFocus
                    value={quickWaPhone}
                    onChange={(e) => setQuickWaPhone(e.target.value)}
                    placeholder="No. WA (0812...)"
                    className="h-8 rounded-lg border border-slate-200 px-2 text-[11px] font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <input
                    type="text"
                    value={quickWaName}
                    onChange={(e) => setQuickWaName(e.target.value)}
                    placeholder="Nama (opsional)"
                    className="h-8 rounded-lg border border-slate-200 px-2 text-[11px] focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveAsMember}
                      onChange={(e) => setSaveAsMember(e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-emerald-600"
                    />
                    <span>Simpan jadi pelanggan</span>
                  </label>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setShowQuickWaCapture(false);
                        openWhatsAppWithPhone("");
                      }}
                      className="h-7 px-2 text-[10.5px] text-slate-500"
                    >
                      Lewati
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={isSavingQuickWa}
                      className="h-7 px-2.5 text-[10.5px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
                    >
                      {isSavingQuickWa ? <Loader2 className="h-3 w-3 animate-spin" /> : "Kirim WA"}
                    </Button>
                  </div>
                </div>
              </form>
            )}

            {/* Compact Bluetooth Ready Bar */}
            {btState.supported && (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-white border border-slate-200/80 px-2.5 py-1.5 text-[11px]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      isBtConnected
                        ? "bg-emerald-500 animate-pulse"
                        : btState.lastKnownName
                        ? "bg-amber-500"
                        : "bg-slate-300"
                    }`}
                  />
                  <span className="truncate font-semibold text-slate-700">
                    {isBtConnected
                      ? `Siap: ${btState.deviceName}`
                      : btState.lastKnownName
                      ? `${btState.lastKnownName} (Siaga)`
                      : "Bluetooth belum terhubung"}
                  </span>
                </div>
                {isBtConnected || btState.lastKnownName ? (
                  <button
                    type="button"
                    onClick={() => setIsPrinterSetupOpen(true)}
                    className="inline-flex items-center gap-1 text-[10.5px] font-bold text-blue-600 hover:text-blue-700 shrink-0 cursor-pointer"
                  >
                    <Settings2 className="h-3 w-3" />
                    <span>Atur</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleQuickConnectBt}
                    className="text-[10.5px] font-bold text-blue-600 hover:text-blue-700 shrink-0 cursor-pointer"
                  >
                    Hubungkan
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              <Button
                type="button"
                variant="default"
                disabled={isPrintingBrowser}
                className="w-full h-9 gap-1.5 bg-slate-900 hover:bg-slate-800 text-xs font-bold rounded-xl"
                onClick={handlePrint}
              >
                {isPrintingBrowser ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Printer className="h-3.5 w-3.5" />
                )}
                <span>Cetak Struk</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isPrintingBt || !btState.supported}
                className={`w-full h-9 gap-1.5 text-xs font-bold rounded-xl ${
                  isBtConnected
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    : "border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100"
                }`}
                onClick={handleBluetoothPrint}
                title={
                  btState.supported
                    ? isBtConnected
                      ? `Cetak instan ke ${btState.deviceName}`
                      : "Sambungkan & cetak ke Printer Thermal Bluetooth"
                    : "Web Bluetooth hanya tersedia di Chrome Android/Desktop"
                }
              >
                {isPrintingBt || btState.status === "reconnecting" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Bluetooth className="h-3.5 w-3.5" />
                )}
                <span>{isBtConnected ? "Cetak BT" : "Bluetooth"}</span>
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <Button
                type="button"
                variant="outline"
                className="w-full h-8.5 gap-1.5 border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50 text-xs font-bold rounded-xl"
                onClick={handleSendWhatsApp}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Kirim WA</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="w-full h-8.5 text-xs font-bold rounded-xl"
                onClick={onClose}
              >
                Selesai
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <PrinterQuickModal
        isOpen={isPrinterSetupOpen}
        onClose={() => setIsPrinterSetupOpen(false)}
        shopProfile={shopProfile}
      />
    </>
  );
}
