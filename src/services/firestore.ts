import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  writeBatch,
  increment,
  serverTimestamp,
  onSnapshot,
  Unsubscribe,
  arrayUnion,
} from "firebase/firestore";
import { db, functions } from "@/lib/firebase";
import { httpsCallable } from "firebase/functions";
import {
  ShopProfile,
  Product,
  Category,
  Transaction,
  Expense,
  Customer,
  DebtPayment,
  DashboardSummary,
  HppRecipe,
  Cashier,
  StoreCodeMapping,
  UserSubscription,
  PaymentTransaction,
  SubscriptionPlanId,
  RawMaterial,
  RawMaterialCategory,
  RawMaterialDeduction,
  IncomingOrder,
  OrderStatus,
  IncomingOrderItem,
  PurchaseOrder,
  SalonService,
  Stylist,
  LaundryOrder,
  LaundryStatus,
  CashierShift,
  ShiftCashMovement,
  OpenBill,
  StockLog,
  StockLogType,
  PromoRule,
  StylistCommission,
  PublicLaundryTracking,
  IndustryPack,
  OnboardingSetupOptions,
} from "@/types";
import { getPlanDetails } from "@/data/subscriptionPlans";
import { INDUSTRY_ONBOARDING_PRESETS } from "@/data/onboardingPresets";

/* -------------------------------------------------------------
 * HELPER: SANITIZE OBJECT TO STRIP UNDEFINED VALUES
 * ------------------------------------------------------------- */
function sanitizeForFirestore<T extends Record<string, any>>(obj: T): T {
  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      if (value !== null && typeof value === "object" && !Array.isArray(value)) {
        result[key] = sanitizeForFirestore(value);
      } else if (Array.isArray(value)) {
        result[key] = value.map((item) =>
          typeof item === "object" && item !== null ? sanitizeForFirestore(item) : item
        );
      } else {
        result[key] = value;
      }
    }
  }
  return result as T;
}

/* -------------------------------------------------------------
 * SHOP PROFILE & SETTINGS
 * ------------------------------------------------------------- */
export async function getShopProfile(uid: string): Promise<ShopProfile | null> {
  if (!uid) return null;
  const docRef = doc(db, "users", uid);
  const snap = await getDoc(docRef);
  if (snap.exists()) {
    return { id: snap.id, ...snap.data() } as ShopProfile;
  }
  return null;
}

/**
 * Menyinkronkan subset non-PII profil toko ke koleksi publik `public_storefronts/{storeCode}`
 * untuk kebutuhan `/menu/[storeCode]` dan `/display/[storeCode]` tanpa mengekspos `ownerPin`/PII.
 */
export async function syncPublicStorefront(
  uid: string,
  profile: Partial<ShopProfile>
): Promise<void> {
  const cleanCode = String(profile.storeCode || "").toUpperCase().trim();
  if (!uid || !cleanCode) return;

  const now = new Date().toISOString();
  const payload = sanitizeForFirestore({
    storeCode: cleanCode,
    ownerUid: uid,
    shopName: profile.shopName || "Toko UMKM",
    ...(profile.tagline !== undefined ? { tagline: profile.tagline } : {}),
    ...(profile.address !== undefined ? { address: profile.address } : {}),
    ...(profile.operatingHours !== undefined ? { operatingHours: profile.operatingHours } : {}),
    ...(profile.instagram !== undefined ? { instagram: profile.instagram } : {}),
    ...(profile.tiktok !== undefined ? { tiktok: profile.tiktok } : {}),
    ...(profile.logoUrl !== undefined ? { logoUrl: profile.logoUrl } : {}),
    ...(profile.bannerUrl !== undefined ? { bannerUrl: profile.bannerUrl } : {}),
    ...(profile.brandThemePreset !== undefined ? { brandThemePreset: profile.brandThemePreset } : {}),
    ...(profile.brandColorPrimary !== undefined ? { brandColorPrimary: profile.brandColorPrimary } : {}),
    ...(profile.brandColorSecondary !== undefined ? { brandColorSecondary: profile.brandColorSecondary } : {}),
    ...(profile.hideWatermark !== undefined ? { hideWatermark: profile.hideWatermark } : {}),
    ...(profile.qrisImageUrl !== undefined ? { qrisImageUrl: profile.qrisImageUrl } : {}),
    ...(profile.qrisNmid !== undefined ? { qrisNmid: profile.qrisNmid } : {}),
    ...(profile.qrisMerchantName !== undefined ? { qrisMerchantName: profile.qrisMerchantName } : {}),
    ...(profile.industry !== undefined ? { industry: profile.industry } : {}),
    ...(profile.tableCount !== undefined ? { tableCount: profile.tableCount } : {}),
    isActive: true,
    updatedAt: now,
  });

  const storefrontRef = doc(db, "public_storefronts", cleanCode);
  const existing = await getDoc(storefrontRef).catch(() => null);
  await setDoc(
    storefrontRef,
    existing?.exists() ? payload : { ...payload, createdAt: now },
    { merge: true }
  );
}

/**
 * Membaca profil publik non-PII toko dari `public_storefronts/{storeCode}` dengan fallback
 * aman ke server API `/api/storefront/[storeCode]` (Admin SDK backfill untuk toko lama).
 */
export async function getPublicStorefront(
  storeCode: string
): Promise<ShopProfile | null> {
  const cleanCode = String(storeCode || "").toUpperCase().trim();
  if (!cleanCode) return null;

  try {
    const snap = await getDoc(doc(db, "public_storefronts", cleanCode));
    if (snap.exists()) {
      const data = snap.data();
      if (data?.isActive === false) return null;
      return {
        id: data.ownerUid || cleanCode,
        userId: data.ownerUid || "",
        ...data,
      } as ShopProfile;
    }
  } catch (err) {
    console.warn("[getPublicStorefront] Direct read fallback to API:", err);
  }

  try {
    const res = await fetch(`/api/storefront/${encodeURIComponent(cleanCode)}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = await res.json();
    const data = json?.storefront;
    if (!data) return null;
    return {
      id: data.ownerUid || cleanCode,
      userId: data.ownerUid || "",
      ...data,
    } as ShopProfile;
  } catch {
    return null;
  }
}

export async function getCashierById(
  uid: string,
  cashierId: string
): Promise<Cashier | null> {
  if (!uid || !cashierId) return null;
  const snap = await getDoc(doc(db, "users", uid, "cashiers", cashierId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as Cashier;
}

export async function saveShopProfile(
  uid: string,
  profileData: Partial<ShopProfile>
): Promise<void> {
  if (!uid) return;
  const docRef = doc(db, "users", uid);
  const snap = await getDoc(docRef);
  const isNew = !snap.exists();
  const existingData = (snap.exists() ? snap.data() : {}) as Partial<ShopProfile>;

  const payload = sanitizeForFirestore({
    ...profileData,
    userId: uid,
    ...(isNew && !profileData.createdAt ? { createdAt: new Date().toISOString() } : {}),
    updatedAt: new Date().toISOString(),
  });
  await setDoc(docRef, payload, { merge: true });

  const mergedForPublic: Partial<ShopProfile> = {
    ...existingData,
    ...profileData,
  };
  if (mergedForPublic.storeCode) {
    syncPublicStorefront(uid, mergedForPublic).catch((err) => {
      console.warn("[saveShopProfile] syncPublicStorefront warning:", err);
    });
  }
}

/* -------------------------------------------------------------
 * CATEGORIES
 * ------------------------------------------------------------- */
export async function getCategories(uid: string): Promise<Category[]> {
  if (!uid) return [];
  const colRef = collection(db, "users", uid, "categories");
  const q = query(colRef, orderBy("name", "asc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Category));
}

export async function createCategory(
  uid: string,
  data: Omit<Category, "id">
): Promise<Category> {
  const colRef = collection(db, "users", uid, "categories");
  const payload = sanitizeForFirestore({
    ...data,
    createdAt: new Date().toISOString(),
  });
  const res = await addDoc(colRef, payload);
  return { id: res.id, ...data };
}

export async function deleteCategory(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(db, "users", uid, "categories", id));
}

// Guard in-flight agar pemanggilan paralel (signInWithGoogle + onAuthStateChanged) tidak menduplikasi kategori default
const seedingCategoriesInFlight = new Map<string, Promise<void>>();

export async function seedDefaultCategoriesIfEmpty(uid: string): Promise<void> {
  if (!uid) return;
  const existingPromise = seedingCategoriesInFlight.get(uid);
  if (existingPromise) return existingPromise;

  const task = (async () => {
    const categories = await getCategories(uid);
    if (categories.length === 0) {
      const now = new Date().toISOString();
      const defaultCats = [
        { id: "default_makanan", name: "Makanan", color: "amber" },
        { id: "default_minuman", name: "Minuman", color: "blue" },
        { id: "default_snack", name: "Snack & Cemilan", color: "orange" },
        { id: "default_sembako", name: "Sembako", color: "emerald" },
        { id: "default_jasa", name: "Jasa / Layanan", color: "purple" },
        { id: "default_lain", name: "Lain-lain", color: "slate" },
      ];
      const batch = writeBatch(db);
      for (const cat of defaultCats) {
        const ref = doc(db, "users", uid, "categories", cat.id);
        batch.set(ref, { name: cat.name, color: cat.color, createdAt: now }, { merge: true });
      }
      await batch.commit();
    }
  })().finally(() => {
    seedingCategoriesInFlight.delete(uid);
  });

  seedingCategoriesInFlight.set(uid, task);
  return task;
}

/* -------------------------------------------------------------
 * PRODUCTS & INVENTORY
 * ------------------------------------------------------------- */
export async function getProducts(uid: string): Promise<Product[]> {
  if (!uid) return [];
  const colRef = collection(db, "users", uid, "products");
  const q = query(colRef, orderBy("name", "asc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product));
}

export async function createProduct(
  uid: string,
  data: Omit<Product, "id">
): Promise<Product> {
  if (!uid) throw new Error("Sesi toko tidak valid (UID kosong).");
  const colRef = collection(db, "users", uid, "products");
  const now = new Date().toISOString();
  const payload = sanitizeForFirestore({
    ...data,
    stock: Number(data.stock) || 0,
    costPrice: Number(data.costPrice) || 0,
    sellingPrice: Number(data.sellingPrice) || 0,
    minStockAlert: Number(data.minStockAlert) || 5,
    isAvailable: data.isAvailable !== false,
    createdAt: now,
    updatedAt: now,
  });
  const res = await addDoc(colRef, payload);
  return { id: res.id, ...payload } as Product;
}

export async function updateProduct(
  uid: string,
  id: string,
  data: Partial<Product>
): Promise<void> {
  if (!uid || !id) throw new Error("ID toko atau produk tidak valid.");
  const docRef = doc(db, "users", uid, "products", id);
  const rawPayload: Record<string, any> = {
    ...data,
    updatedAt: new Date().toISOString(),
  };
  if (data.stock !== undefined) rawPayload.stock = Number(data.stock);
  if (data.costPrice !== undefined) rawPayload.costPrice = Number(data.costPrice);
  if (data.sellingPrice !== undefined) rawPayload.sellingPrice = Number(data.sellingPrice);
  if (data.minStockAlert !== undefined) rawPayload.minStockAlert = Number(data.minStockAlert);

  const updatePayload = sanitizeForFirestore(rawPayload);
  await updateDoc(docRef, updatePayload);
}

export async function deleteProduct(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(db, "users", uid, "products", id));
}

/**
 * Menyimpan banyak produk sekaligus secara atomik menggunakan writeBatch (chunk max 400 dok/batch).
 */
export async function createProductsBatch(
  uid: string,
  items: Array<Omit<Product, "id">>
): Promise<number> {
  if (!uid) throw new Error("Sesi toko tidak valid (UID kosong).");
  if (!items || items.length === 0) return 0;

  const colRef = collection(db, "users", uid, "products");
  const now = new Date().toISOString();
  const CHUNK_SIZE = 400;
  let createdCount = 0;

  for (let i = 0; i < items.length; i += CHUNK_SIZE) {
    const chunk = items.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);

    for (const data of chunk) {
      const docRef = doc(colRef);
      const payload = sanitizeForFirestore({
        ...data,
        name: String(data.name || "Produk Tanpa Nama").trim(),
        stock: Number(data.stock) || 0,
        costPrice: Number(data.costPrice) || 0,
        sellingPrice: Number(data.sellingPrice) || 0,
        minStockAlert: Number(data.minStockAlert) || 5,
        unit: String(data.unit || "Pcs").trim(),
        isAvailable: data.isAvailable !== false,
        createdAt: now,
        updatedAt: now,
      });
      batch.set(docRef, payload);
      createdCount++;
    }

    await batch.commit();
  }

  return createdCount;
}

/* -------------------------------------------------------------
 * TRANSACTIONS & POS CHECKOUT
 * ------------------------------------------------------------- */
export async function createTransaction(
  uid: string,
  trx: Omit<Transaction, "id">
): Promise<Transaction> {
  const batch = writeBatch(db);
  const trxRef = doc(collection(db, "users", uid, "transactions"));

  const now = new Date().toISOString();
  const fullTrx: Transaction = {
    ...trx,
    id: trxRef.id,
    date: trx.date || now,
    stockDeductedByClient: true, // Cegah double deduction oleh Cloud Function
    createdAt: now,
  };

  const sanitizedTrx = sanitizeForFirestore(fullTrx);

  // 1. Simpan Transaksi
  batch.set(trxRef, sanitizedTrx);

  // 2. Kurangi stok produk secara atomik (hanya untuk produk yang memang eksis di Firestore)
  const productChecks = await Promise.all(
    trx.items
      .filter((it) => Boolean(it.productId))
      .map(async (item) => {
        const prodRef = doc(db, "users", uid, "products", item.productId);
        const snap = await getDoc(prodRef);
        return { item, prodRef, exists: snap.exists() };
      })
  );

  for (const { item, prodRef, exists } of productChecks) {
    if (exists) {
      batch.update(prodRef, {
        stock: increment(-Number(item.quantity)),
        updatedAt: now,
      });
    }
  }

  // 3. Jika ada pelanggan, update total belanja, jumlah kunjungan, poin loyalty & piutang (jika kasbon)
  if (trx.customerId) {
    const custRef = doc(db, "users", uid, "customers", trx.customerId);
    const custSnap = await getDoc(custRef);
    if (custSnap.exists()) {
      const custUpdate: Record<string, any> = {
        totalSpent: increment(trx.totalAmount),
        visitCount: increment(1),
        lastVisitAt: now,
        updatedAt: now,
      };
      if (trx.paymentMethod === "debt") {
        custUpdate.totalDebt = increment(trx.totalAmount);
      }
      const pointsDelta = (Number(trx.pointsEarned) || 0) - (Number(trx.pointsRedeemed) || 0);
      if (pointsDelta !== 0) {
        custUpdate.loyaltyPoints = increment(pointsDelta);
      }
      batch.update(custRef, custUpdate);
    }
  }

  await batch.commit();
  return fullTrx;
}

export async function getTransactions(
  uid: string,
  limitCount = 100
): Promise<Transaction[]> {
  if (!uid) return [];
  const colRef = collection(db, "users", uid, "transactions");
  const q = query(colRef, orderBy("date", "desc"), limit(limitCount));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Transaction));
}

/* -------------------------------------------------------------
 * EXPENSES (PENGELUARAN USAHA)
 * ------------------------------------------------------------- */
export async function getExpenses(uid: string): Promise<Expense[]> {
  if (!uid) return [];
  const colRef = collection(db, "users", uid, "expenses");
  const q = query(colRef, orderBy("date", "desc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Expense));
}

export async function createExpense(
  uid: string,
  data: Omit<Expense, "id">
): Promise<Expense> {
  const colRef = collection(db, "users", uid, "expenses");
  const now = new Date().toISOString();
  const payload = sanitizeForFirestore({
    ...data,
    amount: Number(data.amount) || 0,
    createdAt: now,
  });
  const res = await addDoc(colRef, payload);
  return { id: res.id, ...payload } as Expense;
}

export async function updateExpense(
  uid: string,
  id: string,
  data: Partial<Expense>
): Promise<void> {
  const docRef = doc(db, "users", uid, "expenses", id);
  const payload = sanitizeForFirestore({
    ...data,
    ...(data.amount !== undefined ? { amount: Number(data.amount) || 0 } : {}),
  });
  await updateDoc(docRef, payload);
}

export async function deleteExpense(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(db, "users", uid, "expenses", id));
}

/* -------------------------------------------------------------
 * CUSTOMERS & DEBTS (PELANGGAN & KASBON / PIUTANG)
 * ------------------------------------------------------------- */
export async function getCustomers(uid: string): Promise<Customer[]> {
  if (!uid) return [];
  const colRef = collection(db, "users", uid, "customers");
  const q = query(colRef, orderBy("name", "asc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Customer));
}

export async function createCustomer(
  uid: string,
  data: Omit<Customer, "id">
): Promise<Customer> {
  const colRef = collection(db, "users", uid, "customers");
  const now = new Date().toISOString();
  const payload = sanitizeForFirestore({
    ...data,
    tierId: data.tierId || "regular",
    loyaltyPoints: Number(data.loyaltyPoints) || 0,
    visitCount: Number(data.visitCount) || 0,
    totalDebt: Number(data.totalDebt) || 0,
    totalSpent: Number(data.totalSpent) || 0,
    createdAt: now,
    updatedAt: now,
  });
  const res = await addDoc(colRef, payload);
  return { id: res.id, ...payload } as Customer;
}

export async function updateCustomer(
  uid: string,
  customerId: string,
  data: Partial<Omit<Customer, "id">>
): Promise<void> {
  const custRef = doc(db, "users", uid, "customers", customerId);
  const payload = sanitizeForFirestore({
    ...data,
    updatedAt: new Date().toISOString(),
  });
  await updateDoc(custRef, payload);
}

export async function deleteCustomer(
  uid: string,
  customerId: string
): Promise<void> {
  const custRef = doc(db, "users", uid, "customers", customerId);
  await deleteDoc(custRef);
}

export async function settleCustomerDebt(
  uid: string,
  customerId: string,
  customerName: string,
  amount: number,
  paymentMethod: "cash" | "transfer" | "qris",
  notes?: string
): Promise<DebtPayment> {
  const batch = writeBatch(db);
  const now = new Date().toISOString();

  // 1. Simpan rekaman pembayaran piutang
  const payRef = doc(collection(db, "users", uid, "debt_payments"));
  const paymentRecord: DebtPayment = {
    id: payRef.id,
    customerId,
    customerName,
    amount: Number(amount),
    date: now,
    paymentMethod,
    notes: notes || "Pelunasan Kasbon",
    createdAt: now,
  };
  batch.set(payRef, paymentRecord);

  // 2. Kurangi sisa kasbon pada data pelanggan
  const custRef = doc(db, "users", uid, "customers", customerId);
  batch.update(custRef, {
    totalDebt: increment(-Number(amount)),
  });

  await batch.commit();
  return paymentRecord;
}

export async function getDebtPayments(uid: string): Promise<DebtPayment[]> {
  if (!uid) return [];
  const colRef = collection(db, "users", uid, "debt_payments");
  const q = query(colRef, orderBy("date", "desc"), limit(50));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as DebtPayment));
}

/* -------------------------------------------------------------
 * DASHBOARD & FINANCIAL SUMMARY
 * ------------------------------------------------------------- */
export async function getDashboardData(uid: string): Promise<DashboardSummary> {
  if (!uid) {
    return {
      todayRevenue: 0,
      todayProfit: 0,
      todayTransactions: 0,
      monthRevenue: 0,
      monthProfit: 0,
      monthExpenses: 0,
      netProfit: 0,
      totalProducts: 0,
      lowStockCount: 0,
      totalReceivables: 0,
    };
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const currentMonthStr = new Date().toISOString().slice(0, 7);

  // Fetch all needed entities
  const [products, transactions, expenses, customers] = await Promise.all([
    getProducts(uid),
    getTransactions(uid, 500),
    getExpenses(uid),
    getCustomers(uid),
  ]);

  let todayRevenue = 0;
  let todayProfit = 0;
  let todayTransactions = 0;
  let monthRevenue = 0;
  let monthProfit = 0;

  for (const trx of transactions) {
    const trxDate = trx.date ? trx.date.slice(0, 10) : "";
    const trxMonth = trx.date ? trx.date.slice(0, 7) : "";

    if (trxDate === todayStr) {
      todayRevenue += trx.totalAmount || 0;
      todayProfit += trx.grossProfit || 0;
      todayTransactions += 1;
    }

    if (trxMonth === currentMonthStr) {
      monthRevenue += trx.totalAmount || 0;
      monthProfit += trx.grossProfit || 0;
    }
  }

  let monthExpenses = 0;
  for (const exp of expenses) {
    const expMonth = exp.date ? exp.date.slice(0, 7) : "";
    if (expMonth === currentMonthStr) {
      monthExpenses += exp.amount || 0;
    }
  }

  const lowStockCount = products.filter(
    (p) => p.stock <= (p.minStockAlert || 5)
  ).length;

  const totalReceivables = customers.reduce(
    (acc, curr) => acc + (curr.totalDebt > 0 ? curr.totalDebt : 0),
    0
  );

  return {
    todayRevenue,
    todayProfit,
    todayTransactions,
    monthRevenue,
    monthProfit,
    monthExpenses,
    netProfit: monthProfit - monthExpenses,
    totalProducts: products.length,
    lowStockCount,
    totalReceivables,
  };
}

/* -------------------------------------------------------------
 * HPP RECIPES & SMART PRICING INTELLIGENCE
 * ------------------------------------------------------------- */
export async function getHppRecipes(uid: string): Promise<HppRecipe[]> {
  if (!uid) return [];
  const colRef = collection(db, "users", uid, "hpp_recipes");
  const q = query(colRef, orderBy("name", "asc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as HppRecipe));
}

export async function saveHppRecipe(
  uid: string,
  recipeData: Omit<HppRecipe, "id">,
  existingId?: string
): Promise<HppRecipe> {
  const colRef = collection(db, "users", uid, "hpp_recipes");
  const now = new Date().toISOString();

  if (existingId) {
    const docRef = doc(db, "users", uid, "hpp_recipes", existingId);
    const payload = sanitizeForFirestore({
      ...recipeData,
      updatedAt: now,
    });
    await setDoc(docRef, payload, { merge: true });
    return { id: existingId, ...recipeData, updatedAt: now };
  } else {
    const payload = sanitizeForFirestore({
      ...recipeData,
      createdAt: now,
      updatedAt: now,
    });
    const res = await addDoc(colRef, payload);
    return { id: res.id, ...recipeData, createdAt: now, updatedAt: now };
  }
}

export async function deleteHppRecipe(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(db, "users", uid, "hpp_recipes", id));
}

export async function applyHppToProduct(
  uid: string,
  name: string,
  costPrice: number,
  sellingPrice: number,
  categoryName?: string,
  unit?: string,
  existingProductId?: string,
  explicitCategoryId?: string
): Promise<Product> {
  const now = new Date().toISOString();
  let resolvedCategoryId = explicitCategoryId;
  let resolvedCategoryName = categoryName || "Umum";

  // Cocokkan categoryId yang valid dari daftar kategori toko agar produk terpetakan di filter POS & Edit Produk
  if (!resolvedCategoryId) {
    try {
      const cats = await getCategories(uid);
      if (cats.length > 0) {
        const lowerTarget = (categoryName || "").toLowerCase();
        const matched =
          cats.find((c) => c.name.toLowerCase() === lowerTarget) ||
          cats.find((c) => lowerTarget.includes(c.name.toLowerCase()) || c.name.toLowerCase().includes(lowerTarget)) ||
          cats[0];
        if (matched) {
          resolvedCategoryId = matched.id;
          resolvedCategoryName = matched.name;
        }
      }
    } catch {
      // ignore fallback
    }
  }

  if (existingProductId) {
    const docRef = doc(db, "users", uid, "products", existingProductId);
    const updatePayload = sanitizeForFirestore({
      name,
      costPrice: Number(costPrice),
      sellingPrice: Number(sellingPrice),
      categoryId: resolvedCategoryId,
      categoryName: resolvedCategoryName,
      unit: unit || "Pcs",
      updatedAt: now,
    });
    await updateDoc(docRef, updatePayload);
    const snap = await getDoc(docRef);
    return { id: existingProductId, ...snap.data() } as Product;
  } else {
    const colRef = collection(db, "users", uid, "products");
    const newPayload = sanitizeForFirestore({
      name,
      costPrice: Number(costPrice),
      sellingPrice: Number(sellingPrice),
      categoryId: resolvedCategoryId,
      categoryName: resolvedCategoryName,
      unit: unit || "Pcs",
      stock: 50,
      minStockAlert: 10,
      isAvailable: true,
      createdAt: now,
      updatedAt: now,
    });
    const res = await addDoc(colRef, newPayload);
    return {
      id: res.id,
      ...newPayload,
    } as Product;
  }
}

/* -------------------------------------------------------------
 * CASHIERS & STAFF MANAGEMENT
 * ------------------------------------------------------------- */
export async function getCashiers(uid: string): Promise<Cashier[]> {
  if (!uid) return [];
  const colRef = collection(db, "users", uid, "cashiers");
  const q = query(colRef, orderBy("name", "asc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Cashier));
}

export async function createCashier(
  uid: string,
  data: Omit<Cashier, "id">
): Promise<Cashier> {
  const colRef = collection(db, "users", uid, "cashiers");
  const now = new Date().toISOString();
  const payload = sanitizeForFirestore({
    ...data,
    isActive: data.isActive !== undefined ? data.isActive : true,
    createdAt: now,
    updatedAt: now,
  });
  const res = await addDoc(colRef, payload);
  return { id: res.id, ...payload } as Cashier;
}

export async function updateCashier(
  uid: string,
  id: string,
  data: Partial<Cashier>
): Promise<void> {
  const docRef = doc(db, "users", uid, "cashiers", id);
  const payload = sanitizeForFirestore({
    ...data,
    updatedAt: new Date().toISOString(),
  });
  await updateDoc(docRef, payload);
}

export async function deleteCashier(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(db, "users", uid, "cashiers", id));
}

const seedingCashierInFlight = new Map<string, Promise<void>>();

export async function seedDefaultCashierIfEmpty(
  uid: string,
  ownerName?: string
): Promise<void> {
  if (!uid) return;
  const existingPromise = seedingCashierInFlight.get(uid);
  if (existingPromise) return existingPromise;

  const task = (async () => {
    const cashiers = await getCashiers(uid);
    if (cashiers.length === 0) {
      const now = new Date().toISOString();
      const defaultRef = doc(db, "users", uid, "cashiers", "default_cashier");
      await setDoc(
        defaultRef,
        {
          name: ownerName ? `Kasir ${ownerName}` : "Kasir Utama",
          pin: "1234",
          role: "cashier",
          isActive: true,
          notes: "Akun kasir bawaan",
          createdAt: now,
          updatedAt: now,
        },
        { merge: true }
      );
    }
  })().finally(() => {
    seedingCashierInFlight.delete(uid);
  });

  seedingCashierInFlight.set(uid, task);
  return task;
}

/* -------------------------------------------------------------
 * STORE CODES (MAPPING FOR ANONYMOUS CASHIER LOGIN)
 * ------------------------------------------------------------- */
export async function getStoreByCode(
  code: string
): Promise<StoreCodeMapping | null> {
  if (!code) return null;
  const cleanCode = code.toUpperCase().trim();
  const docRef = doc(db, "store_codes", cleanCode);
  const snap = await getDoc(docRef);
  if (snap.exists()) {
    return snap.data() as StoreCodeMapping;
  }
  return null;
}

export async function generateStoreCodeForOwner(
  ownerUid: string,
  shopName: string,
  ownerName?: string,
  customCode?: string
): Promise<string> {
  let targetCode = customCode
    ? customCode.toUpperCase().trim()
    : `TK-${Math.floor(100000 + Math.random() * 900000)}`;

  const now = new Date().toISOString();
  const storeData: StoreCodeMapping = {
    code: targetCode,
    ownerUid,
    shopName: shopName || "Toko UMKM",
    ownerName: ownerName || "Pemilik Toko",
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };

  // Simpan mapping kode toko global
  const docRef = doc(db, "store_codes", targetCode);
  await setDoc(docRef, storeData);

  // Simpan kode toko ke profil toko pemilik
  await saveShopProfile(ownerUid, { storeCode: targetCode });

  return targetCode;
}

export async function verifyCashierLoginByStoreCode(
  storeCode: string,
  pin: string
): Promise<{
  customToken: string;
  ownerUid: string;
  shopName: string;
  cashier: Cashier;
} | null> {
  const cleanCode = storeCode.toUpperCase().trim();
  const cleanPin = pin.trim();

  // Verifikasi PIN 100% melalui Serverless Cloud Function `verifyCashierPin`
  // yang menerbitkan Firebase Custom Token terikat ke `tenantOwnerUid` (tanpa fallback plaintext di client).
  const verifyPinCallable = httpsCallable<
    { storeCode: string; pin: string },
    {
      success: boolean;
      customToken: string;
      ownerUid: string;
      shopName: string;
      cashier: Cashier;
    }
  >(functions, "verifyCashierPin");

  try {
    const result = await verifyPinCallable({ storeCode: cleanCode, pin: cleanPin });
    if (result.data && result.data.success && result.data.customToken) {
      return {
        customToken: result.data.customToken,
        ownerUid: result.data.ownerUid,
        shopName: result.data.shopName || "POS UMKM",
        cashier: result.data.cashier,
      };
    }
    return null;
  } catch (fnErr: any) {
    const code = String(fnErr?.code || "");
    if (
      code.includes("not-found") ||
      code.includes("unauthenticated") ||
      code.includes("permission-denied") ||
      code.includes("invalid-argument") ||
      code.includes("resource-exhausted")
    ) {
      throw new Error(fnErr?.message || "Kode Toko tidak ditemukan atau PIN Kasir salah!");
    }
    console.error("Cloud Function verifyCashierPin failed:", fnErr);
    throw new Error(
      "Layanan verifikasi kasir sedang tidak tersedia. Pastikan koneksi internet stabil lalu coba lagi."
    );
  }
}

/* -------------------------------------------------------------
 * SUBSCRIPTION & IN-APP PURCHASE MANAGEMENT (30-DAY TRIAL & PRO)
 * ------------------------------------------------------------- */
export async function getUserSubscription(uid: string): Promise<UserSubscription | null> {
  if (!uid) return null;
  const docRef = doc(db, "users", uid, "subscription", "current");
  const snap = await getDoc(docRef);

  // Read-only di sisi client: aktivasi & evaluasi trial dikelola 100% oleh server `/api/trial/evaluate` (Admin SDK)
  if (!snap.exists()) {
    return null;
  }

  const sub = snap.data() as UserSubscription;

  // Evaluasi expiry lokal di memory bila melewati tanggal batas (tanpa write dari client)
  if (sub.status === "trial" && sub.trialEndsAt) {
    const trialEnd = new Date(sub.trialEndsAt).getTime();
    if (Date.now() > trialEnd) {
      return {
        ...sub,
        status: "expired",
        tier: "basic",
        isTrial: false,
      };
    }
  }

  if (sub.status === "active" && sub.validUntil && !sub.isLifetime) {
    const validEnd = new Date(sub.validUntil).getTime();
    if (Date.now() > validEnd) {
      return {
        ...sub,
        status: "expired",
        tier: "basic",
        isTrial: false,
      };
    }
  }

  return sub;
}

export async function initTrialSubscription(uid: string, fixedStartDate?: string): Promise<UserSubscription> {
  const startDate = fixedStartDate ? new Date(fixedStartDate) : new Date();
  const trialEnd = new Date(startDate.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 Days Free Trial from fixed start date
  const nowIso = new Date().toISOString();

  const trialSub: UserSubscription = {
    status: "trial",
    planId: "trial",
    planName: "Trial Gratis (30 Hari) + Akses HPP",
    industry: "" as any,
    tier: "pro",
    isTrial: true,
    trialStartedAt: startDate.toISOString(),
    trialEndsAt: trialEnd.toISOString(),
    currentPeriodStart: startDate.toISOString(),
    currentPeriodEnd: trialEnd.toISOString(),
    updatedAt: nowIso,
  };

  const docRef = doc(db, "users", uid, "subscription", "current");
  await setDoc(docRef, sanitizeForFirestore(trialSub), { merge: true });
  return trialSub;
}

export async function activateProSubscription(
  uid: string,
  planId: SubscriptionPlanId,
  txId?: string,
  amount?: number
): Promise<UserSubscription> {
  const now = new Date();
  const planDetails = getPlanDetails(planId);
  let days = planDetails?.durationDays || 30;
  let isLifetime = planId === "lifetime" || planId === "enterprise-lifetime";
  let planName = planDetails?.name || "Paket Bulanan PRO";
  const resolvedTier = planDetails?.tier || (planId.includes("basic") ? "basic" : planId.includes("enterprise") ? "enterprise" : "pro");

  if (!planDetails) {
    if (planId.includes("yearly") || planId === "yearly") {
      days = 365;
      planName = "Paket Tahunan PRO";
    } else if (isLifetime) {
      days = 3650;
      planName = "Paket Lifetime PRO";
    }
  }

  const validUntil = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  const nowIso = now.toISOString();
  const validUntilIso = validUntil.toISOString();

  const docRef = doc(db, "users", uid, "subscription", "current");
  const existingSnap = await getDoc(docRef);
  const existingData = existingSnap.exists() ? (existingSnap.data() as Partial<UserSubscription>) : {};

  const activeSub = sanitizeForFirestore({
    status: "active" as const,
    planId,
    planName,
    tier: resolvedTier,
    ...(planDetails?.industry ? { industry: planDetails.industry } : {}),
    isTrial: false,
    trialStartedAt: existingData.trialStartedAt || nowIso,
    trialEndsAt: existingData.trialEndsAt || nowIso,
    currentPeriodStart: nowIso,
    currentPeriodEnd: validUntilIso,
    validUntil: validUntilIso,
    isLifetime,
    lastPaymentId: txId,
    lastPaymentAmount: amount,
    updatedAt: nowIso,
  });

  await setDoc(docRef, activeSub, { merge: true });
  return { ...existingData, ...activeSub } as UserSubscription;
}

export async function updateUserIndustry(uid: string, industry: string): Promise<void> {
  if (!uid) return;
  const docRef = doc(db, "users", uid, "subscription", "current");
  const snap = await getDoc(docRef);

  if (!snap.exists()) {
    const sub = await initTrialSubscription(uid);
    await setDoc(docRef, sanitizeForFirestore({ ...sub, industry, updatedAt: new Date().toISOString() }), { merge: true });
  } else {
    // PRESERVE existing trialStartedAt and trialEndsAt!
    await setDoc(docRef, sanitizeForFirestore({ industry, updatedAt: new Date().toISOString() }), { merge: true });
  }
}


export async function createPaymentTransaction(tx: PaymentTransaction): Promise<void> {
  const docRef = doc(db, "payment_transactions", tx.id);
  await setDoc(docRef, sanitizeForFirestore(tx));
}

export async function getPaymentTransaction(txId: string): Promise<PaymentTransaction | null> {
  if (!txId) return null;
  const docRef = doc(db, "payment_transactions", txId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  return snap.data() as PaymentTransaction;
}

export async function updatePaymentTransaction(
  txId: string,
  updates: Partial<PaymentTransaction>
): Promise<void> {
  const docRef = doc(db, "payment_transactions", txId);
  await updateDoc(
    docRef,
    sanitizeForFirestore({
      ...updates,
      updatedAt: new Date().toISOString(),
    })
  );
}

/* -------------------------------------------------------------
 * RAW MATERIALS & INVENTORY MANAGEMENT (STOK BAHAN BAKU & KEMASAN)
 * ------------------------------------------------------------- */
export async function getRawMaterials(uid: string): Promise<RawMaterial[]> {
  if (!uid) return [];
  const colRef = collection(db, "users", uid, "raw_materials");
  const q = query(colRef, orderBy("name", "asc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as RawMaterial));
}

export async function saveRawMaterial(
  uid: string,
  material: Partial<RawMaterial>
): Promise<string> {
  if (!uid) throw new Error("UID wajib ada");
  const now = new Date().toISOString();
  const colRef = collection(db, "users", uid, "raw_materials");

  if (material.id) {
    const docRef = doc(colRef, material.id);
    const sanitized = sanitizeForFirestore({
      ...material,
      updatedAt: now,
    });
    await setDoc(docRef, sanitized, { merge: true });
    return material.id;
  } else {
    const sanitized = sanitizeForFirestore({
      name: material.name || "Bahan Baru",
      category: material.category || "Bahan Baku",
      stock: Number(material.stock || 0),
      unit: material.unit || "Pcs",
      costPerUnit: Number(material.costPerUnit || 0),
      minStockAlert: Number(material.minStockAlert || 10),
      sku: material.sku || "",
      notes: material.notes || "",
      createdAt: now,
      updatedAt: now,
    });
    const newDoc = await addDoc(colRef, sanitized);
    return newDoc.id;
  }
}

export async function deleteRawMaterial(uid: string, materialId: string): Promise<void> {
  if (!uid || !materialId) return;
  const docRef = doc(db, "users", uid, "raw_materials", materialId);
  await deleteDoc(docRef);
}

export async function restockRawMaterial(
  uid: string,
  materialId: string,
  addedStock: number,
  totalCost?: number,
  recordExpense: boolean = true
): Promise<void> {
  if (!uid || !materialId || addedStock <= 0) return;
  const docRef = doc(db, "users", uid, "raw_materials", materialId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return;

  const mat = snap.data() as RawMaterial;
  const newStock = (mat.stock || 0) + addedStock;
  const newCostPerUnit = totalCost && totalCost > 0 ? totalCost / addedStock : mat.costPerUnit;

  await updateDoc(docRef, {
    stock: newStock,
    costPerUnit: newCostPerUnit,
    updatedAt: new Date().toISOString(),
  });

  // Catat otomatis ke buku pengeluaran jika diinginkan
  if (recordExpense && totalCost && totalCost > 0) {
    await createExpense(uid, {
      category: "Belanja Bahan Baku",
      amount: totalCost,
      description: `Restock ${mat.name}: +${addedStock} ${mat.unit}`,
      date: new Date().toISOString().slice(0, 10),
    });
  }
}

export async function importHppRecipeToRawMaterials(
  uid: string,
  recipe: HppRecipe
): Promise<number> {
  if (!uid || !recipe) return 0;
  const existingList = await getRawMaterials(uid);
  let importedCount = 0;

  // 1. Import Bahan Baku dari Resep
  for (const ing of recipe.ingredients || []) {
    const found = existingList.find(
      (m) => m.name.toLowerCase().trim() === ing.name.toLowerCase().trim()
    );
    if (!found) {
      const costPerUnit = ing.packageQty > 0 ? ing.packagePrice / ing.packageQty : ing.cost;
      await saveRawMaterial(uid, {
        name: ing.name,
        category: "Bahan Baku",
        stock: ing.packageQty || 1000,
        unit: ing.packageUnit || ing.usedUnit || "Gram",
        costPerUnit: costPerUnit,
        minStockAlert: (ing.packageQty || 1000) * 0.2, // 20% buffer
        notes: `Diimpor otomatis dari Resep ${recipe.name}`,
      });
      importedCount++;
    }
  }

  // 2. Import Kemasan dari Resep
  for (const pack of recipe.packagings || []) {
    const found = existingList.find(
      (m) => m.name.toLowerCase().trim() === pack.name.toLowerCase().trim()
    );
    if (!found) {
      await saveRawMaterial(uid, {
        name: pack.name,
        category: "Kemasan",
        stock: 100,
        unit: "Pcs",
        costPerUnit: pack.unitPrice || pack.cost,
        minStockAlert: 20,
        notes: `Kemasan diimpor dari Resep ${recipe.name}`,
      });
      importedCount++;
    }
  }

  return importedCount;
}

export async function deductRawMaterialsForTransaction(
  uid: string,
  items: Array<{ productId: string; quantity: number }>
): Promise<Array<{ materialName: string; remainingStock: number; isLow: boolean }>> {
  if (!uid || !items || items.length === 0) return [];

  const [products, rawMaterials] = await Promise.all([
    getProducts(uid),
    getRawMaterials(uid),
  ]);

  const lowStockWarnings: Array<{ materialName: string; remainingStock: number; isLow: boolean }> = [];
  const batch = writeBatch(db);
  let hasUpdates = false;

  for (const item of items) {
    const product = products.find((p) => p.id === item.productId);
    if (!product || !product.rawMaterialDeductions || product.rawMaterialDeductions.length === 0) {
      continue;
    }

    for (const deduction of product.rawMaterialDeductions) {
      const targetMat = rawMaterials.find(
        (m) => m.id === deduction.materialId || m.name.toLowerCase().trim() === deduction.materialName.toLowerCase().trim()
      );

      if (targetMat) {
        const totalDeducted = deduction.amount * item.quantity;
        const newStock = Math.max(0, (targetMat.stock || 0) - totalDeducted);
        targetMat.stock = newStock; // update local

        const docRef = doc(db, "users", uid, "raw_materials", targetMat.id);
        batch.update(docRef, {
          stock: newStock,
          updatedAt: new Date().toISOString(),
        });
        hasUpdates = true;

        if (newStock <= (targetMat.minStockAlert || 10)) {
          lowStockWarnings.push({
            materialName: targetMat.name,
            remainingStock: newStock,
            isLow: true,
          });
        }
      }
    }
  }

  if (hasUpdates) {
    await batch.commit();
  }

  return lowStockWarnings;
}

/* -------------------------------------------------------------
 * INCOMING DIGITAL ORDERS & LIVE KITCHEN HUB (100% IN-APP)
 * ------------------------------------------------------------- */
export async function createIncomingOrder(
  storeCode: string,
  orderData: {
    ownerUid: string;
    customerName: string;
    orderType: "dine-in" | "takeaway";
    tableNumber: string;
    items: IncomingOrderItem[];
    totalAmount: number;
    totalQty: number;
    generalNotes?: string;
  }
): Promise<{ id: string; orderNumber: string }> {
  if (!orderData.ownerUid) throw new Error("Owner UID wajib ada");

  const now = new Date().toISOString();
  const rawNum = Math.floor(100 + Math.random() * 900);
  const orderNumber = `ORD-${rawNum}`;

  const colRef = collection(db, "users", orderData.ownerUid, "incoming_orders");
  const payload: Omit<IncomingOrder, "id"> = {
    orderNumber,
    storeCode: storeCode.toUpperCase().trim(),
    ownerUid: orderData.ownerUid,
    customerName: orderData.customerName || "Pelanggan",
    orderType: orderData.orderType || "dine-in",
    tableNumber: orderData.tableNumber || "Meja 01",
    items: orderData.items || [],
    totalAmount: Number(orderData.totalAmount || 0),
    totalQty: Number(orderData.totalQty || 0),
    generalNotes: orderData.generalNotes || "",
    status: "PENDING",
    createdAt: now,
    updatedAt: now,
  };

  const docRef = await addDoc(colRef, sanitizeForFirestore(payload));
  return { id: docRef.id, orderNumber };
}

export function subscribeIncomingOrders(
  ownerUid: string,
  callback: (orders: IncomingOrder[]) => void
): Unsubscribe {
  if (!ownerUid) {
    callback([]);
    return () => {};
  }

  const colRef = collection(db, "users", ownerUid, "incoming_orders");
  const q = query(colRef, orderBy("createdAt", "desc"), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const orders = snapshot.docs.map(
        (doc) => ({ id: doc.id, ...doc.data() } as IncomingOrder)
      );
      callback(orders);
    },
    (err) => {
      console.warn("Failed to listen to incoming orders:", err);
    }
  );
}

export async function updateOrderStatus(
  ownerUid: string,
  orderId: string,
  status: OrderStatus
): Promise<void> {
  if (!ownerUid || !orderId) return;
  const docRef = doc(db, "users", ownerUid, "incoming_orders", orderId);
  await updateDoc(docRef, {
    status,
    updatedAt: new Date().toISOString(),
  });
}

export function subscribeSingleOrder(
  ownerUid: string,
  orderId: string,
  callback: (order: IncomingOrder | null) => void
): Unsubscribe {
  if (!ownerUid || !orderId) {
    callback(null);
    return () => {};
  }

  const docRef = doc(db, "users", ownerUid, "incoming_orders", orderId);

  return onSnapshot(
    docRef,
    (snap) => {
      if (!snap.exists()) {
        callback(null);
      } else {
        callback({ id: snap.id, ...snap.data() } as IncomingOrder);
      }
    },
    (err) => {
      console.warn("Failed to listen to single order:", err);
    }
  );
}






// ----------------------------------------------------------------------
// COFFEESHOP LOYALTY FUNCTIONS
// ----------------------------------------------------------------------

export async function fetchLoyaltyCard(ownerUid: string, customerId: string) {
  if (!ownerUid || !customerId) return null;
  const docRef = doc(db, "users", ownerUid, "loyalty_cards", customerId);
  const snap = await getDoc(docRef);
  if (snap.exists()) {
    return { id: snap.id, ...snap.data() };
  }
  return null;
}

export function subscribeLoyaltyCards(
  ownerUid: string,
  callback: (cards: any[]) => void
) {
  if (!ownerUid) {
    callback([]);
    return () => {};
  }
  const q = query(
    collection(db, "users", ownerUid, "loyalty_cards"),
    orderBy("updatedAt", "desc")
  );
  return onSnapshot(
    q,
    (snap) => {
      const cards = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      callback(cards);
    },
    (err) => console.error("Failed to fetch loyalty cards", err)
  );
}

export async function addLoyaltyStamp(
  ownerUid: string,
  customerId: string,
  customerName: string,
  stampsToAdd: number,
  customerPhone?: string
) {
  if (!ownerUid || !customerId || stampsToAdd <= 0) return;
  const docRef = doc(db, "users", ownerUid, "loyalty_cards", customerId);
  const snap = await getDoc(docRef);
  const now = new Date().toISOString();

  if (snap.exists()) {
    const data = snap.data();
    let current = data.stampsCurrentCard + stampsToAdd;
    let total = data.stampsTotal + stampsToAdd;
    let redeemed = data.redeemedAt || [];

    // Auto-redeem check could be handled in UI, but here we just store raw count
    // A card typically has 10 stamps.

    await updateDoc(docRef, {
      stampsCurrentCard: current,
      stampsTotal: total,
      lastVisit: now,
      updatedAt: now,
    });
  } else {
    await setDoc(docRef, {
      customerName,
      customerPhone: customerPhone || "",
      stampsTotal: stampsToAdd,
      stampsCurrentCard: stampsToAdd,
      lastVisit: now,
      redeemedAt: [],
      createdAt: now,
      updatedAt: now,
    });
  }
}

export async function redeemLoyaltyCard(ownerUid: string, customerId: string) {
  if (!ownerUid || !customerId) return;
  const docRef = doc(db, "users", ownerUid, "loyalty_cards", customerId);
  const snap = await getDoc(docRef);
  if (snap.exists()) {
    const data = snap.data();
    if (data.stampsCurrentCard >= 10) {
      await updateDoc(docRef, {
        stampsCurrentCard: data.stampsCurrentCard - 10,
        redeemedAt: arrayUnion(new Date().toISOString()),
        updatedAt: new Date().toISOString(),
      });
    } else {
      throw new Error("Stempel tidak cukup untuk ditukar.");
    }
  }
}

// ----------------------------------------------------------------------
// LAUNDRY FUNCTIONS
// ----------------------------------------------------------------------
export function subscribeLaundryOrders(
  ownerUid: string,
  callback: (orders: any[]) => void
) {
  if (!ownerUid) {
    callback([]);
    return () => {};
  }
  const q = query(
    collection(db, "users", ownerUid, "laundry_orders"),
    orderBy("createdAt", "desc"),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const data = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      callback(data);
    },
    (err) => console.error("Failed to fetch laundry orders", err)
  );
}

export async function updateLaundryStatus(
  ownerUid: string,
  orderId: string,
  status: string
) {
  if (!ownerUid || !orderId) return;
  const docRef = doc(db, "users", ownerUid, "laundry_orders", orderId);
  await updateDoc(docRef, {
    status,
    updatedAt: new Date().toISOString(),
  });
}

export async function createLaundryOrder(
  ownerUid: string,
  data: Omit<LaundryOrder, "id" | "createdAt" | "updatedAt">
): Promise<string> {
  if (!ownerUid) throw new Error("UID toko tidak valid.");
  const now = new Date().toISOString();
  const colRef = collection(db, "users", ownerUid, "laundry_orders");
  const payload = sanitizeForFirestore({
    ...data,
    createdAt: now,
    updatedAt: now,
  });
  const res = await addDoc(colRef, payload);
  return res.id;
}

// ----------------------------------------------------------------------
// SALON FUNCTIONS
// ----------------------------------------------------------------------
export function subscribeAppointments(
  ownerUid: string,
  callback: (appts: any[]) => void
) {
  if (!ownerUid) {
    callback([]);
    return () => {};
  }
  const q = query(
    collection(db, "users", ownerUid, "salon_appointments"),
    orderBy("scheduledAt", "asc")
  );
  return onSnapshot(
    q,
    (snap) => {
      const data = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      callback(data);
    },
    (err) => console.error("Failed to fetch appointments", err)
  );
}

export function subscribeStylists(
  ownerUid: string,
  callback: (stylists: any[]) => void
) {
  if (!ownerUid) {
    callback([]);
    return () => {};
  }
  const q = collection(db, "users", ownerUid, "salon_stylists");
  return onSnapshot(
    q,
    (snap) => {
      const data = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      callback(data);
    },
    (err) => console.error("Failed to fetch stylists", err)
  );
}

export async function createStylist(
  ownerUid: string,
  data: Omit<Stylist, "id" | "createdAt">
): Promise<string> {
  if (!ownerUid) throw new Error("UID toko tidak valid.");
  const colRef = collection(db, "users", ownerUid, "salon_stylists");
  const payload = sanitizeForFirestore({
    ...data,
    commissionRate: Number(data.commissionRate) || 0,
    isActive: data.isActive !== false,
    createdAt: new Date().toISOString(),
  });
  const res = await addDoc(colRef, payload);
  return res.id;
}

export function subscribeSalonServices(
  ownerUid: string,
  callback: (services: SalonService[]) => void
) {
  if (!ownerUid) {
    callback([]);
    return () => {};
  }
  const q = query(collection(db, "users", ownerUid, "salon_services"));
  return onSnapshot(
    q,
    (snap) => {
      const data = snap.docs.map((d) => ({ id: d.id, ...d.data() } as SalonService));
      callback(data);
    },
    (err) => console.error("Failed to fetch salon services", err)
  );
}

export async function createSalonService(
  ownerUid: string,
  data: Omit<SalonService, "id">
): Promise<string> {
  if (!ownerUid) throw new Error("UID toko tidak valid.");
  const colRef = collection(db, "users", ownerUid, "salon_services");
  const payload = sanitizeForFirestore({
    ...data,
    price: Number(data.price) || 0,
    durationMinutes: Number(data.durationMinutes) || 30,
    commissionValue: Number(data.commissionValue) || 0,
    isActive: data.isActive !== false,
    createdAt: new Date().toISOString(),
  });
  const res = await addDoc(colRef, payload);
  return res.id;
}

// ----------------------------------------------------------------------
// RETAIL FUNCTIONS
// ----------------------------------------------------------------------
export function subscribePurchaseOrders(
  ownerUid: string,
  callback: (pos: any[]) => void
) {
  if (!ownerUid) {
    callback([]);
    return () => {};
  }
  const q = query(
    collection(db, "users", ownerUid, "retail_pos"),
    orderBy("createdAt", "desc")
  );
  return onSnapshot(
    q,
    (snap) => {
      const data = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      callback(data);
    },
    (err) => console.error("Failed to fetch POs", err)
  );
}

export async function createPurchaseOrder(
  ownerUid: string,
  data: Omit<PurchaseOrder, "id" | "createdAt" | "updatedAt">
): Promise<string> {
  if (!ownerUid) throw new Error("UID toko tidak valid.");
  const now = new Date().toISOString();
  const colRef = collection(db, "users", ownerUid, "retail_pos");
  const payload = sanitizeForFirestore({
    ...data,
    createdAt: now,
    updatedAt: now,
  });
  const res = await addDoc(colRef, payload);
  return res.id;
}

export async function receivePurchaseOrder(
  ownerUid: string,
  poId: string,
  items: any[]
) {
  if (!ownerUid || !poId) return;
  
  const batch = writeBatch(db);
  const poRef = doc(db, "users", ownerUid, "retail_pos", poId);
  
  batch.update(poRef, {
    status: "received",
    receivedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  // Update stock for each product
  for (const item of items) {
    if (item.productId) {
      const prodRef = doc(db, "users", ownerUid, "products", item.productId);
      batch.update(prodRef, {
        stock: increment(item.qty),
        costPrice: item.buyPrice, // Update HPP
        updatedAt: new Date().toISOString(),
      });
    }
  }

  await batch.commit();
}

// ----------------------------------------------------------------------
// RESTAURANT TABLES (FnB)
// ----------------------------------------------------------------------
export function subscribeTables(
  ownerUid: string,
  onUpdate: (tables: any[]) => void
) {
  if (!ownerUid) return () => {};
  const q = query(collection(db, "users", ownerUid, "fnb_tables"), orderBy("tableNumber", "asc"));
  return onSnapshot(q, (snap) => {
    onUpdate(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

export async function addTable(ownerUid: string, tableData: any) {
  if (!ownerUid) return;
  const colRef = collection(db, "users", ownerUid, "fnb_tables");
  const now = new Date().toISOString();
  await addDoc(
    colRef,
    sanitizeForFirestore({
      ...tableData,
      createdAt: now,
      updatedAt: now,
    })
  );
}

export async function batchAddTables(ownerUid: string, tables: any[]): Promise<number> {
  if (!ownerUid || tables.length === 0) return 0;
  const colRef = collection(db, "users", ownerUid, "fnb_tables");
  const batch = writeBatch(db);
  const now = new Date().toISOString();
  for (const t of tables) {
    const docRef = doc(colRef);
    batch.set(
      docRef,
      sanitizeForFirestore({
        ...t,
        createdAt: now,
        updatedAt: now,
      })
    );
  }
  await batch.commit();
  return tables.length;
}

export async function updateTableStatus(
  ownerUid: string,
  tableId: string,
  updates: any
) {
  if (!ownerUid || !tableId) return;
  const ref = doc(db, "users", ownerUid, "fnb_tables", tableId);
  await updateDoc(
    ref,
    sanitizeForFirestore({
      ...updates,
      updatedAt: new Date().toISOString(),
    })
  );
}

export async function deleteTable(ownerUid: string, tableId: string) {
  if (!ownerUid || !tableId) return;
  const ref = doc(db, "users", ownerUid, "fnb_tables", tableId);
  await deleteDoc(ref);
}

// ----------------------------------------------------------------------
// PICKUP & DELIVERY (LAUNDRY)
// ----------------------------------------------------------------------
export function subscribePickupDeliveries(
  ownerUid: string,
  onUpdate: (orders: any[]) => void
) {
  if (!ownerUid) return () => {};
  const q = query(
    collection(db, "users", ownerUid, "laundry_deliveries"),
    orderBy("pickupTime", "asc")
  );
  return onSnapshot(q, (snap) => {
    onUpdate(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

export async function addPickupDelivery(ownerUid: string, data: any) {
  if (!ownerUid) return;
  const colRef = collection(db, "users", ownerUid, "laundry_deliveries");
  await addDoc(
    colRef,
    sanitizeForFirestore({
      ...data,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
  );
}

export async function updatePickupDeliveryStatus(
  ownerUid: string,
  orderId: string,
  status: string
) {
  if (!ownerUid || !orderId) return;
  const ref = doc(db, "users", ownerUid, "laundry_deliveries", orderId);
  await updateDoc(ref, {
    status,
    updatedAt: new Date().toISOString(),
  });
}

// ----------------------------------------------------------------------
// PAKET A: CASHIER SHIFTS (BUKA / TUTUP LACI KASIR)
// ----------------------------------------------------------------------
export async function getActiveShift(uid: string): Promise<CashierShift | null> {
  if (!uid) return null;
  const colRef = collection(db, "users", uid, "shifts");
  const q = query(colRef, where("status", "==", "open"), limit(1));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const d = snap.docs[0];
  return { id: d.id, ...d.data() } as CashierShift;
}

export async function getShifts(uid: string, limitCount = 30): Promise<CashierShift[]> {
  if (!uid) return [];
  const colRef = collection(db, "users", uid, "shifts");
  const q = query(colRef, orderBy("openedAt", "desc"), limit(limitCount));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as CashierShift));
}

export async function openCashierShift(
  uid: string,
  params: { cashierName: string; role: "owner" | "cashier" | "supervisor"; openingCash: number; notes?: string }
): Promise<CashierShift> {
  if (!uid) throw new Error("UID toko tidak valid.");
  const now = new Date().toISOString();
  const openingCash = Math.max(0, Number(params.openingCash) || 0);
  const payload = sanitizeForFirestore({
    cashierName: params.cashierName.trim() || "Kasir",
    role: params.role,
    status: "open",
    openedAt: now,
    openingCash,
    cashSalesTotal: 0,
    nonCashSalesTotal: 0,
    cashInTotal: 0,
    cashOutTotal: 0,
    expectedCash: openingCash,
    transactionCount: 0,
    cashMovements: [],
    notes: params.notes?.trim() || "",
    createdAt: now,
    updatedAt: now,
  });
  const colRef = collection(db, "users", uid, "shifts");
  const res = await addDoc(colRef, payload);
  return { id: res.id, ...payload } as CashierShift;
}

export async function addShiftCashMovement(
  uid: string,
  shiftId: string,
  movement: { type: "in" | "out"; amount: number; reason: string }
): Promise<void> {
  if (!uid || !shiftId) throw new Error("Shift aktif tidak valid.");
  const amt = Math.max(0, Number(movement.amount) || 0);
  if (amt <= 0) throw new Error("Nominal kas harus lebih dari 0.");

  const shiftRef = doc(db, "users", uid, "shifts", shiftId);
  const snap = await getDoc(shiftRef);
  if (!snap.exists()) throw new Error("Data shift tidak ditemukan.");
  const current = snap.data() as CashierShift;

  const entry: ShiftCashMovement = {
    id: `mv_${Date.now()}`,
    type: movement.type,
    amount: amt,
    reason: movement.reason.trim() || (movement.type === "in" ? "Kas Masuk" : "Kas Keluar"),
    createdAt: new Date().toISOString(),
  };

  const newCashIn = (Number(current.cashInTotal) || 0) + (movement.type === "in" ? amt : 0);
  const newCashOut = (Number(current.cashOutTotal) || 0) + (movement.type === "out" ? amt : 0);
  const expectedCash =
    (Number(current.openingCash) || 0) +
    (Number(current.cashSalesTotal) || 0) +
    newCashIn -
    newCashOut;

  await updateDoc(shiftRef, {
    cashInTotal: newCashIn,
    cashOutTotal: newCashOut,
    expectedCash,
    cashMovements: arrayUnion(entry),
    updatedAt: new Date().toISOString(),
  });
}

export async function recordShiftSale(
  uid: string,
  shiftId: string,
  paymentMethod: string,
  totalAmount: number
): Promise<void> {
  if (!uid || !shiftId) return;
  const shiftRef = doc(db, "users", uid, "shifts", shiftId);
  const isCash = paymentMethod === "cash";
  await updateDoc(shiftRef, {
    cashSalesTotal: increment(isCash ? totalAmount : 0),
    nonCashSalesTotal: increment(isCash ? 0 : totalAmount),
    expectedCash: increment(isCash ? totalAmount : 0),
    transactionCount: increment(1),
    updatedAt: new Date().toISOString(),
  });
}

export async function closeCashierShift(
  uid: string,
  shiftId: string,
  params: { actualCash: number; notes?: string }
): Promise<CashierShift> {
  if (!uid || !shiftId) throw new Error("Shift aktif tidak valid.");
  const shiftRef = doc(db, "users", uid, "shifts", shiftId);
  const snap = await getDoc(shiftRef);
  if (!snap.exists()) throw new Error("Data shift tidak ditemukan.");
  const current = snap.data() as CashierShift;

  const expectedCash =
    (Number(current.openingCash) || 0) +
    (Number(current.cashSalesTotal) || 0) +
    (Number(current.cashInTotal) || 0) -
    (Number(current.cashOutTotal) || 0);
  const actualCash = Math.max(0, Number(params.actualCash) || 0);
  const discrepancy = actualCash - expectedCash;
  const now = new Date().toISOString();

  const updatePayload = sanitizeForFirestore({
    status: "closed",
    closedAt: now,
    expectedCash,
    actualCash,
    discrepancy,
    notes: params.notes?.trim() || current.notes || "",
    updatedAt: now,
  });

  await updateDoc(shiftRef, updatePayload);
  return { ...current, ...updatePayload, id: shiftId } as CashierShift;
}

// ----------------------------------------------------------------------
// PAKET A: VOID / REFUND TRANSAKSI + AUTO RESTORE STOK
// ----------------------------------------------------------------------
export async function voidTransaction(
  uid: string,
  trx: Transaction,
  reason: string,
  voidedBy: string
): Promise<void> {
  if (!uid || !trx.id) throw new Error("Transaksi tidak valid.");
  if (trx.status === "cancelled") throw new Error("Transaksi ini sudah dibatalkan sebelumnya.");

  const now = new Date().toISOString();
  const batch = writeBatch(db);

  // 1. Update status transaksi menjadi cancelled (field finansial inti tetap immutable)
  const trxRef = doc(db, "users", uid, "transactions", trx.id);
  batch.update(trxRef, {
    status: "cancelled",
    voidReason: reason.trim() || "Dibatalkan / Retur oleh Owner",
    voidedAt: now,
    voidedBy: voidedBy.trim() || "Owner",
    updatedAt: now,
  });

  // 2. Kembalikan stok setiap produk & catat ke stock_logs
  const logsCol = collection(db, "users", uid, "stock_logs");
  for (const item of trx.items || []) {
    if (!item.productId) continue;
    const prodRef = doc(db, "users", uid, "products", item.productId);
    const prodSnap = await getDoc(prodRef);
    if (prodSnap.exists()) {
      const currentStock = Number(prodSnap.data()?.stock) || 0;
      const qtyRestored = Number(item.quantity) || 0;
      if (qtyRestored > 0) {
        batch.update(prodRef, {
          stock: increment(qtyRestored),
          updatedAt: now,
        });
        const logRef = doc(logsCol);
        batch.set(
          logRef,
          sanitizeForFirestore({
            productId: item.productId,
            productName: item.productName,
            type: "void",
            qtyBefore: currentStock,
            qtyChange: qtyRestored,
            qtyAfter: currentStock + qtyRestored,
            reason: `Void ${trx.invoiceNumber}: ${reason.trim() || "Retur"}`,
            referenceId: trx.id,
            createdAt: now,
          })
        );
      }
    }
  }

  // 3. Jika transaksi sebelumnya Kasbon/Piutang, kurangi piutang pelanggan
  if (trx.paymentMethod === "debt" && trx.customerId) {
    const custRef = doc(db, "users", uid, "customers", trx.customerId);
    const custSnap = await getDoc(custRef);
    if (custSnap.exists()) {
      const currentDebt = Number(custSnap.data()?.totalDebt) || 0;
      const newDebt = Math.max(0, currentDebt - (Number(trx.totalAmount) || 0));
      batch.update(custRef, {
        totalDebt: newDebt,
        updatedAt: now,
      });
    }
  }

  await batch.commit();
}

// ----------------------------------------------------------------------
// PAKET C: OPEN BILLS (HOLD CART & SPLIT BILL)
// ----------------------------------------------------------------------
export function subscribeOpenBills(
  uid: string,
  callback: (bills: OpenBill[]) => void
): Unsubscribe {
  if (!uid) {
    callback([]);
    return () => {};
  }
  const q = query(
    collection(db, "users", uid, "open_bills"),
    where("status", "==", "open"),
    orderBy("updatedAt", "desc")
  );
  return onSnapshot(
    q,
    (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, ...d.data() } as OpenBill)));
    },
    (err) => console.error("Failed subscribing open_bills:", err)
  );
}

export async function createOpenBill(
  uid: string,
  data: Omit<OpenBill, "id" | "createdAt" | "updatedAt">
): Promise<OpenBill> {
  if (!uid) throw new Error("UID toko tidak valid.");
  const now = new Date().toISOString();
  const payload = sanitizeForFirestore({
    ...data,
    status: data.status || "open",
    createdAt: now,
    updatedAt: now,
  });
  const res = await addDoc(collection(db, "users", uid, "open_bills"), payload);
  return { id: res.id, ...payload } as OpenBill;
}

export async function updateOpenBill(
  uid: string,
  billId: string,
  updates: Partial<OpenBill>
): Promise<void> {
  if (!uid || !billId) return;
  const ref = doc(db, "users", uid, "open_bills", billId);
  await updateDoc(
    ref,
    sanitizeForFirestore({
      ...updates,
      updatedAt: new Date().toISOString(),
    })
  );
}

export async function deleteOpenBill(uid: string, billId: string): Promise<void> {
  if (!uid || !billId) return;
  await deleteDoc(doc(db, "users", uid, "open_bills", billId));
}

// ----------------------------------------------------------------------
// PAKET C: STOCK LOGS & STOCK OPNAME (KARTU STOK)
// ----------------------------------------------------------------------
export async function getStockLogs(uid: string, limitCount = 200): Promise<StockLog[]> {
  if (!uid) return [];
  const q = query(
    collection(db, "users", uid, "stock_logs"),
    orderBy("createdAt", "desc"),
    limit(limitCount)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockLog));
}

export async function addStockLog(
  uid: string,
  log: Omit<StockLog, "id" | "createdAt">
): Promise<void> {
  if (!uid) return;
  await addDoc(
    collection(db, "users", uid, "stock_logs"),
    sanitizeForFirestore({
      ...log,
      createdAt: new Date().toISOString(),
    })
  );
}

export async function applyStockOpnameBatch(
  uid: string,
  adjustments: Array<{
    productId: string;
    productName: string;
    qtyBefore: number;
    qtyAfter: number;
    reason: string;
  }>
): Promise<number> {
  if (!uid) throw new Error("UID toko tidak valid.");
  const changed = adjustments.filter((a) => a.qtyAfter !== a.qtyBefore);
  if (changed.length === 0) return 0;

  const now = new Date().toISOString();
  const batch = writeBatch(db);
  const logsCol = collection(db, "users", uid, "stock_logs");

  for (const adj of changed) {
    const prodRef = doc(db, "users", uid, "products", adj.productId);
    batch.update(prodRef, {
      stock: Math.max(0, Number(adj.qtyAfter) || 0),
      updatedAt: now,
    });
    const logRef = doc(logsCol);
    batch.set(
      logRef,
      sanitizeForFirestore({
        productId: adj.productId,
        productName: adj.productName,
        type: "opname" as StockLogType,
        qtyBefore: adj.qtyBefore,
        qtyChange: adj.qtyAfter - adj.qtyBefore,
        qtyAfter: Math.max(0, adj.qtyAfter),
        reason: adj.reason.trim() || "Stock Opname Fisik",
        createdAt: now,
      })
    );
  }

  await batch.commit();
  return changed.length;
}

// ----------------------------------------------------------------------
// PAKET D: PROMOS & VOUCHERS
// ----------------------------------------------------------------------
export async function getPromos(uid: string): Promise<PromoRule[]> {
  if (!uid) return [];
  const q = query(collection(db, "users", uid, "promos"), orderBy("createdAt", "desc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as PromoRule));
}

export async function createPromo(
  uid: string,
  data: Omit<PromoRule, "id" | "createdAt" | "updatedAt">
): Promise<PromoRule> {
  if (!uid) throw new Error("UID toko tidak valid.");
  const now = new Date().toISOString();
  const payload = sanitizeForFirestore({
    ...data,
    code: data.code ? data.code.trim().toUpperCase() : undefined,
    value: Math.max(0, Number(data.value) || 0),
    minPurchase: data.minPurchase ? Math.max(0, Number(data.minPurchase)) : 0,
    maxDiscount: data.maxDiscount ? Math.max(0, Number(data.maxDiscount)) : 0,
    isActive: data.isActive !== false,
    createdAt: now,
    updatedAt: now,
  });
  const res = await addDoc(collection(db, "users", uid, "promos"), payload);
  return { id: res.id, ...payload } as PromoRule;
}

export async function updatePromo(
  uid: string,
  promoId: string,
  updates: Partial<PromoRule>
): Promise<void> {
  if (!uid || !promoId) return;
  await updateDoc(
    doc(db, "users", uid, "promos", promoId),
    sanitizeForFirestore({
      ...updates,
      updatedAt: new Date().toISOString(),
    })
  );
}

export async function deletePromo(uid: string, promoId: string): Promise<void> {
  if (!uid || !promoId) return;
  await deleteDoc(doc(db, "users", uid, "promos", promoId));
}

// ----------------------------------------------------------------------
// PAKET D: STYLIST COMMISSIONS (SALON AUTO-KOMISI)
// ----------------------------------------------------------------------
export async function getStylistCommissions(
  uid: string,
  limitCount = 200
): Promise<StylistCommission[]> {
  if (!uid) return [];
  const q = query(
    collection(db, "users", uid, "stylist_commissions"),
    orderBy("createdAt", "desc"),
    limit(limitCount)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as StylistCommission));
}

export async function recordStylistCommission(
  uid: string,
  data: Omit<StylistCommission, "id" | "createdAt">
): Promise<void> {
  if (!uid) return;
  await addDoc(
    collection(db, "users", uid, "stylist_commissions"),
    sanitizeForFirestore({
      ...data,
      createdAt: new Date().toISOString(),
    })
  );
}

// ----------------------------------------------------------------------
// PAKET D: PUBLIC LAUNDRY TRACKING (NON-PII)
// ----------------------------------------------------------------------
export async function syncPublicLaundryTracking(params: {
  ownerUid: string;
  storeCode: string;
  storeName: string;
  order: Pick<
    LaundryOrder,
    | "orderNumber"
    | "customerName"
    | "serviceType"
    | "weightKg"
    | "totalItems"
    | "totalAmount"
    | "status"
    | "notes"
    | "estimatedDoneAt"
  >;
}): Promise<string> {
  const safeStore = params.storeCode.trim().toUpperCase();
  const safeOrder = params.order.orderNumber.trim().toUpperCase();
  const trackingCode = `${safeStore}_${safeOrder}`;
  const now = new Date().toISOString();

  const payload = sanitizeForFirestore({
    trackingCode,
    ownerUid: params.ownerUid,
    storeCode: safeStore,
    storeName: params.storeName || "Laundry UMKM",
    orderNumber: safeOrder,
    customerName: params.order.customerName,
    serviceType: params.order.serviceType,
    weightKg: params.order.weightKg,
    totalItems: params.order.totalItems,
    totalAmount: Number(params.order.totalAmount) || 0,
    status: params.order.status as LaundryStatus,
    notes: params.order.notes || "",
    estimatedDoneAt: params.order.estimatedDoneAt || "",
    createdAt: now,
    updatedAt: now,
  });

  await setDoc(doc(db, "public_laundry_tracking", trackingCode), payload, { merge: true });
  return trackingCode;
}

export async function getPublicLaundryTracking(
  storeCode: string,
  orderNumber: string
): Promise<PublicLaundryTracking | null> {
  const safeStore = storeCode.trim().toUpperCase();
  const safeOrder = orderNumber.trim().toUpperCase();
  if (!safeStore || !safeOrder) return null;
  const trackingCode = `${safeStore}_${safeOrder}`;
  const snap = await getDoc(doc(db, "public_laundry_tracking", trackingCode));
  if (!snap.exists()) return null;
  return { trackingCode, ...snap.data() } as PublicLaundryTracking;
}

/* -------------------------------------------------------------
 * TRIAL ONBOARDING BATCH INITIAL SETUP (KASIR, KATEGORI, MEJA, STARTER)
 * ------------------------------------------------------------- */
export interface OnboardingApplyResult {
  syncedCashiersCount: number;
  seededCategoriesCount: number;
  seededProductsCount: number;
  seededTablesCount: number;
}

export async function applyOnboardingSetup(
  uid: string,
  industry: IndustryPack,
  options?: OnboardingSetupOptions
): Promise<OnboardingApplyResult> {
  const result: OnboardingApplyResult = {
    syncedCashiersCount: 0,
    seededCategoriesCount: 0,
    seededProductsCount: 0,
    seededTablesCount: 0,
  };
  if (!uid || !options) return result;

  const now = new Date().toISOString();
  const preset = INDUSTRY_ONBOARDING_PRESETS[industry] || INDUSTRY_ONBOARDING_PRESETS.universal;

  // 1. Sinkronisasi Akun Kasir Awal
  if (options.cashiers && options.cashiers.length > 0) {
    const existingCashiers = await getCashiers(uid);
    const hasOnlyDefaultCashier =
      existingCashiers.length === 1 && existingCashiers[0].id === "default_cashier";

    const validDrafts = options.cashiers.filter(
      (c) => c.name.trim().length > 0 && c.pin.trim().length >= 4
    );

    if (validDrafts.length > 0) {
      const batch = writeBatch(db);
      let usedDefaultSlot = false;

      for (const draft of validDrafts) {
        const cleanName = draft.name.trim();
        const cleanPin = draft.pin.trim();
        const cleanRole = draft.role || "cashier";

        if (draft.isExisting && draft.id) {
          const ref = doc(db, "users", uid, "cashiers", draft.id);
          batch.set(
            ref,
            sanitizeForFirestore({
              name: cleanName,
              pin: cleanPin,
              role: cleanRole,
              isActive: true,
              updatedAt: now,
            }),
            { merge: true }
          );
          result.syncedCashiersCount++;
        } else if (hasOnlyDefaultCashier && !usedDefaultSlot) {
          // Ganti slot default_cashier agar tidak duplikat "Kasir Utama + Kasir 1"
          usedDefaultSlot = true;
          const ref = doc(db, "users", uid, "cashiers", "default_cashier");
          batch.set(
            ref,
            sanitizeForFirestore({
              name: cleanName,
              pin: cleanPin,
              role: cleanRole,
              isActive: true,
              notes: "Dibuat dari Setup Awal Usaha",
              createdAt: existingCashiers[0].createdAt || now,
              updatedAt: now,
            }),
            { merge: true }
          );
          result.syncedCashiersCount++;
        } else {
          // Cek apakah sudah ada kasir dengan nama & pin persis sama (idempotent)
          const duplicate = existingCashiers.find(
            (ex) =>
              ex.name.trim().toLowerCase() === cleanName.toLowerCase() &&
              ex.pin.trim() === cleanPin
          );
          if (!duplicate) {
            const ref = doc(collection(db, "users", uid, "cashiers"));
            batch.set(
              ref,
              sanitizeForFirestore({
                name: cleanName,
                pin: cleanPin,
                role: cleanRole,
                isActive: true,
                notes: "Dibuat dari Setup Awal Usaha",
                createdAt: now,
                updatedAt: now,
              })
            );
            result.syncedCashiersCount++;
          }
        }
      }

      if (result.syncedCashiersCount > 0) {
        await batch.commit();
      }
    }
  }

  // 2. Seed Kategori Produk Spesifik Industri
  const categoryNameToId = new Map<string, string>();
  const existingCategories = await getCategories(uid);
  existingCategories.forEach((c) => categoryNameToId.set(c.name.toLowerCase(), c.id));

  if (options.includeIndustryCategories) {
    const isOnlyGenericDefaults =
      existingCategories.length > 0 &&
      existingCategories.every((c) => c.id.startsWith("default_"));

    const batch = writeBatch(db);

    if (isOnlyGenericDefaults) {
      // Hapus kategori default generik yang belum dipakai produk agar kategori bersih sesuai industri
      const existingProducts = await getProducts(uid);
      if (existingProducts.length === 0) {
        for (const oldCat of existingCategories) {
          batch.delete(doc(db, "users", uid, "categories", oldCat.id));
        }
        categoryNameToId.clear();
      }
    }

    for (const cat of preset.categories) {
      if (!categoryNameToId.has(cat.name.toLowerCase())) {
        const ref = doc(db, "users", uid, "categories", cat.id);
        batch.set(
          ref,
          { name: cat.name, color: cat.color, createdAt: now },
          { merge: true }
        );
        categoryNameToId.set(cat.name.toLowerCase(), cat.id);
        result.seededCategoriesCount++;
      }
    }

    if (result.seededCategoriesCount > 0 || isOnlyGenericDefaults) {
      await batch.commit();
    }
  }

  // 3. Seed Contoh Produk Starter (Hanya jika toko masih belum memiliki produk)
  if (options.includeSampleProducts && preset.sampleProducts.length > 0) {
    const existingProducts = await getProducts(uid);
    if (existingProducts.length === 0) {
      const itemsToCreate = preset.sampleProducts.map((sp) => ({
        name: sp.name,
        sku: sp.sku,
        categoryId: categoryNameToId.get(sp.categoryName.toLowerCase()) || "",
        categoryName: sp.categoryName,
        costPrice: sp.costPrice,
        sellingPrice: sp.sellingPrice,
        stock: sp.stock,
        minStockAlert: sp.minStockAlert,
        unit: sp.unit,
        description: sp.description,
        isAvailable: true,
      }));
      result.seededProductsCount = await createProductsBatch(uid, itemsToCreate);
    }
  }

  // 4. Seed Meja Restoran / Coffee Shop (Hanya jika industri mendukung & belum ada meja)
  const desiredTables = Math.min(Math.max(Number(options.tableCount) || 0, 0), 50);
  if (preset.supportsTables && desiredTables > 0) {
    const tablesCol = collection(db, "users", uid, "fnb_tables");
    const existingTablesSnap = await getDocs(tablesCol);
    if (existingTablesSnap.empty) {
      const batch = writeBatch(db);
      for (let i = 1; i <= desiredTables; i++) {
        const numStr = String(i).padStart(2, "0");
        const ref = doc(tablesCol);
        batch.set(
          ref,
          sanitizeForFirestore({
            tableNumber: `Meja ${numStr}`,
            capacity: 4,
            status: "available",
            notes: "Dibuat otomatis saat onboarding",
            createdAt: now,
          })
        );
        result.seededTablesCount++;
      }
      await batch.commit();
    }
  }

  return result;
}

