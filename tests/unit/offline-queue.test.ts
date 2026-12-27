import { describe, it, expect, beforeEach } from "vitest";
import {
  buildIdempotentTransactionId,
  enqueueOfflineTransaction,
  flushOfflineTransactionQueue,
  getPendingOfflineTransactions,
} from "@/lib/offlineQueue";
import type { Transaction } from "@/types";

// Mock minimal window + localStorage untuk lingkungan Node Vitest
const storageMap = new Map<string, string>();
const listeners = new Map<string, Set<() => void>>();

function setupMockBrowser() {
  storageMap.clear();
  listeners.clear();
  (globalThis as any).window = {
    localStorage: {
      getItem: (k: string) => (storageMap.has(k) ? storageMap.get(k)! : null),
      setItem: (k: string, v: string) => storageMap.set(k, v),
      removeItem: (k: string) => storageMap.delete(k),
    },
    addEventListener: (ev: string, fn: () => void) => {
      if (!listeners.has(ev)) listeners.set(ev, new Set());
      listeners.get(ev)!.add(fn);
    },
    removeEventListener: (ev: string, fn: () => void) => {
      listeners.get(ev)?.delete(fn);
    },
    dispatchEvent: (ev: { type: string }) => {
      listeners.get(ev.type)?.forEach((fn) => fn());
    },
  };
  (globalThis as any).CustomEvent = class {
    type: string;
    detail: unknown;
    constructor(type: string, opts?: { detail?: unknown }) {
      this.type = type;
      this.detail = opts?.detail;
    }
  };
}

const baseTrx: Omit<Transaction, "id"> = {
  invoiceNumber: "INV-20261227-001",
  date: "2026-12-27T07:00:00.000Z",
  items: [
    {
      productId: "prod-1",
      productName: "Es Kopi",
      quantity: 2,
      sellingPrice: 18000,
      costPrice: 7000,
      subtotal: 36000,
    },
  ],
  itemCount: 2,
  subtotal: 36000,
  discount: 0,
  taxRate: 0,
  taxAmount: 0,
  totalAmount: 36000,
  totalCost: 14000,
  grossProfit: 22000,
  paymentMethod: "cash",
  amountPaid: 50000,
  changeAmount: 14000,
  status: "completed",
  createdAt: "2026-12-27T07:00:00.000Z",
};

describe("Offline POS Transaction Queue (Idempotency & Sync)", () => {
  beforeEach(() => {
    setupMockBrowser();
  });

  it("generates deterministic idempotent document IDs from invoiceNumber", () => {
    expect(buildIdempotentTransactionId("INV-2026/001")).toBe("tx_INV-2026_001");
    expect(buildIdempotentTransactionId("INV-2026/001")).toBe(
      buildIdempotentTransactionId("INV-2026/001")
    );
  });

  it("deduplicates repeated enqueues for the same invoiceNumber", () => {
    enqueueOfflineTransaction("owner-1", baseTrx);
    enqueueOfflineTransaction("owner-1", baseTrx);
    expect(getPendingOfflineTransactions("owner-1")).toHaveLength(1);
  });

  it("flushes succeeded transactions and preserves failed ones with incremented attempts", async () => {
    enqueueOfflineTransaction("owner-1", baseTrx);
    enqueueOfflineTransaction("owner-1", {
      ...baseTrx,
      invoiceNumber: "INV-20261227-002",
    });

    const result = await flushOfflineTransactionQueue("owner-1", async (_uid, trx, fixedId) => {
      if (trx.invoiceNumber === "INV-20261227-002") {
        throw new Error("Simulated timeout");
      }
      return { ...trx, id: fixedId };
    });

    expect(result).toEqual({ synced: 1, failed: 1 });
    const remaining = getPendingOfflineTransactions("owner-1");
    expect(remaining).toHaveLength(1);
    expect(remaining[0].trx.invoiceNumber).toBe("INV-20261227-002");
    expect(remaining[0].attempts).toBe(1);
  });
});
