export interface Outlet {
  id: string;
  name: string;
  code: string;
  address?: string;
  phone?: string;
  isDefault?: boolean;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface StockTransferItem {
  productId: string;
  productName: string;
  qty: number;
}

export interface StockTransfer {
  id: string;
  fromOutletId: string;
  fromOutletName: string;
  toOutletId: string;
  toOutletName: string;
  items: StockTransferItem[];
  notes?: string;
  createdBy: string;
  status: "completed";
  createdAt: string;
}

export type BrandThemePreset =
  | "emerald"
  | "coffee"
  | "crimson"
  | "ocean"
  | "purple"
  | "midnight"
  | "custom";

export interface ShopPosConfig {
  // Paket 1: Operasional Kasir POS
  enabledPaymentMethods?: PaymentMethod[];
  taxMode?: "exclusive" | "inclusive";
  serviceChargePercentage?: number;
  priceRounding?: 0 | 100 | 500 | 1000;
  quickCashPresets?: number[];
  invoicePrefix?: string;
  allowNegativeStock?: boolean;
  requireOpenShift?: boolean;
  soundFeedbackEnabled?: boolean;
  posGridDensity?: "compact" | "normal" | "comfortable";
  defaultMinStockAlert?: number;

  // Paket 2: Struk Thermal & Printer
  receiptHeaderNote?: string;
  receiptShowLogo?: boolean;
  receiptShowAddress?: boolean;
  receiptShowPhone?: boolean;
  receiptShowCashier?: boolean;
  receiptShowSocial?: boolean;
  receiptWifiName?: string;
  receiptWifiPassword?: string;
  receiptCopies?: 1 | 2;
  autoShowReceiptModal?: boolean;

  // Paket 3: Kontrol Staf Kasir, Template WA & Preferensi UI
  cashierCanDiscount?: boolean;
  cashierMaxDiscountPct?: number;
  cashierBlindCloseShift?: boolean;
  idleLockMinutes?: number; // 0 = nonaktif, 5/15/30/60 menit auto-lock layar kasir
  waReceiptTemplate?: string;
  waDebtTemplate?: string;
  waLaundryTemplate?: string;
  uiFontScale?: "compact" | "normal" | "comfortable";
}

export interface CustomerTierConfig {
  id: string;
  name: string;
  color: "slate" | "emerald" | "amber" | "indigo" | "rose";
  discountPct: number; // Diskon otomatis % di POS (0-100)
  pointsMultiplier: number; // Pengali perolehan poin (misal 1, 1.5, 2)
  allowDebt: boolean; // Boleh transaksi kasbon / piutang
  maxDebtLimit: number; // 0 = tanpa batas, >0 = batas maksimum Rp
}

export interface ShopCustomerConfig {
  enabled: boolean;
  posPromptMode: "optional" | "highlight_checkout" | "required";
  requirePhoneOnQuickAdd: boolean;
  showAddressOnQuickAdd: boolean;
  showPreferencesOnQuickAdd: boolean;
  preferenceLabel: string;
  preferencePlaceholder: string;
  enableMemberTiers: boolean;
  tiers: CustomerTierConfig[];
  enableLoyaltyPoints: boolean;
  pointsPerAmount: number; // Belanja Rp X = 1 poin (misal 10000)
  pointRedeemValue: number; // Nilai tukar 1 poin dalam Rupiah (misal 100)
  minPointsToRedeem: number; // Minimal poin agar bisa ditukar saat checkout
  offerSaveOnReceiptWa: boolean;
}

export interface ShopProfile {
  id?: string;
  userId: string;
  systemRole?: "owner" | "super_admin";
  industry?: IndustryPack;
  shopName: string;
  ownerName: string;
  email: string;
  recoveryEmail?: string; // Email pemulihan opsional (Opsi B untuk akun No. HP)
  phoneNumber?: string;
  address?: string;
  operatingHours?: string;
  receiptFooter?: string;
  taxPercentage?: number; // e.g. 0, 10, 11%
  currency?: string; // default: IDR
  paperSize?: "58mm" | "80mm";
  logoUrl?: string;
  bannerUrl?: string;
  tagline?: string;
  instagram?: string;
  tiktok?: string;
  brandThemePreset?: BrandThemePreset;
  brandColorPrimary?: string;
  brandColorSecondary?: string;
  hideWatermark?: boolean;
  whiteLabelMode?: boolean;
  customDomain?: string; // Hostname kustom (e.g. pos.kopisaya.id)
  customDomainLandingMode?: "login" | "menu";
  customDomainVerified?: boolean;
  customDomainVerifiedAt?: string;
  qrisImageUrl?: string;
  qrisNmid?: string;
  qrisMerchantName?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountName?: string;
  storeCode?: string; // Kode unik toko untuk login kasir (e.g. TOKO-8492)
  ownerPin?: string; // PIN opsional pemilik untuk kembali dari mode kasir
  trialWelcomeSeen?: boolean;
  onboardingCompleted?: boolean;
  initialCashierCount?: number;
  tableCount?: number;
  posConfig?: ShopPosConfig;
  customerConfig?: ShopCustomerConfig;
  createdAt?: string;
  updatedAt?: string;
}

export interface OnboardingCashierDraft {
  id?: string;
  name: string;
  pin: string;
  role: UserRole;
  isExisting?: boolean;
}

export interface OnboardingSetupOptions {
  cashiers?: OnboardingCashierDraft[];
  tableCount?: number;
  includeIndustryCategories?: boolean;
  includeSampleProducts?: boolean;
}

export interface StoreCodeMapping {
  code: string; // uppercase store code
  ownerUid: string;
  shopName: string;
  ownerName?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface CustomDomainMapping {
  hostname: string; // normalized lowercase hostname (e.g. pos.kopisaya.id)
  ownerUid: string;
  storeCode: string;
  shopName: string;
  tagline?: string;
  logoUrl?: string;
  bannerUrl?: string;
  brandColorPrimary?: string;
  brandColorSecondary?: string;
  landingMode: "login" | "menu";
  hideWatermark: boolean;
  verified: boolean;
  verifiedAt?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface ResolvedBrandConfig {
  mode: "saas" | "custom_domain" | "dedicated";
  isWhiteLabel: boolean;
  hidePlatformBranding: boolean;
  hostname?: string;
  ownerUid?: string;
  storeCode?: string;
  appName: string;
  shortName: string;
  companyName: string;
  tagline: string;
  appUrl: string;
  primaryColor: string;
  secondaryColor: string;
  logoUrl?: string;
  bannerUrl?: string;
  faviconUrl?: string;
  landingMode: "saas_home" | "login" | "menu";
  domainVerified?: boolean;
}

export interface Category {
  id: string;
  name: string;
  color?: string;
  createdAt?: string;
}

export type RawMaterialCategory = "Bahan Baku" | "Kemasan" | "Bumbu" | "Lainnya";

export interface RawMaterial {
  id: string;
  name: string;
  category: RawMaterialCategory;
  stock: number;
  unit: string; // Gram, Ml, Pcs, Lembar, Kg, Liter, Butir
  costPerUnit: number; // Harga beli rata-rata per unit
  minStockAlert: number; // Batas minimal stok
  sku?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface RawMaterialDeduction {
  materialId: string;
  materialName: string;
  amount: number; // Jumlah yang terpakai per porsi (e.g. 18 gr)
  unit: string;
}

export interface ProductVariant {
  id: string;
  name: string; // e.g. "Regular", "Large", "Hot", "Iced"
  sellingPrice: number;
  costPrice?: number;
  sku?: string;
}

export interface ProductModifier {
  id: string;
  name: string; // e.g. "Extra Shot", "Oat Milk", "Boba"
  price: number;
}

export interface WholesaleTier {
  minQty: number;
  price: number; // Harga per unit jika beli >= minQty
}

export interface Product {
  id: string;
  name: string;
  sku?: string;
  barcode?: string;
  categoryId?: string;
  categoryName?: string;
  costPrice: number; // Harga Beli / Modal
  sellingPrice: number; // Harga Jual
  stock: number;
  outletStocks?: Record<string, number>;
  minStockAlert: number; // Batas minimal stok
  unit: string; // Pcs, Porsi, Botol, Kg, dll
  imageUrl?: string;
  description?: string;
  isAvailable?: boolean; // Status ketersediaan menu (default: true). Jika false, menu dianggap habis/sold out sementara
  recipeId?: string; // Link ke resep HPP
  rawMaterialDeductions?: RawMaterialDeduction[]; // Pengurangan bahan baku otomatis
  variants?: ProductVariant[]; // Varian ukuran/rasa dengan harga berbeda
  modifiers?: ProductModifier[]; // Add-on / topping opsional
  wholesaleTiers?: WholesaleTier[]; // Harga grosir bertingkat (Retail)
  createdAt?: string;
  updatedAt?: string;
}

export interface CartItem {
  cartItemId?: string; // Kunci unik kombinasi productId + variant + modifiers
  product: Product;
  quantity: number;
  discount: number; // Potongan per item
  subtotal: number;
  notes?: string;
  variantName?: string;
  unitPrice?: number; // Harga satuan efektif (termasuk varian/modifier/grosir)
  unitCost?: number; // Modal satuan efektif
  modifiers?: Array<{ name: string; price: number }>;
  stylistId?: string;
  stylistName?: string;
}

export type PaymentMethod = "cash" | "qris" | "transfer" | "debt";

export interface TransactionItem {
  productId: string;
  productName: string;
  costPrice: number;
  sellingPrice: number;
  quantity: number;
  discount: number;
  subtotal: number;
  unit: string;
  notes?: string;
  variantName?: string;
  modifiers?: Array<{ name: string; price: number }>;
  stylistId?: string;
  stylistName?: string;
}

export interface Transaction {
  id: string;
  invoiceNumber: string;
  date: string; // ISO String
  items: TransactionItem[];
  itemCount: number;
  subtotal: number;
  discount: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  totalCost: number; // Total HPP
  grossProfit: number; // totalAmount - totalCost
  paymentMethod: PaymentMethod;
  amountPaid: number; // Jumlah yang dibayarkan pelanggan
  changeAmount: number; // Kembalian
  customerId?: string;
  customerName?: string;
  outletId?: string;
  outletName?: string;
  customerTierName?: string;
  memberDiscountAmount?: number;
  pointsEarned?: number;
  pointsRedeemed?: number;
  pointsDiscountAmount?: number;
  notes?: string;
  status: "completed" | "cancelled" | "debt";
  stockDeductedByClient?: boolean; // Mencegah double deduction oleh Cloud Function
  cashierName?: string;
  shiftId?: string;
  promoCode?: string;
  promoDiscount?: number;
  stylistId?: string;
  stylistName?: string;
  stylistCommission?: number;
  voidReason?: string;
  voidedAt?: string;
  voidedBy?: string;
  orderId?: string;
  tableNumber?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Expense {
  id: string;
  date: string;
  category: string; // Operasional, Gaji, Sewa, Bahan Baku, Utilitas, Lainnya
  amount: number;
  description: string;
  paymentMethod?: string;
  receiptUrl?: string;
  createdAt?: string;
}

export interface Customer {
  id: string;
  name: string;
  phone?: string;
  address?: string;
  tierId?: string; // Mengacu ke CustomerTierConfig.id (default: "regular")
  loyaltyPoints?: number; // Saldo poin belanja saat ini
  visitCount?: number; // Jumlah transaksi / kunjungan
  lastVisitAt?: string;
  preferences?: string; // Catatan preferensi spesifik usaha (auto-muncul di kasir)
  birthDate?: string; // Opsional YYYY-MM-DD
  creditLimit?: number; // Override batas kasbon khusus pelanggan ini (opsional)
  totalDebt: number; // Total sisa piutang/kasbon
  totalSpent: number; // Total belanja
  createdAt?: string;
  updatedAt?: string;
}

export interface DebtPayment {
  id: string;
  customerId: string;
  customerName: string;
  amount: number;
  date: string;
  paymentMethod: "cash" | "transfer" | "qris";
  notes?: string;
  createdAt?: string;
}

export interface DashboardSummary {
  todayRevenue: number;
  todayProfit: number;
  todayTransactions: number;
  monthRevenue: number;
  monthProfit: number;
  monthExpenses: number;
  netProfit: number;
  totalProducts: number;
  lowStockCount: number;
  totalReceivables: number; // Total Kasbon belum lunas
}

export interface HppIngredient {
  id: string;
  name: string;
  packagePrice: number; // Harga 1 kemasan beli
  packageQty: number; // Jumlah volume isi kemasan (misal 1000)
  packageUnit: string; // Gram, Ml, Pcs, Lembar, Kg
  usedQty: number; // Takaran yang terpakai per porsi/batch
  usedUnit: string; // Gram, Ml, Pcs, Lembar
  cost: number; // (packagePrice / packageQty) * usedQty
}

export interface HppPackaging {
  id: string;
  name: string; // Cup, Lid, Straw, Plastik, Label Stiker, Paper bag
  unitPrice: number; // Harga per 1 pcs kemasan
  qty: number; // Jumlah yang dipakai per porsi
  cost: number; // unitPrice * qty
}

export interface HppRecipe {
  id: string;
  name: string;
  category?: string;
  batchYield: number; // Jumlah porsi yang dihasilkan dalam 1 resep (default: 1)
  ingredients: HppIngredient[];
  packagings: HppPackaging[];
  directLaborCost: number; // Biaya tenaga kerja per porsi / per batch
  overheadCost: number; // Biaya utilitas (gas, listrik, air, es) per porsi / per batch
  totalIngredientsCost: number;
  totalPackagingCost: number;
  totalProductionCost: number; // Total biaya 1 batch
  hppPerUnit: number; // totalProductionCost / batchYield
  targetMarginPct: number; // Persentase margin laba yang diinginkan (misal 50%)
  targetSellingPrice: number; // Harga jual rekomendasi
  profitPerUnit: number; // targetSellingPrice - hppPerUnit
  monthlyFixedCost?: number; // Biaya sewa + gaji bulanan untuk kalkulasi BEP
  bepUnits?: number; // BEP dalam jumlah porsi per bulan
  bepRevenue?: number; // BEP dalam Rupiah per bulan
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type UserRole = "owner" | "cashier" | "supervisor";

export interface Cashier {
  id: string;
  name: string;
  pin: string; // 4-6 digit numeric PIN
  role: UserRole;
  outletId?: string;
  outletName?: string;
  isActive: boolean;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type SubscriptionStatus = "trial" | "active" | "expired";

export type IndustryPack = "fnb" | "retail" | "salon" | "laundry" | "universal" | "coffeeshop";
export type SubscriptionTier = "basic" | "pro" | "enterprise";

export type SubscriptionPlanId =
  | "trial"
  // F&B / Kuliner
  | "fnb-basic-monthly"
  | "fnb-basic-yearly"
  | "fnb-pro-monthly"
  | "fnb-pro-yearly"
  // Retail / Toko Kelontong
  | "retail-basic-monthly"
  | "retail-basic-yearly"
  | "retail-pro-monthly"
  | "retail-pro-yearly"
  // Salon / Barbershop
  | "salon-basic-monthly"
  | "salon-basic-yearly"
  | "salon-pro-monthly"
  | "salon-pro-yearly"
  // Laundry / Kiloan
  | "laundry-basic-monthly"
  | "laundry-basic-yearly"
  | "laundry-pro-monthly"
  | "laundry-pro-yearly"
  // Coffee Shop / Kedai Kopi
  | "coffeeshop-basic-monthly"
  | "coffeeshop-basic-yearly"
  | "coffeeshop-pro-monthly"
  | "coffeeshop-pro-yearly"
  // Universal / Semua Industri
  | "universal-basic-monthly"
  | "universal-basic-yearly"
  | "universal-pro-monthly"
  | "universal-pro-yearly"
  // Enterprise / Whitelabel
  | "enterprise-yearly"
  | "enterprise-lifetime"
  // Legacy backward compatibility
  | "monthly"
  | "yearly"
  | "lifetime";

export type TrialBlockReason =
  | "device_already_used"
  | "install_already_used"
  | "phone_already_used"
  | "email_alias_used"
  | "disposable_email"
  | "ip_rate_limited";

export interface UserSubscription {
  status: SubscriptionStatus;
  planId: SubscriptionPlanId;
  planName: string;
  industry?: IndustryPack;
  tier?: SubscriptionTier;
  trialStartedAt: string;
  trialEndsAt: string;
  currentPeriodStart?: string;
  currentPeriodEnd?: string;
  validUntil?: string;
  isTrial?: boolean;
  isLifetime?: boolean;
  trialEvaluated?: boolean;
  trialBlocked?: boolean;
  trialBlockReason?: TrialBlockReason;
  trialBlockedHintEmail?: string;
  trialRiskScore?: number;
  lastPaymentId?: string;
  lastPaymentAmount?: number;
  updatedAt: string;
}

export interface PaymentTransaction {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  planId: SubscriptionPlanId;
  planName: string;
  amount: number;
  status: "PENDING" | "PAID" | "EXPIRED" | "FAILED";
  mayarTransactionId?: string;
  paymentLink?: string;
  qrCodeUrl?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type OrderStatus =
  | "PENDING"
  | "ACCEPTED"
  | "COOKING"
  | "READY"
  | "COMPLETED"
  | "CANCELLED";

export interface IncomingOrderItem {
  productId: string;
  productName: string;
  sellingPrice: number;
  quantity: number;
  notes?: string;
  subtotal: number;
}

export interface IncomingOrder {
  id: string;
  orderNumber: string; // e.g. "ORD-084"
  storeCode: string;
  ownerUid: string;
  customerName: string;
  orderType: "dine-in" | "takeaway";
  tableNumber: string; // e.g. "Meja 04" atau "Bungkus"
  items: IncomingOrderItem[];
  totalAmount: number;
  totalQty: number;
  generalNotes?: string;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
}



// ----------------------------------------------------------------------
// COFFEESHOP SPECIFIC TYPES
// ----------------------------------------------------------------------

export type IceLevel = "normal" | "less" | "no" | "extra";
export type SugarLevel = "normal" | "less" | "no" | "extra";

export interface BaristaOrderItem extends IncomingOrderItem {
  iceLevel?: IceLevel;
  sugarLevel?: SugarLevel;
  cupSize?: "regular" | "large";
}

export interface BaristaOrder extends Omit<IncomingOrder, "items"> {
  items: BaristaOrderItem[];
}

export interface LoyaltyCard {
  id: string; // customerId
  customerName: string;
  customerPhone?: string;
  stampsTotal: number;
  stampsCurrentCard: number; // 0 to 10
  lastVisit: string;
  redeemedAt: string[];
  createdAt: string;
  updatedAt: string;
}

// ----------------------------------------------------------------------
// LAUNDRY SPECIFIC TYPES
// ----------------------------------------------------------------------
export type LaundryStatus = "pending" | "washing" | "ironing" | "ready" | "completed";
export type LaundryServiceType = "kiloan" | "satuan" | "sepatu" | "karpet";

export interface LaundryOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone?: string;
  serviceType: LaundryServiceType;
  weightKg?: number;
  totalItems?: number;
  pricePerKgOrItem: number;
  totalAmount: number;
  status: LaundryStatus;
  notes?: string;
  estimatedDoneAt?: string;
  createdAt: string;
  updatedAt: string;
}

// ----------------------------------------------------------------------
// SALON SPECIFIC TYPES
// ----------------------------------------------------------------------
export interface Stylist {
  id: string;
  name: string;
  phone?: string;
  commissionRate: number; // percentage, e.g. 30 for 30%
  isActive: boolean;
  createdAt: string;
}

export interface SalonService {
  id: string;
  name: string;
  category: "Hair" | "Beauty" | "Nail" | "Body";
  price: number;
  durationMinutes: number;
  commissionType: "percentage" | "fixed";
  commissionValue: number;
  isActive: boolean;
}

export interface Appointment {
  id: string;
  customerName: string;
  customerPhone?: string;
  stylistId: string;
  stylistName: string;
  serviceIds: string[];
  serviceNames: string[];
  totalPrice: number;
  scheduledAt: string; // ISO date string for start time
  durationMinutes: number;
  status: "scheduled" | "in-progress" | "completed" | "cancelled";
  notes?: string;
  createdAt: string;
}

// ----------------------------------------------------------------------
// RETAIL SPECIFIC TYPES
// ----------------------------------------------------------------------
export type POStatus = "draft" | "ordered" | "received" | "cancelled";

export interface POItem {
  productId: string;
  productName: string;
  qty: number;
  buyPrice: number;
  totalCost: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierName: string;
  items: POItem[];
  status: POStatus;
  totalCost: number;
  orderedAt?: string;
  receivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

// ----------------------------------------------------------------------
// RESTAURANT TABLE MANAGEMENT (FnB / Coffee Shop / Universal)
// ----------------------------------------------------------------------
export type TableStatus = "available" | "occupied" | "reserved" | "cleaning";
export type TableShape = "square" | "round" | "rect" | "booth";
export type TableAccentColor = "emerald" | "amber" | "indigo" | "rose" | "slate";

export interface RestaurantTable {
  id: string;
  tableNumber: string;
  capacity: number;
  status: TableStatus;
  zone?: string; // e.g. "Indoor", "Outdoor", "VIP", "Lantai 2", "Bar"
  shape?: TableShape;
  colorAccent?: TableAccentColor;
  minimumSpend?: number; // Minimal order khusus meja VIP/sofa (opsional)
  currentOrderId?: string; // ID of the IncomingOrder occupying this table
  customerName?: string;
  customerPhone?: string;
  reservedTime?: string; // e.g. "19:30"
  occupiedSince?: string; // ISO timestamp untuk live durasi duduk
  notes?: string;
  qrHeadline?: string;
  qrSubtext?: string;
  order?: number;
  createdAt?: string;
  updatedAt?: string;
}

// ----------------------------------------------------------------------
// PICKUP & DELIVERY (LAUNDRY)
// ----------------------------------------------------------------------
export type CourierStatus = "pending" | "picking_up" | "at_laundry" | "delivering" | "completed";

export interface PickupDeliveryOrder {
  id: string;
  orderId?: string; // Link to LaundryOrder if already created
  customerName: string;
  customerPhone: string;
  address: string;
  pickupTime: string; // ISO String
  deliveryTime?: string; // ISO String
  status: CourierStatus;
  driverName?: string;
  driverPhone?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// ----------------------------------------------------------------------
// CASHIER SHIFT / CASH DRAWER RECONCILIATION (PAKET A)
// ----------------------------------------------------------------------
export interface ShiftCashMovement {
  id: string;
  type: "in" | "out";
  amount: number;
  reason: string;
  createdAt: string;
}

export interface CashierShift {
  id: string;
  cashierName: string;
  role: UserRole;
  outletId?: string;
  outletName?: string;
  status: "open" | "closed";
  openedAt: string;
  closedAt?: string;
  openingCash: number;
  cashSalesTotal: number;
  nonCashSalesTotal: number;
  cashInTotal: number;
  cashOutTotal: number;
  expectedCash: number;
  actualCash?: number;
  discrepancy?: number; // actualCash - expectedCash
  transactionCount: number;
  cashMovements?: ShiftCashMovement[];
  notes?: string;
  updatedAt?: string;
}

// ----------------------------------------------------------------------
// OPEN BILL / HOLD CART & SPLIT BILL (PAKET C)
// ----------------------------------------------------------------------
export interface OpenBill {
  id: string;
  billNumber: string;
  label: string; // e.g. "Meja 04 - Budi"
  tableNumber?: string;
  customerName?: string;
  items: CartItem[];
  discount: number;
  notes?: string;
  status: "open" | "paid" | "cancelled";
  createdAt: string;
  updatedAt: string;
}

// ----------------------------------------------------------------------
// STOCK OPNAME & KARTU STOK AUDIT LOG (PAKET C)
// ----------------------------------------------------------------------
export type StockLogType = "sale" | "restock" | "opname" | "void" | "adjustment";

export interface StockLog {
  id: string;
  productId: string;
  productName: string;
  type: StockLogType;
  qtyBefore: number;
  qtyChange: number;
  qtyAfter: number;
  reason?: string;
  referenceId?: string;
  createdAt: string;
}

// ----------------------------------------------------------------------
// PROMO, VOUCHER & BUNDLING ENGINE (PAKET D)
// ----------------------------------------------------------------------
export type PromoType = "percentage" | "fixed" | "buy_x_get_y";

export interface PromoRule {
  id: string;
  name: string;
  code?: string; // Kode voucher opsional (uppercase), kosong = promo otomatis / pilih manual
  type: PromoType;
  value: number; // % untuk percentage, Rp untuk fixed, atau gratis Y untuk buy_x_get_y
  minPurchase?: number;
  maxDiscount?: number;
  isActive: boolean;
  startDate?: string;
  endDate?: string;
  createdAt: string;
  updatedAt?: string;
}

// ----------------------------------------------------------------------
// STYLIST COMMISSION LOG (PAKET D - SALON)
// ----------------------------------------------------------------------
export interface StylistCommission {
  id: string;
  stylistId: string;
  stylistName: string;
  transactionId: string;
  invoiceNumber: string;
  serviceTotal: number;
  commissionRate: number;
  commissionAmount: number;
  date: string;
  createdAt: string;
}

// ----------------------------------------------------------------------
// PUBLIC LAUNDRY TRACKING (NON-PII) (PAKET D - LAUNDRY)
// ----------------------------------------------------------------------
export interface PublicLaundryTracking {
  trackingCode: string; // ${storeCode}_${orderNumber}
  ownerUid: string;
  storeCode: string;
  storeName: string;
  orderNumber: string;
  customerName: string;
  serviceType: LaundryServiceType;
  weightKg?: number;
  totalItems?: number;
  totalAmount: number;
  status: LaundryStatus;
  notes?: string;
  estimatedDoneAt?: string;
  createdAt: string;
  updatedAt: string;
}
