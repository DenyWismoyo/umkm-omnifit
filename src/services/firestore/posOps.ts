import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  increment,
  onSnapshot,
  Unsubscribe,
  arrayUnion,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  IncomingOrder,
  OrderStatus,
  IncomingOrderItem,
  CashierShift,
  ShiftCashMovement,
  OpenBill,
  PromoRule,
} from "@/types";
import { sanitizeForFirestore } from "./shared";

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
