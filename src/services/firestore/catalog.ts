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
  limit,
  writeBatch,
  increment,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  Product,
  Category,
  HppRecipe,
  RawMaterial,
  RawMaterialCategory,
  RawMaterialDeduction,
  StockLog,
  StockLogType,
} from "@/types";
import { sanitizeForFirestore } from "./shared";
import { createExpense } from "./transactions";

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
