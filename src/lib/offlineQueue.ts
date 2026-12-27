import { Transaction } from "@/types";

const OFFLINE_QUEUE_KEY = "pos_offline_tx_queue_v1";
const QUEUE_EVENT_NAME = "pos:offline-queue-changed";

export interface OfflineQueuedTransaction {
  id: string;
  uid: string;
  trx: Omit<Transaction, "id">;
  queuedAt: string;
  attempts: number;
  lastError?: string;
}

/**
 * Menghasilkan ID dokumen deterministik berbasis `invoiceNumber` agar proses retry/sync
 * pasca-offline bersifat 100% idempoten (tidak menduplikasi transaksi atau memotong stok 2x).
 */
export function buildIdempotentTransactionId(invoiceNumber: string): string {
  const cleaned = String(invoiceNumber || "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 96);
  if (!cleaned) {
    return `trx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }
  return `tx_${cleaned}`;
}

function readRawQueue(): OfflineQueuedTransaction[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeRawQueue(items: OfflineQueuedTransaction[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent(QUEUE_EVENT_NAME, { detail: { count: items.length } }));
  } catch {
    // Abaikan quota error localStorage agar tidak mengganggu kasir
  }
}

export function getPendingOfflineTransactions(uid?: string): OfflineQueuedTransaction[] {
  const all = readRawQueue();
  if (!uid) return all;
  return all.filter((item) => item.uid === uid);
}

export function enqueueOfflineTransaction(
  uid: string,
  trx: Omit<Transaction, "id">
): OfflineQueuedTransaction {
  const id = buildIdempotentTransactionId(trx.invoiceNumber);
  const current = readRawQueue();
  const existing = current.find((q) => q.id === id && q.uid === uid);
  if (existing) return existing;

  const entry: OfflineQueuedTransaction = {
    id,
    uid,
    trx,
    queuedAt: new Date().toISOString(),
    attempts: 0,
  };
  writeRawQueue([...current, entry]);
  return entry;
}

export function subscribeOfflineQueue(onChange: (count: number) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => onChange(readRawQueue().length);
  window.addEventListener(QUEUE_EVENT_NAME, handler);
  window.addEventListener("storage", handler);
  onChange(readRawQueue().length);
  return () => {
    window.removeEventListener(QUEUE_EVENT_NAME, handler);
    window.removeEventListener("storage", handler);
  };
}

let flushInFlight: Promise<{ synced: number; failed: number }> | null = null;

/**
 * Mengirim ulang seluruh transaksi offline milik `uid` secara berurutan (idempoten).
 */
export async function flushOfflineTransactionQueue(
  uid: string,
  syncFn: (ownerUid: string, trx: Omit<Transaction, "id">, fixedId: string) => Promise<Transaction>
): Promise<{ synced: number; failed: number }> {
  if (!uid) return { synced: 0, failed: 0 };
  if (flushInFlight) return flushInFlight;

  flushInFlight = (async () => {
    const all = readRawQueue();
    const remaining: OfflineQueuedTransaction[] = [];
    let synced = 0;
    let failed = 0;

    for (const entry of all) {
      if (entry.uid !== uid) {
        remaining.push(entry);
        continue;
      }
      try {
        await syncFn(entry.uid, entry.trx, entry.id);
        synced++;
      } catch (err: any) {
        failed++;
        remaining.push({
          ...entry,
          attempts: entry.attempts + 1,
          lastError: err?.message || "Sync gagal",
        });
      }
    }

    writeRawQueue(remaining);
    return { synced, failed };
  })().finally(() => {
    flushInFlight = null;
  });

  return flushInFlight;
}
