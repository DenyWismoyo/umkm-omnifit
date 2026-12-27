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
  orderBy,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "@/lib/firebase";
import {
  ShopProfile,
  Cashier,
  StoreCodeMapping,
  UserSubscription,
  PaymentTransaction,
} from "@/types";
import { sanitizeForFirestore } from "./shared";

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
async function syncPublicStorefront(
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

