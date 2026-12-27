import {
  collection,
  doc,
  getDocs,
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
import { Outlet, StockTransfer } from "@/types";
import { sanitizeForFirestore } from "./shared";

/* -------------------------------------------------------------
 * MULTI-OUTLET (CABANG) & TRANSFER STOK ANTAR CABANG
 * ------------------------------------------------------------- */
export async function getOutlets(uid: string): Promise<Outlet[]> {
  if (!uid) return [];
  const colRef = collection(db, "users", uid, "outlets");
  const q = query(colRef, orderBy("name", "asc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Outlet));
}

export async function createOutlet(
  uid: string,
  data: Omit<Outlet, "id" | "createdAt" | "updatedAt">
): Promise<Outlet> {
  const now = new Date().toISOString();
  const payload = sanitizeForFirestore({
    ...data,
    code: data.code.toUpperCase().trim(),
    isActive: data.isActive ?? true,
    createdAt: now,
    updatedAt: now,
  });
  const res = await addDoc(collection(db, "users", uid, "outlets"), payload);
  return { id: res.id, ...payload } as Outlet;
}

export async function updateOutlet(
  uid: string,
  outletId: string,
  patch: Partial<Outlet>
): Promise<void> {
  const payload = sanitizeForFirestore({
    ...patch,
    ...(patch.code ? { code: patch.code.toUpperCase().trim() } : {}),
    updatedAt: new Date().toISOString(),
  });
  await updateDoc(doc(db, "users", uid, "outlets", outletId), payload);
}

export async function deleteOutlet(uid: string, outletId: string): Promise<void> {
  await deleteDoc(doc(db, "users", uid, "outlets", outletId));
}

export async function getStockTransfers(
  uid: string,
  limitCount = 50
): Promise<StockTransfer[]> {
  if (!uid) return [];
  const q = query(
    collection(db, "users", uid, "stock_transfers"),
    orderBy("createdAt", "desc"),
    limit(limitCount)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as StockTransfer));
}

/**
 * Transfer stok atomik antar cabang: memperbarui peta `outletStocks` pada setiap produk
 * sekaligus mencatat dokumen audit permanen di `stock_transfers` & `stock_logs`.
 */
export async function createStockTransfer(
  uid: string,
  transfer: Omit<StockTransfer, "id" | "status" | "createdAt">
): Promise<StockTransfer> {
  if (!uid) throw new Error("UID pemilik tidak valid.");
  if (transfer.fromOutletId === transfer.toOutletId) {
    throw new Error("Cabang asal dan cabang tujuan tidak boleh sama.");
  }
  if (!transfer.items.length) {
    throw new Error("Pilih minimal 1 produk untuk ditransfer.");
  }

  const now = new Date().toISOString();
  const batch = writeBatch(db);
  const transferRef = doc(collection(db, "users", uid, "stock_transfers"));

  const fullTransfer: StockTransfer = {
    ...transfer,
    id: transferRef.id,
    status: "completed",
    createdAt: now,
  };

  batch.set(transferRef, sanitizeForFirestore(fullTransfer));

  for (const item of transfer.items) {
    const qty = Math.max(1, Number(item.qty) || 0);
    const prodRef = doc(db, "users", uid, "products", item.productId);
    batch.update(prodRef, {
      [`outletStocks.${transfer.fromOutletId}`]: increment(-qty),
      [`outletStocks.${transfer.toOutletId}`]: increment(qty),
      updatedAt: now,
    });

    const logRef = doc(collection(db, "users", uid, "stock_logs"));
    batch.set(
      logRef,
      sanitizeForFirestore({
        productId: item.productId,
        productName: item.productName,
        type: "adjustment",
        qtyBefore: 0,
        qtyChange: 0,
        qtyAfter: 0,
        reason: `Transfer ${qty} unit: ${transfer.fromOutletName} -> ${transfer.toOutletName}`,
        referenceId: transferRef.id,
        createdAt: now,
      })
    );
  }

  await batch.commit();
  return fullTransfer;
}
