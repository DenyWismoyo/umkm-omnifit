import { getAdminDb } from "@/lib/firebaseAdmin";

export interface RateLimitOptions {
  bucket: string;
  identifier: string;
  cooldownMs: number;
  windowMs: number;
  maxPerWindow: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSec?: number;
  message?: string;
}

/**
 * Distributed Rate Limiter berbasis Firestore Transaction (`ai_rate_limits/{docId}`).
 * Konsisten lintas seluruh instance serverless App Hosting / Cloud Run tanpa bergantung RAM in-memory.
 */
export async function checkDistributedRateLimit(
  options: RateLimitOptions
): Promise<RateLimitResult> {
  const { bucket, identifier, cooldownMs, windowMs, maxPerWindow } = options;
  const safeId = `${bucket}_${identifier}`.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
  const now = Date.now();

  try {
    const db = getAdminDb();
    const ref = db.collection("ai_rate_limits").doc(safeId);

    return await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) {
        tx.set(ref, {
          bucket,
          lastRequestAt: now,
          windowStart: now,
          count: 1,
          updatedAt: new Date(now).toISOString(),
        });
        return { allowed: true };
      }

      const data = snap.data() || {};
      const lastRequestAt = Number(data.lastRequestAt || 0);
      const windowStart = Number(data.windowStart || 0);
      const count = Number(data.count || 0);

      if (cooldownMs > 0 && now - lastRequestAt < cooldownMs) {
        const waitSec = Math.max(1, Math.ceil((cooldownMs - (now - lastRequestAt)) / 1000));
        return {
          allowed: false,
          retryAfterSec: waitSec,
          message: `Tunggu ${waitSec} detik sebelum mencoba kembali.`,
        };
      }

      if (now - windowStart > windowMs) {
        tx.set(ref, {
          bucket,
          lastRequestAt: now,
          windowStart: now,
          count: 1,
          updatedAt: new Date(now).toISOString(),
        });
        return { allowed: true };
      }

      if (count >= maxPerWindow) {
        const waitMin = Math.max(1, Math.ceil((windowMs - (now - windowStart)) / 60000));
        return {
          allowed: false,
          retryAfterSec: waitMin * 60,
          message: `Batas penggunaan sementara tercapai (${maxPerWindow}x/jam). Coba lagi dalam ${waitMin} menit.`,
        };
      }

      tx.update(ref, {
        lastRequestAt: now,
        count: count + 1,
        updatedAt: new Date(now).toISOString(),
      });
      return { allowed: true };
    });
  } catch (err) {
    // Fail-open terbatas hanya jika Firestore sementara tidak terjangkau agar fitur utama tidak mati total
    console.warn("[distributedRateLimit] Firestore unavailable, allowing request:", err);
    return { allowed: true };
  }
}
