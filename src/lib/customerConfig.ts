import {
  Customer,
  CustomerTierConfig,
  IndustryPack,
  ShopCustomerConfig,
  ShopProfile,
} from "@/types";

export const DEFAULT_CUSTOMER_TIERS: CustomerTierConfig[] = [
  {
    id: "regular",
    name: "Reguler",
    color: "slate",
    discountPct: 0,
    pointsMultiplier: 1,
    allowDebt: true,
    maxDebtLimit: 0,
  },
  {
    id: "member",
    name: "Member",
    color: "emerald",
    discountPct: 5,
    pointsMultiplier: 1.5,
    allowDebt: true,
    maxDebtLimit: 500000,
  },
  {
    id: "vip",
    name: "VIP",
    color: "amber",
    discountPct: 10,
    pointsMultiplier: 2,
    allowDebt: true,
    maxDebtLimit: 2000000,
  },
];

export const DEFAULT_CUSTOMER_CONFIG: ShopCustomerConfig = {
  enabled: true,
  posPromptMode: "optional",
  requirePhoneOnQuickAdd: false,
  showAddressOnQuickAdd: false,
  showPreferencesOnQuickAdd: true,
  preferenceLabel: "Catatan / Preferensi Pelanggan",
  preferencePlaceholder: "Contoh: Alergi, permintaan khusus, atau jadwal rutin",
  enableMemberTiers: true,
  tiers: DEFAULT_CUSTOMER_TIERS,
  enableLoyaltyPoints: true,
  pointsPerAmount: 10000,
  pointRedeemValue: 100,
  minPointsToRedeem: 10,
  offerSaveOnReceiptWa: true,
};

export interface CustomerIndustryPreset {
  id: IndustryPack;
  label: string;
  description: string;
  config: ShopCustomerConfig;
}

export const CUSTOMER_INDUSTRY_PRESETS: Record<IndustryPack, CustomerIndustryPreset> = {
  coffeeshop: {
    id: "coffeeshop",
    label: "Coffee Shop & Cafe",
    description: "Poin ngopi, member hemat, & catatan rasa minuman (less sugar / oat milk).",
    config: {
      ...DEFAULT_CUSTOMER_CONFIG,
      posPromptMode: "highlight_checkout",
      preferenceLabel: "Preferensi Minuman",
      preferencePlaceholder: "Contoh: Less sugar, oat milk, es sedikit",
      enableMemberTiers: true,
      tiers: [
        { id: "regular", name: "Reguler", color: "slate", discountPct: 0, pointsMultiplier: 1, allowDebt: false, maxDebtLimit: 0 },
        { id: "member", name: "Coffee Club", color: "emerald", discountPct: 5, pointsMultiplier: 1.5, allowDebt: false, maxDebtLimit: 0 },
        { id: "vip", name: "VIP Roaster", color: "amber", discountPct: 10, pointsMultiplier: 2, allowDebt: true, maxDebtLimit: 300000 },
      ],
      enableLoyaltyPoints: true,
      pointsPerAmount: 10000,
      pointRedeemValue: 200,
      minPointsToRedeem: 10,
    },
  },
  fnb: {
    id: "fnb",
    label: "Kuliner, Resto & Warung",
    description: "Pelanggan langganan kantor/keluarga, catatan alergi/pedas, dan poin makan.",
    config: {
      ...DEFAULT_CUSTOMER_CONFIG,
      posPromptMode: "optional",
      preferenceLabel: "Catatan Makanan / Alergi",
      preferencePlaceholder: "Contoh: Tidak pedas, sambal pisah, alergi kacang",
      enableMemberTiers: true,
      tiers: [
        { id: "regular", name: "Reguler", color: "slate", discountPct: 0, pointsMultiplier: 1, allowDebt: true, maxDebtLimit: 200000 },
        { id: "member", name: "Langganan", color: "emerald", discountPct: 5, pointsMultiplier: 1.5, allowDebt: true, maxDebtLimit: 500000 },
        { id: "vip", name: "Kantor / VIP", color: "amber", discountPct: 10, pointsMultiplier: 2, allowDebt: true, maxDebtLimit: 2000000 },
      ],
      enableLoyaltyPoints: true,
      pointsPerAmount: 15000,
      pointRedeemValue: 150,
      minPointsToRedeem: 10,
    },
  },
  retail: {
    id: "retail",
    label: "Retail, Grosir & Kelontong",
    description: "Tier Reseller/Grosir dengan diskon otomatis & batas limit piutang kasbon.",
    config: {
      ...DEFAULT_CUSTOMER_CONFIG,
      posPromptMode: "optional",
      showAddressOnQuickAdd: true,
      preferenceLabel: "Catatan Pengiriman / Tempo",
      preferencePlaceholder: "Contoh: Kirim Gudang B, tempo 7 hari",
      enableMemberTiers: true,
      tiers: [
        { id: "regular", name: "Eceran", color: "slate", discountPct: 0, pointsMultiplier: 1, allowDebt: true, maxDebtLimit: 250000 },
        { id: "member", name: "Member Toko", color: "emerald", discountPct: 3, pointsMultiplier: 1.5, allowDebt: true, maxDebtLimit: 1000000 },
        { id: "reseller", name: "Reseller / Grosir", color: "indigo", discountPct: 8, pointsMultiplier: 1, allowDebt: true, maxDebtLimit: 5000000 },
      ],
      enableLoyaltyPoints: true,
      pointsPerAmount: 20000,
      pointRedeemValue: 100,
      minPointsToRedeem: 20,
    },
  },
  salon: {
    id: "salon",
    label: "Salon, Barbershop & Spa",
    description: "Simpan gaya rambut/alergi produk, member VIP, & pengingat WA potong ulang.",
    config: {
      ...DEFAULT_CUSTOMER_CONFIG,
      posPromptMode: "highlight_checkout",
      requirePhoneOnQuickAdd: true,
      preferenceLabel: "Catatan Gaya / Alergi Produk",
      preferencePlaceholder: "Contoh: Skin fade no. 2, alergi pewarna amonia",
      enableMemberTiers: true,
      tiers: [
        { id: "regular", name: "Reguler", color: "slate", discountPct: 0, pointsMultiplier: 1, allowDebt: false, maxDebtLimit: 0 },
        { id: "member", name: "Beauty Member", color: "emerald", discountPct: 7, pointsMultiplier: 1.5, allowDebt: false, maxDebtLimit: 0 },
        { id: "vip", name: "VIP Prioritas", color: "rose", discountPct: 15, pointsMultiplier: 2, allowDebt: true, maxDebtLimit: 500000 },
      ],
      enableLoyaltyPoints: true,
      pointsPerAmount: 25000,
      pointRedeemValue: 500,
      minPointsToRedeem: 5,
    },
  },
  laundry: {
    id: "laundry",
    label: "Laundry & Dry Cleaning",
    description: "Wajib/tawarkan No. WA untuk notifikasi cucian selesai & simpan parfum favorit.",
    config: {
      ...DEFAULT_CUSTOMER_CONFIG,
      posPromptMode: "highlight_checkout",
      requirePhoneOnQuickAdd: true,
      showAddressOnQuickAdd: true,
      preferenceLabel: "Parfum & Instruksi Khusus",
      preferencePlaceholder: "Contoh: Parfum Sakura, pisahkan baju putih, jangan disetrika sablon",
      enableMemberTiers: true,
      tiers: [
        { id: "regular", name: "Reguler", color: "slate", discountPct: 0, pointsMultiplier: 1, allowDebt: true, maxDebtLimit: 150000 },
        { id: "member", name: "Member Bulanan", color: "indigo", discountPct: 10, pointsMultiplier: 1.5, allowDebt: true, maxDebtLimit: 500000 },
        { id: "vip", name: "Hotel / Kost VIP", color: "amber", discountPct: 15, pointsMultiplier: 2, allowDebt: true, maxDebtLimit: 3000000 },
      ],
      enableLoyaltyPoints: true,
      pointsPerAmount: 10000,
      pointRedeemValue: 100,
      minPointsToRedeem: 10,
    },
  },
  universal: {
    id: "universal",
    label: "Universal UMKM",
    description: "Pengaturan pelanggan serbaguna dengan member diskon & poin belanja.",
    config: DEFAULT_CUSTOMER_CONFIG,
  },
};

export function getEffectiveCustomerConfig(
  profile?: ShopProfile | null
): ShopCustomerConfig {
  const industry = profile?.industry || "universal";
  const base = CUSTOMER_INDUSTRY_PRESETS[industry]?.config || DEFAULT_CUSTOMER_CONFIG;
  const raw = profile?.customerConfig;

  if (!raw) {
    return {
      ...base,
      tiers: base.tiers.map((t) => ({ ...t })),
    };
  }

  const validTiers =
    Array.isArray(raw.tiers) && raw.tiers.length > 0
      ? raw.tiers.map((t, idx) => ({
          id: String(t.id || `tier_${idx + 1}`),
          name: String(t.name || "Member").slice(0, 40),
          color: (["slate", "emerald", "amber", "indigo", "rose"].includes(t.color)
            ? t.color
            : "emerald") as CustomerTierConfig["color"],
          discountPct: Math.max(0, Math.min(100, Number(t.discountPct) || 0)),
          pointsMultiplier: Math.max(0, Math.min(10, Number(t.pointsMultiplier ?? 1))),
          allowDebt: t.allowDebt !== false,
          maxDebtLimit: Math.max(0, Number(t.maxDebtLimit) || 0),
        }))
      : base.tiers.map((t) => ({ ...t }));

  return {
    enabled: raw.enabled !== false,
    posPromptMode:
      raw.posPromptMode === "highlight_checkout" || raw.posPromptMode === "required"
        ? raw.posPromptMode
        : "optional",
    requirePhoneOnQuickAdd: Boolean(raw.requirePhoneOnQuickAdd),
    showAddressOnQuickAdd: Boolean(raw.showAddressOnQuickAdd),
    showPreferencesOnQuickAdd: raw.showPreferencesOnQuickAdd !== false,
    preferenceLabel: (raw.preferenceLabel || base.preferenceLabel).trim(),
    preferencePlaceholder: (raw.preferencePlaceholder || base.preferencePlaceholder).trim(),
    enableMemberTiers: raw.enableMemberTiers !== false,
    tiers: validTiers,
    enableLoyaltyPoints: raw.enableLoyaltyPoints !== false,
    pointsPerAmount: Math.max(1000, Number(raw.pointsPerAmount) || 10000),
    pointRedeemValue: Math.max(1, Number(raw.pointRedeemValue) || 100),
    minPointsToRedeem: Math.max(1, Number(raw.minPointsToRedeem) || 10),
    offerSaveOnReceiptWa: raw.offerSaveOnReceiptWa !== false,
  };
}

export function resolveCustomerTier(
  customer: Customer | null | undefined,
  config: ShopCustomerConfig
): CustomerTierConfig | null {
  if (!customer || !config.enableMemberTiers || config.tiers.length === 0) return null;
  return (
    config.tiers.find((t) => t.id === (customer.tierId || "regular")) ||
    config.tiers[0] ||
    null
  );
}

export function calculateEarnedPoints(
  netAmount: number,
  tier: CustomerTierConfig | null,
  config: ShopCustomerConfig
): number {
  if (!config.enableLoyaltyPoints || netAmount <= 0 || config.pointsPerAmount <= 0) {
    return 0;
  }
  const basePoints = Math.floor(netAmount / config.pointsPerAmount);
  const multiplier = tier ? Math.max(0, tier.pointsMultiplier) : 1;
  return Math.floor(basePoints * multiplier);
}

export function getTierBadgeClasses(color: CustomerTierConfig["color"]): string {
  switch (color) {
    case "emerald":
      return "bg-emerald-100 text-emerald-800 border-emerald-200";
    case "amber":
      return "bg-amber-100 text-amber-900 border-amber-200";
    case "indigo":
      return "bg-indigo-100 text-indigo-800 border-indigo-200";
    case "rose":
      return "bg-rose-100 text-rose-800 border-rose-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}
