import { PaymentMethod, ShopPosConfig, ShopProfile } from "@/types";

export const DEFAULT_WA_RECEIPT_TEMPLATE =
  "*{nama_toko}*\nNo. Faktur: {faktur}\nTanggal: {tanggal}\nKasir: {kasir}\n--------------------------------\n{daftar_item}\n--------------------------------\nSubtotal: {subtotal}\n{rincian_tambahan}*TOTAL: {total}*\nMetode: {metode}\nBayar: {bayar}\nKembalian: {kembalian}\n\n{footer}";

export const DEFAULT_WA_DEBT_TEMPLATE =
  "Halo Kak *{nama_pelanggan}* 👋,\nKami dari *{nama_toko}* ingin mengingatkan catatan kasbon/tagihan yang belum lunas sebesar *{total}*.\nMohon konfirmasinya jika sudah melakukan pembayaran. Terima kasih banyak! 🙏";

export const DEFAULT_WA_LAUNDRY_TEMPLATE =
  "Halo Kak *{nama_pelanggan}* 👕✨,\nCucian Anda di *{nama_toko}* dengan nomor order *{faktur}* telah *SELESAI* dan siap diambil.\nTotal tagihan: *{total}*.\nTerima kasih telah mempercayakan cucian Anda kepada kami!";

export const DEFAULT_POS_CONFIG: Required<ShopPosConfig> = {
  enabledPaymentMethods: ["cash", "qris", "transfer", "debt"],
  taxMode: "exclusive",
  serviceChargePercentage: 0,
  priceRounding: 0,
  quickCashPresets: [10000, 20000, 50000, 100000],
  invoicePrefix: "INV",
  allowNegativeStock: false,
  requireOpenShift: false,
  soundFeedbackEnabled: true,
  posGridDensity: "normal",
  defaultMinStockAlert: 5,

  receiptHeaderNote: "",
  receiptShowLogo: true,
  receiptShowAddress: true,
  receiptShowPhone: true,
  receiptShowCashier: true,
  receiptShowSocial: true,
  receiptWifiName: "",
  receiptWifiPassword: "",
  receiptCopies: 1,
  autoShowReceiptModal: true,

  cashierCanDiscount: true,
  cashierMaxDiscountPct: 100,
  cashierBlindCloseShift: false,
  idleLockMinutes: 0,
  waReceiptTemplate: "",
  waDebtTemplate: "",
  waLaundryTemplate: "",
  uiFontScale: "normal",
};

export function getEffectivePosConfig(
  profile?: ShopProfile | null
): Required<ShopPosConfig> {
  const raw = profile?.posConfig || {};
  const enabledMethods: PaymentMethod[] =
    Array.isArray(raw.enabledPaymentMethods) && raw.enabledPaymentMethods.length > 0
      ? raw.enabledPaymentMethods
      : DEFAULT_POS_CONFIG.enabledPaymentMethods;

  const quickPresets =
    Array.isArray(raw.quickCashPresets) && raw.quickCashPresets.length > 0
      ? raw.quickCashPresets.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0)
      : DEFAULT_POS_CONFIG.quickCashPresets;

  return {
    ...DEFAULT_POS_CONFIG,
    ...raw,
    enabledPaymentMethods: enabledMethods,
    quickCashPresets: quickPresets.length > 0 ? quickPresets : DEFAULT_POS_CONFIG.quickCashPresets,
    invoicePrefix: (raw.invoicePrefix || "INV")
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, "")
      .slice(0, 10) || "INV",
    serviceChargePercentage: Math.max(0, Math.min(30, Number(raw.serviceChargePercentage) || 0)),
    cashierMaxDiscountPct: Math.max(0, Math.min(100, Number(raw.cashierMaxDiscountPct ?? 100))),
    defaultMinStockAlert: Math.max(0, Number(raw.defaultMinStockAlert ?? 5)),
    receiptCopies: raw.receiptCopies === 2 ? 2 : 1,
  };
}

/**
 * Menghitung pajak, service charge, pembulatan & grand total secara konsisten di POS & Checkout.
 */
export function calculateOrderTotals(params: {
  subtotal: number;
  discount: number;
  taxPercentage: number;
  config: Required<ShopPosConfig>;
}) {
  const afterDiscount = Math.max(0, params.subtotal - params.discount);
  const serviceChargeRate = params.config.serviceChargePercentage || 0;
  const serviceChargeAmount = Math.round((afterDiscount * serviceChargeRate) / 100);
  const taxableBase = afterDiscount + serviceChargeAmount;

  let taxAmount = 0;
  let preRoundTotal = taxableBase;

  if (params.taxPercentage > 0) {
    if (params.config.taxMode === "inclusive") {
      // Harga sudah termasuk pajak: ekstrak komponen pajak untuk ditampilkan di struk
      taxAmount = Math.round(taxableBase - taxableBase / (1 + params.taxPercentage / 100));
      preRoundTotal = taxableBase;
    } else {
      taxAmount = Math.round((taxableBase * params.taxPercentage) / 100);
      preRoundTotal = taxableBase + taxAmount;
    }
  }

  const rounding = params.config.priceRounding || 0;
  let totalAmount = preRoundTotal;
  let roundingDelta = 0;
  if (rounding > 0 && preRoundTotal > 0) {
    totalAmount = Math.round(preRoundTotal / rounding) * rounding;
    roundingDelta = totalAmount - preRoundTotal;
  }

  return {
    afterDiscount,
    serviceChargeRate,
    serviceChargeAmount,
    taxAmount,
    roundingDelta,
    totalAmount,
  };
}

/**
 * Bunyi beep singkat & lembut via Web Audio API saat tambah produk / scan barcode.
 */
export function playPosBeep(type: "add" | "success" = "add") {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = type === "success" ? 1046.5 : 880;
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (type === "success" ? 0.16 : 0.08));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (type === "success" ? 0.17 : 0.09));
    setTimeout(() => ctx.close().catch(() => {}), 250);
  } catch {
    // ignore audio autoplay restriction
  }
}

export function renderWaTemplate(
  template: string,
  variables: Record<string, string>
): string {
  let out = template;
  for (const [k, v] of Object.entries(variables)) {
    out = out.replaceAll(`{${k}}`, v);
  }
  return out;
}
