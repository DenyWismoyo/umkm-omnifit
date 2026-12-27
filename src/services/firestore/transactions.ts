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
  writeBatch,
  increment,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  Transaction,
  Expense,
  Customer,
  DebtPayment,
  DashboardSummary,
} from "@/types";
import { sanitizeForFirestore } from "./shared";
import { getProducts } from "./catalog";
import {
  buildIdempotentTransactionId,
  enqueueOfflineTransaction,
} from "@/lib/offlineQueue";

/* -------------------------------------------------------------
 * TRANSACTIONS & POS CHECKOUT (IDEMPOTENT + OFFLINE RESILIENT)
 * ------------------------------------------------------------- */
export async function commitTransactionToFirestore(
  uid: string,
  trx: Omit<Transaction, "id">,
  fixedDocId?: string
): Promise<Transaction> {
  const docId = fixedDocId || buildIdempotentTransactionId(trx.invoiceNumber);
  const trxRef = doc(db, "users", uid, "transactions", docId);

  // Cek idempotensi: jika transaksi dengan invoice ini sudah tersimpan saat retry sebelumnya, kembalikan langsung tanpa potong stok 2x
  const existingSnap = await getDoc(trxRef).catch(() => null);
  if (existingSnap?.exists()) {
    return { id: existingSnap.id, ...existingSnap.data() } as Transaction;
  }

  const batch = writeBatch(db);
  const now = new Date().toISOString();
  const fullTrx: Transaction = {
    ...trx,
    id: docId,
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

export async function createTransaction(
  uid: string,
  trx: Omit<Transaction, "id">
): Promise<Transaction> {
  const now = new Date().toISOString();
  const docId = buildIdempotentTransactionId(trx.invoiceNumber);

  // Mode Offline-First: jika internet putus, antrekan ke localStorage idempoten agar kasir tetap bisa cetak struk tanpa macet
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    enqueueOfflineTransaction(uid, { ...trx, date: trx.date || now });
    return {
      ...trx,
      id: docId,
      date: trx.date || now,
      stockDeductedByClient: true,
      createdAt: now,
    };
  }

  try {
    return await commitTransactionToFirestore(uid, trx, docId);
  } catch (err: any) {
    const code = String(err?.code || "");
    const isNetworkError =
      code === "unavailable" ||
      code === "failed-precondition" ||
      String(err?.message || "").toLowerCase().includes("offline");

    if (isNetworkError && typeof window !== "undefined") {
      enqueueOfflineTransaction(uid, { ...trx, date: trx.date || now });
      return {
        ...trx,
        id: docId,
        date: trx.date || now,
        stockDeductedByClient: true,
        createdAt: now,
      };
    }
    throw err;
  }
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
