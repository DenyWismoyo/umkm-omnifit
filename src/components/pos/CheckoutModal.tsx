"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { AppModal } from "@/components/shared/modal/AppModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Banknote,
  QrCode,
  CreditCard,
  UserCheck,
  UserPlus,
  Users,
  Gift,
  X,
  AlertCircle,
  CheckCircle,
  Loader2,
  Receipt,
  Sparkles,
  Copy,
  Settings,
  ExternalLink,
  Delete,
} from "lucide-react";
import { CartItem, Customer, IndustryPack, PaymentMethod, ShopProfile, Stylist, Transaction } from "@/types";
import { formatRupiah, generateInvoiceNumber } from "@/lib/utils";
import { getEffectivePosConfig, playPosBeep } from "@/lib/posConfig";
import {
  calculateEarnedPoints,
  getEffectiveCustomerConfig,
  getTierBadgeClasses,
  resolveCustomerTier,
} from "@/lib/customerConfig";
import { CustomerPickerModal } from "@/components/pos/CustomerPickerModal";
import confetti from "canvas-confetti";
import { toast } from "sonner";

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  subtotal: number;
  discount: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  customers: Customer[];
  userId: string;
  shopProfile: ShopProfile | null;
  onProcessCheckout: (trxData: Omit<Transaction, "id">) => Promise<Transaction>;
  onSuccess: (completedTrx: Transaction, customerPhone?: string) => void;
  cashierName?: string;
  activeShiftId?: string;
  promoCode?: string;
  promoDiscount?: number;
  memberDiscountAmount?: number;
  memberTierName?: string;
  selectedCustomer?: Customer | null;
  onSelectCustomer?: (customer: Customer | null) => void;
  onCustomerCreated?: (customer: Customer) => void;
  stylists?: Stylist[];
  activeIndustry?: IndustryPack;
}

export function CheckoutModal({
  isOpen,
  onClose,
  cart,
  subtotal,
  discount,
  taxRate,
  taxAmount,
  totalAmount,
  customers,
  userId,
  shopProfile,
  onProcessCheckout,
  onSuccess,
  cashierName,
  activeShiftId,
  promoCode,
  promoDiscount,
  memberDiscountAmount = 0,
  memberTierName,
  selectedCustomer,
  onSelectCustomer,
  onCustomerCreated,
  stylists = [],
  activeIndustry,
}: CheckoutModalProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [amountPaidInput, setAmountPaidInput] = useState<string>(totalAmount.toString());
  const [isFreshAmount, setIsFreshAmount] = useState<boolean>(true);
  const [localCustomer, setLocalCustomer] = useState<Customer | null>(selectedCustomer || null);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [redeemPointsEnabled, setRedeemPointsEnabled] = useState(false);
  const [selectedStylistId, setSelectedStylistId] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const posConfig = useMemo(() => getEffectivePosConfig(shopProfile), [shopProfile]);
  const customerConfig = useMemo(() => getEffectiveCustomerConfig(shopProfile), [shopProfile]);
  const enabledMethods = posConfig.enabledPaymentMethods;

  const activeCustomer = selectedCustomer !== undefined ? selectedCustomer : localCustomer;
  const setActiveCustomer = (cust: Customer | null) => {
    setLocalCustomer(cust);
    onSelectCustomer?.(cust);
    setRedeemPointsEnabled(false);
  };

  const activeTier = useMemo(
    () => resolveCustomerTier(activeCustomer, customerConfig),
    [activeCustomer, customerConfig]
  );

  // Kalkulasi tukar poin loyalty
  const availablePoints = activeCustomer?.loyaltyPoints || 0;
  const canRedeemPoints =
    customerConfig.enabled &&
    customerConfig.enableLoyaltyPoints &&
    Boolean(activeCustomer) &&
    availablePoints >= customerConfig.minPointsToRedeem &&
    totalAmount > 0;

  const maxRedeemablePoints = useMemo(() => {
    if (!canRedeemPoints || customerConfig.pointRedeemValue <= 0) return 0;
    const maxByTotal = Math.floor(totalAmount / customerConfig.pointRedeemValue);
    return Math.min(availablePoints, maxByTotal);
  }, [canRedeemPoints, availablePoints, totalAmount, customerConfig.pointRedeemValue]);

  const pointsRedeemed = redeemPointsEnabled && canRedeemPoints ? maxRedeemablePoints : 0;
  const pointsDiscountAmount = pointsRedeemed * customerConfig.pointRedeemValue;
  const effectiveTotalAmount = Math.max(0, totalAmount - pointsDiscountAmount);

  const pointsEarned = useMemo(() => {
    if (!activeCustomer || !customerConfig.enabled || !customerConfig.enableLoyaltyPoints) return 0;
    return calculateEarnedPoints(effectiveTotalAmount, activeTier, customerConfig);
  }, [activeCustomer, effectiveTotalAmount, activeTier, customerConfig]);

  // Validasi aturan kasbon & limit kredit pelanggan
  const debtLimit = useMemo(() => {
    if (!activeCustomer) return 0;
    if (typeof activeCustomer.creditLimit === "number" && activeCustomer.creditLimit > 0) {
      return activeCustomer.creditLimit;
    }
    return activeTier?.maxDebtLimit || 0;
  }, [activeCustomer, activeTier]);

  const isDebtBlockedByTier = Boolean(activeCustomer && activeTier && !activeTier.allowDebt);
  const isDebtOverLimit = Boolean(
    activeCustomer && debtLimit > 0 && activeCustomer.totalDebt + effectiveTotalAmount > debtLimit
  );

  useEffect(() => {
    if (isOpen) {
      setPaymentMethod(enabledMethods[0] || "cash");
      setLocalCustomer(selectedCustomer || null);
      setRedeemPointsEnabled(false);
      setSelectedStylistId("");
      setNotes("");
    }
  }, [isOpen, enabledMethods, selectedCustomer]);

  useEffect(() => {
    if (isOpen) {
      setAmountPaidInput(effectiveTotalAmount.toString());
      setIsFreshAmount(true);
    }
  }, [isOpen, effectiveTotalAmount]);

  const handleNumpadInput = useCallback(
    (token: string) => {
      setAmountPaidInput((prev) => {
        if (token === "C") {
          setIsFreshAmount(false);
          return "";
        }
        if (token === "BACK") {
          if (isFreshAmount) {
            setIsFreshAmount(false);
            return "";
          }
          return prev.slice(0, -1);
        }
        const base = isFreshAmount ? "" : prev;
        setIsFreshAmount(false);
        const next = `${base}${token}`.replace(/^0+(?=\d)/, "");
        // Batas aman maksimal 11 digit (Rp 99 Miliar)
        if (next.length > 11) return prev;
        return next;
      });
    },
    [isFreshAmount]
  );

  // Dukungan keyboard fisik (Desktop/Laptop) tanpa memicu keyboard virtual HP/Tablet
  useEffect(() => {
    if (!isOpen || paymentMethod !== "cash" || isPickerOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleNumpadInput(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleNumpadInput("BACK");
      } else if (e.key === "Delete" || e.key === "c" || e.key === "C") {
        e.preventDefault();
        handleNumpadInput("C");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, paymentMethod, isPickerOpen, handleNumpadInput]);

  const numAmountPaid = Number(amountPaidInput) || 0;
  const changeAmount =
    paymentMethod === "cash" ? Math.max(0, numAmountPaid - effectiveTotalAmount) : 0;
  const isCashInsufficient = paymentMethod === "cash" && numAmountPaid < effectiveTotalAmount;

  // Preset pecahan uang tunai (menggunakan kustomisasi Pengaturan Operasional POS)
  const getCashPresets = () => {
    const presets: number[] = [effectiveTotalAmount]; // Uang Pas
    for (const customVal of posConfig.quickCashPresets) {
      if (customVal > effectiveTotalAmount && !presets.includes(customVal)) {
        presets.push(customVal);
      }
    }
    for (const step of [10000, 20000, 50000, 100000]) {
      const nextRounded = Math.ceil(effectiveTotalAmount / step) * step;
      if (nextRounded > effectiveTotalAmount && !presets.includes(nextRounded)) {
        presets.push(nextRounded);
      }
    }
    return presets.slice(0, 4);
  };

  const handleCheckout = async () => {
    if (cart.length === 0) {
      toast.error("Keranjang belanja kosong.");
      return;
    }

    if (customerConfig.enabled && customerConfig.posPromptMode === "required" && !activeCustomer) {
      toast.warning("Pelanggan wajib dipilih atau didaftarkan terlebih dahulu.");
      setIsPickerOpen(true);
      return;
    }

    if (paymentMethod === "cash" && numAmountPaid < effectiveTotalAmount) {
      toast.error("Uang pembayaran kurang dari total belanja!");
      return;
    }

    if (paymentMethod === "debt") {
      if (!activeCustomer) {
        toast.error("Untuk transaksi Kasbon / Piutang, silakan pilih atau daftarkan pelanggan terlebih dahulu.");
        setIsPickerOpen(true);
        return;
      }
      if (isDebtBlockedByTier) {
        toast.error(`Tier "${activeTier?.name}" tidak diizinkan bertransaksi Kasbon / Piutang.`);
        return;
      }
      if (isDebtOverLimit) {
        toast.error(
          `Melebihi batas limit kasbon ${formatRupiah(debtLimit)} (hutang saat ini ${formatRupiah(activeCustomer.totalDebt)}).`
        );
        return;
      }
    }

    try {
      setIsSubmitting(true);

      // Hitung total harga pokok / modal untuk laba kotor
      const totalCost = cart.reduce(
        (acc, item) => acc + (item.unitCost ?? item.product.costPrice ?? 0) * item.quantity,
        0
      );
      const grossProfit = effectiveTotalAmount - totalCost;

      const finalAmountPaid = paymentMethod === "cash" ? numAmountPaid : effectiveTotalAmount;
      const finalChange =
        paymentMethod === "cash" ? Math.max(0, numAmountPaid - effectiveTotalAmount) : 0;

      const selectedStylist = stylists.find((s) => s.id === selectedStylistId);
      const stylistCommission = selectedStylist
        ? Math.round((effectiveTotalAmount * (selectedStylist.commissionRate || 0)) / 100)
        : undefined;

      const resolvedCustomerPhone = activeCustomer?.phone;

      const trxPayload: Omit<Transaction, "id"> = {
        invoiceNumber: generateInvoiceNumber(posConfig.invoicePrefix || "INV"),
        date: new Date().toISOString(),
        items: cart.map((it) => ({
          productId: it.product.id,
          productName: it.product.name,
          costPrice: it.unitCost ?? it.product.costPrice ?? 0,
          sellingPrice: it.unitPrice ?? it.product.sellingPrice ?? 0,
          quantity: it.quantity,
          discount: it.discount || 0,
          subtotal: it.subtotal,
          unit: it.product.unit || "Pcs",
          notes: it.notes || "",
          ...(it.variantName ? { variantName: it.variantName } : {}),
          ...(it.modifiers && it.modifiers.length > 0 ? { modifiers: it.modifiers } : {}),
        })),
        itemCount: cart.reduce((acc, it) => acc + it.quantity, 0),
        subtotal,
        discount,
        taxRate,
        taxAmount,
        totalAmount: effectiveTotalAmount,
        totalCost,
        grossProfit,
        paymentMethod,
        amountPaid: finalAmountPaid,
        changeAmount: finalChange,
        customerId: activeCustomer?.id || undefined,
        customerName: activeCustomer?.name || undefined,
        ...(activeTier?.name || memberTierName
          ? { customerTierName: activeTier?.name || memberTierName }
          : {}),
        ...(memberDiscountAmount > 0 ? { memberDiscountAmount } : {}),
        ...(pointsEarned > 0 ? { pointsEarned } : {}),
        ...(pointsRedeemed > 0 ? { pointsRedeemed, pointsDiscountAmount } : {}),
        notes: notes || undefined,
        cashierName: cashierName || shopProfile?.ownerName || "Kasir",
        ...(activeShiftId ? { shiftId: activeShiftId } : {}),
        ...(promoCode ? { promoCode, promoDiscount: promoDiscount || discount } : {}),
        ...(selectedStylist
          ? {
              stylistId: selectedStylist.id,
              stylistName: selectedStylist.name,
              stylistCommission,
            }
          : {}),
        status: paymentMethod === "debt" ? "debt" : "completed",
      };

      const savedTrx = await onProcessCheckout(trxPayload);

      // Trigger Confetti effect
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
          colors: ["#10b981", "#06b6d4", "#3b82f6", "#f59e0b"],
        });
      } catch (e) {}

      if (posConfig.soundFeedbackEnabled) {
        playPosBeep("success");
      }

      toast.success("Transaksi berhasil diproses!");
      onSuccess(savedTrx, resolvedCustomerPhone);
      onClose();
    } catch (error: any) {
      console.error(error);
      toast.error("Gagal memproses transaksi: " + (error?.message || "Terjadi kesalahan"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
    <AppModal
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      size="md"
      testId="checkout-modal"
      icon={
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
          <Receipt className="h-4 w-4" />
        </div>
      }
      title="Pembayaran Pesanan"
      description="Pilih metode pembayaran dan konfirmasi transaksi."
      bodyClassName="space-y-3 p-3.5 sm:p-4"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-full sm:w-auto"
          >
            Batal
          </Button>

          <Button
            type="button"
            variant="default"
            onClick={handleCheckout}
            disabled={
              isSubmitting ||
              (paymentMethod === "cash" && isCashInsufficient) ||
              (paymentMethod === "debt" && (isDebtBlockedByTier || isDebtOverLimit))
            }
            className="w-full sm:w-auto h-10 px-6 shadow-emerald-600/25 flex items-center justify-center gap-2 font-bold"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>
              {isSubmitting
                ? "Menyimpan Transaksi..."
                : `Konfirmasi Bayar (${formatRupiah(effectiveTotalAmount)})`}
            </span>
          </Button>
        </div>
      }
    >

        {/* Ringkasan Biaya (Compact agar keypad & rincian tampil bersamaan di 1 layar) */}
        <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">
              Total Tagihan
            </p>
            <p className="text-xl sm:text-2xl font-black text-emerald-950 leading-tight">
              {formatRupiah(effectiveTotalAmount)}
            </p>
            <p className="text-[10.5px] text-emerald-700">
              {cart.reduce((a, b) => a + b.quantity, 0)} item
              {pointsEarned > 0 ? ` • +${pointsEarned} Poin` : ""}
            </p>
          </div>
          <div className="text-right text-[11px] text-slate-600 space-y-0.5">
            <p>Subtotal: {formatRupiah(subtotal)}</p>
            {discount > 0 && <p className="text-emerald-700 font-semibold">Diskon: -{formatRupiah(discount)}</p>}
            {pointsDiscountAmount > 0 && (
              <p className="text-purple-700 font-semibold">
                Tukar Poin: -{formatRupiah(pointsDiscountAmount)}
              </p>
            )}
            {taxAmount > 0 && <p>Pajak ({taxRate}%): {formatRupiah(taxAmount)}</p>}
          </div>
        </div>

        {/* GLOBAL PELANGGAN / MEMBER STRIP (BERLAKU UNTUK TUNAI, QRIS, TRANSFER & KASBON) */}
        {customerConfig.enabled && (
          <div className="space-y-2">
            {activeCustomer ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <Users className="h-4 w-4 text-emerald-700 shrink-0" />
                    <span className="text-xs font-extrabold text-emerald-950 truncate">
                      {activeCustomer.name}
                    </span>
                    {activeTier && (
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.2 text-[10px] font-extrabold ${getTierBadgeClasses(
                          activeTier.color
                        )}`}
                      >
                        {activeTier.name}
                        {activeTier.discountPct > 0 ? ` -${activeTier.discountPct}%` : ""}
                      </span>
                    )}
                    {customerConfig.enableLoyaltyPoints && (
                      <span className="rounded-full bg-purple-100 text-purple-800 px-2 py-0.2 text-[10px] font-bold">
                        ✨ {availablePoints} Poin
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsPickerOpen(true)}
                      className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                    >
                      Ganti
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveCustomer(null)}
                      className="text-slate-400 hover:text-rose-600 p-0.5 cursor-pointer"
                      title="Lepas pelanggan"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {activeCustomer.preferences && (
                  <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200/80 rounded-lg px-2.5 py-1">
                    <strong>{customerConfig.preferenceLabel}:</strong> {activeCustomer.preferences}
                  </p>
                )}

                {canRedeemPoints && maxRedeemablePoints > 0 && (
                  <label className="flex items-center justify-between gap-2 rounded-xl border border-purple-200 bg-white px-3 py-2 cursor-pointer hover:bg-purple-50/40">
                    <div className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={redeemPointsEnabled}
                        onChange={(e) => setRedeemPointsEnabled(e.target.checked)}
                        className="h-4 w-4 rounded accent-purple-600 cursor-pointer"
                      />
                      <Gift className="h-3.5 w-3.5 text-purple-600 shrink-0" />
                      <span className="font-bold text-slate-800">
                        Tukar {maxRedeemablePoints} Poin
                      </span>
                    </div>
                    <span className="text-xs font-extrabold text-purple-700">
                      -{formatRupiah(maxRedeemablePoints * customerConfig.pointRedeemValue)}
                    </span>
                  </label>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsPickerOpen(true)}
                className={`touch-press w-full flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs transition-all cursor-pointer ${
                  paymentMethod === "debt" || customerConfig.posPromptMode === "required"
                    ? "border-amber-300 bg-amber-50/80 text-amber-950 hover:bg-amber-100/70"
                    : customerConfig.posPromptMode === "highlight_checkout"
                    ? "border-emerald-300 bg-emerald-50/60 text-emerald-900 hover:bg-emerald-100/60"
                    : "border-dashed border-slate-300 bg-slate-50/70 text-slate-600 hover:border-emerald-400 hover:bg-emerald-50/40"
                }`}
              >
                <span className="flex items-center gap-2 font-semibold">
                  <UserPlus className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>
                    {paymentMethod === "debt"
                      ? "Wajib pilih / tambah pelanggan untuk Kasbon"
                      : customerConfig.posPromptMode === "highlight_checkout"
                      ? "Tawarkan Member / Kirim Struk WA ke Pelanggan?"
                      : "Pelanggan Umum — Klik untuk pilih / daftar cepat"}
                  </span>
                </span>
                <span className="text-[11px] font-extrabold text-emerald-700 shrink-0">
                  + Pilih / Daftar
                </span>
              </button>
            )}
          </div>
        )}

        {/* Pilihan Metode Pembayaran */}
        <div className="space-y-4">
          <Tabs
            value={paymentMethod}
            onValueChange={(val) => setPaymentMethod(val as PaymentMethod)}
            className="w-full"
          >
            <TabsList
              className={`grid w-full h-11 rounded-xl bg-slate-100 p-1 ${
                enabledMethods.length === 1
                  ? "grid-cols-1"
                  : enabledMethods.length === 2
                  ? "grid-cols-2"
                  : enabledMethods.length === 3
                  ? "grid-cols-3"
                  : "grid-cols-4"
              }`}
            >
              {enabledMethods.includes("cash") && (
                <TabsTrigger
                  value="cash"
                  className="flex items-center gap-1.5 text-xs font-semibold"
                >
                  <Banknote className="h-4 w-4 text-emerald-600" />
                  <span>Tunai</span>
                </TabsTrigger>
              )}
              {enabledMethods.includes("qris") && (
                <TabsTrigger
                  value="qris"
                  className="flex items-center gap-1.5 text-xs font-semibold"
                >
                  <QrCode className="h-4 w-4 text-teal-600" />
                  <span>QRIS</span>
                </TabsTrigger>
              )}
              {enabledMethods.includes("transfer") && (
                <TabsTrigger
                  value="transfer"
                  className="flex items-center gap-1.5 text-xs font-semibold"
                >
                  <CreditCard className="h-4 w-4 text-blue-600" />
                  <span>Transfer</span>
                </TabsTrigger>
              )}
              {enabledMethods.includes("debt") && (
                <TabsTrigger
                  value="debt"
                  className="flex items-center gap-1.5 text-xs font-semibold"
                >
                  <UserCheck className="h-4 w-4 text-amber-600" />
                  <span>Kasbon</span>
                </TabsTrigger>
              )}
            </TabsList>

            {/* TAB TUNAI — Built-in Compact POS Numeric Keypad (Tanpa Keyboard OS HP) */}
            <TabsContent value="cash" className="space-y-2.5 pt-2">
              {/* Dual Display Strip: Uang Diterima + Kembalian dalam 1 baris ringkas */}
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50/90 px-3 py-2 flex items-center justify-between gap-1.5">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                      Uang Diterima
                    </span>
                    <span className="text-base sm:text-lg font-black font-mono text-slate-950 truncate block leading-tight">
                      {formatRupiah(numAmountPaid)}
                    </span>
                  </div>
                  {numAmountPaid > 0 && (
                    <button
                      type="button"
                      onClick={() => handleNumpadInput("C")}
                      title="Reset nominal (C)"
                      className="touch-press h-7 w-7 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 flex items-center justify-center text-[11px] font-black shrink-0 cursor-pointer"
                    >
                      C
                    </button>
                  )}
                </div>

                <div
                  className={`rounded-xl px-3 py-2 border flex items-center gap-2 ${
                    isCashInsufficient
                      ? "bg-rose-50 border-rose-200 text-rose-800"
                      : "bg-emerald-50 border-emerald-200 text-emerald-900"
                  }`}
                >
                  {isCashInsufficient ? (
                    <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                  ) : (
                    <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider block opacity-80">
                      {isCashInsufficient ? "Kurang" : "Kembalian"}
                    </span>
                    <span className="text-base sm:text-lg font-black font-mono truncate block leading-tight">
                      {isCashInsufficient
                        ? formatRupiah(effectiveTotalAmount - numAmountPaid)
                        : formatRupiah(changeAmount)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Preset Pecahan Uang Cepat (1 Baris Compact) */}
              <div className="grid grid-cols-4 gap-1.5">
                {getCashPresets().map((presetVal, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setAmountPaidInput(presetVal.toString());
                      setIsFreshAmount(true);
                    }}
                    className={`touch-press h-8.5 rounded-xl border text-[11px] font-extrabold transition-all truncate px-1.5 cursor-pointer ${
                      numAmountPaid === presetVal
                        ? "border-emerald-600 bg-emerald-600 text-white shadow-2xs"
                        : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/50"
                    }`}
                  >
                    {presetVal === effectiveTotalAmount ? "Uang Pas" : formatRupiah(presetVal)}
                  </button>
                ))}
              </div>

              {/* In-App Tactile Numeric Keypad (Angka Saja + 000 + Hapus) */}
              <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100/90 p-1.5 border border-slate-200/80 select-none">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9", "000", "0"].map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleNumpadInput(key)}
                    className={`touch-press h-11 rounded-xl bg-white border border-slate-200/80 shadow-2xs hover:bg-slate-50 active:bg-emerald-50 active:border-emerald-300 flex items-center justify-center font-mono font-black text-slate-900 transition-all cursor-pointer ${
                      key === "000" ? "text-sm text-emerald-700" : "text-base"
                    }`}
                  >
                    {key}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => handleNumpadInput("BACK")}
                  aria-label="Hapus 1 digit"
                  className="touch-press h-11 rounded-xl bg-rose-50 border border-rose-200/80 text-rose-700 hover:bg-rose-100 active:scale-95 flex items-center justify-center transition-all cursor-pointer"
                >
                  <Delete className="h-4.5 w-4.5" />
                </button>
              </div>
            </TabsContent>

            {/* TAB QRIS */}
            <TabsContent value="qris" className="space-y-4 pt-2 text-center">
              {shopProfile?.qrisImageUrl ? (
                <div className="rounded-2xl border border-teal-200 bg-teal-50/30 p-5 flex flex-col items-center justify-center space-y-3">
                  <div className="relative p-2.5 bg-white rounded-2xl shadow-md border border-slate-200">
                    <img
                      src={shopProfile.qrisImageUrl}
                      alt="QRIS Toko"
                      className="w-48 h-48 sm:w-56 sm:h-56 object-contain rounded-lg bg-white"
                    />
                  </div>

                  <div>
                    <h4 className="font-black text-slate-900 text-base">
                      {shopProfile?.qrisMerchantName || shopProfile?.shopName || "QRIS TOKO"}
                    </h4>
                    {shopProfile?.qrisNmid ? (
                      <p className="text-xs text-slate-500 font-mono mt-0.5">
                        NMID: {shopProfile.qrisNmid}
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500 mt-0.5">
                        A/N {shopProfile?.ownerName || "Merchant UMKM"}
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl bg-white border border-teal-200 px-6 py-2 shadow-sm">
                    <span className="text-[11px] text-slate-500 block">Total Pembayaran:</span>
                    <span className="text-xl font-black text-emerald-700">
                      {formatRupiah(totalAmount)}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-500 max-w-sm">
                    Arahkan pelanggan untuk scan kode QR di atas menggunakan GoPay, OVO, Dana, ShopeePay, BCA, atau Mobile Banking.
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/50 p-6 flex flex-col items-center justify-center text-center space-y-3">
                  <div className="h-16 w-16 rounded-2xl bg-amber-100 flex items-center justify-center text-amber-600 shadow-sm">
                    <QrCode className="h-8 w-8" />
                  </div>

                  <div>
                    <h4 className="font-extrabold text-amber-950 text-base">
                      QRIS Toko Belum Diunggah
                    </h4>
                    <p className="text-xs text-amber-800/90 max-w-sm mt-1 leading-relaxed">
                      Anda belum mengunggah gambar barcode QRIS usaha Anda. Unggah QRIS sekarang agar pelanggan dapat langsung melakukan pembayaran non-tunai di layar kasir.
                    </p>
                  </div>

                  <a
                    href="/settings"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs px-4 py-2.5 shadow-md shadow-amber-600/20 transition-all"
                  >
                    <Settings className="h-4 w-4" />
                    <span>Upload QRIS di Pengaturan Toko</span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-80" />
                  </a>

                  <p className="text-[10px] text-slate-400">
                    *Jika pelanggan sudah scan QRIS pada stiker cetak toko, Anda tetap dapat menekan "Konfirmasi Bayar".
                  </p>
                </div>
              )}
            </TabsContent>

            {/* TAB TRANSFER BANK */}
            <TabsContent value="transfer" className="space-y-3 pt-2">
              {shopProfile?.bankAccountNumber ? (
                <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-blue-900 uppercase tracking-wider">
                      Rekening Tujuan Transfer:
                    </span>
                    <span className="text-xs font-black bg-blue-600 text-white px-2 py-0.5 rounded-md">
                      {shopProfile.bankName || "Bank Transfer"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-white border border-blue-200">
                    <div>
                      <p className="text-[10px] text-slate-400">Nomor Rekening:</p>
                      <p className="text-lg font-black text-slate-900 font-mono">
                        {shopProfile.bankAccountNumber}
                      </p>
                      <p className="text-xs text-slate-600 font-semibold mt-0.5">
                        A/N {shopProfile.bankAccountName || shopProfile.ownerName || shopProfile.shopName}
                      </p>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        navigator.clipboard.writeText(shopProfile.bankAccountNumber || "");
                        toast.success("Nomor rekening berhasil disalin!");
                      }}
                      className="gap-1.5 text-xs font-bold border-blue-300 text-blue-800 hover:bg-blue-50"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Salin</span>
                    </Button>
                  </div>

                  <div className="flex items-center justify-between text-xs text-blue-900 font-bold px-1">
                    <span>Total Nominal Transfer:</span>
                    <span className="text-sm font-black text-blue-950">
                      {formatRupiah(effectiveTotalAmount)}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-2 text-slate-700">
                  <p className="font-semibold text-slate-900">
                    Rekening Toko Belum Diisi
                  </p>
                  <p className="text-slate-500">
                    Anda dapat menambahkan info nomor rekening bank di menu Pengaturan Toko.
                  </p>
                  <a
                    href="/settings"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-blue-600 font-bold hover:underline text-xs"
                  >
                    <Settings className="h-3.5 w-3.5" />
                    <span>Atur Rekening Bank di Pengaturan</span>
                  </a>
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Catatan Bank / No. Referensi Transfer (Opsional)
                </label>
                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: BCA Transfer an Budi - Ref 12345"
                />
              </div>
            </TabsContent>

            {/* TAB KASBON / PIUTANG */}
            <TabsContent value="debt" className="space-y-3 pt-2">
              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-900 space-y-1">
                <p className="font-semibold">Pencatatan Piutang / Kasbon:</p>
                <p>Transaksi ini akan otomatis dicatat sebagai hutang pelanggan dan ditambahkan ke buku piutang usaha.</p>
                {activeCustomer && (
                  <div className="pt-1.5 mt-1.5 border-t border-amber-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span>
                      Hutang saat ini: <strong>{formatRupiah(activeCustomer.totalDebt)}</strong>
                    </span>
                    {debtLimit > 0 && (
                      <span>
                        Limit Kasbon: <strong>{formatRupiah(debtLimit)}</strong>
                      </span>
                    )}
                  </div>
                )}
              </div>

              {isDebtBlockedByTier && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 font-semibold">
                  ⚠️ Tier "{activeTier?.name}" tidak diizinkan melakukan Kasbon berdasarkan pengaturan Pelanggan &amp; Loyalty.
                </div>
              )}

              {isDebtOverLimit && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 font-semibold">
                  ⚠️ Total hutang ({formatRupiah((activeCustomer?.totalDebt || 0) + effectiveTotalAmount)}) melebihi batas limit kasbon {formatRupiah(debtLimit)}.
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Catatan / Janji Bayar (Opsional)
                </label>
                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Janji bayar tanggal 10 depan"
                />
              </div>
            </TabsContent>
          </Tabs>

          {/* Kapster / Stylist Bertugas (Salon/Barbershop) */}
          {stylists.length > 0 && (
            <div className="pt-2 border-t border-slate-100">
              <label className="text-xs font-medium text-slate-500 block mb-1">
                Kapster / Stylist Bertugas (Auto Hitung Komisi)
              </label>
              <select
                value={selectedStylistId}
                onChange={(e) => setSelectedStylistId(e.target.value)}
                className="w-full h-9 rounded-lg border border-purple-200 bg-purple-50/30 px-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value="">-- Tidak dipilih --</option>
                {stylists
                  .filter((s) => s.isActive !== false)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (Komisi {s.commissionRate}%)
                    </option>
                  ))}
              </select>
            </div>
          )}
        </div>
    </AppModal>

    <CustomerPickerModal
      isOpen={isPickerOpen}
      onClose={() => setIsPickerOpen(false)}
      userId={userId}
      customers={customers}
      selectedCustomerId={activeCustomer?.id}
      shopProfile={shopProfile}
      onSelect={(cust) => setActiveCustomer(cust)}
      onCreated={(created) => {
        onCustomerCreated?.(created);
        setActiveCustomer(created);
      }}
    />
    </>
  );
}
