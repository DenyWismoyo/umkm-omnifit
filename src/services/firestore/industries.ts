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
  onSnapshot,
  Unsubscribe,
  arrayUnion,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  PurchaseOrder,
  SalonService,
  Stylist,
  LaundryOrder,
  LaundryStatus,
  StylistCommission,
  PublicLaundryTracking,
} from "@/types";
import { sanitizeForFirestore } from "./shared";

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

