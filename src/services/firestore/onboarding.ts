import {
  collection,
  doc,
  getDocs,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { IndustryPack, OnboardingSetupOptions } from "@/types";
import { INDUSTRY_ONBOARDING_PRESETS } from "@/data/onboardingPresets";
import { sanitizeForFirestore } from "./shared";
import { getCashiers } from "./shopAndStaff";
import { getCategories, getProducts, createProductsBatch } from "./catalog";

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


