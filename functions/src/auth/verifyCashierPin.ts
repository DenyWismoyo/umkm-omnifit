import { onCall, HttpsError } from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import crypto from "crypto";
import { db, admin } from "../admin";

interface VerifyPinRequest {
  storeCode: string;
  pin: string;
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000; // 15 menit

function verifyPinMatch(inputPin: string, storedPin: string): boolean {
  if (!storedPin) return false;
  // Dukungan hash scrypt (format: scrypt$<salt>$<hexHash>) sekaligus kompatibilitas PIN legacy plaintext
  if (storedPin.startsWith("scrypt$")) {
    const parts = storedPin.split("$");
    if (parts.length !== 3) return false;
    const [, salt, storedHex] = parts;
    try {
      const derived = crypto.scryptSync(inputPin, salt, 32);
      const expected = Buffer.from(storedHex, "hex");
      if (derived.length !== expected.length) return false;
      return crypto.timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }
  const a = Buffer.from(inputPin, "utf8");
  const b = Buffer.from(storedPin, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Cloud Function v2: Verifikasi PIN Kasir secara terenkripsi, dilindungi brute-force lockout,
 * dan menerbitkan Firebase Custom Token terikat ketat ke `tenantOwnerUid` (Anti Cross-Tenant Bypass).
 */
export const verifyCashierPin = onCall<VerifyPinRequest>(async (request) => {
  const { storeCode, pin } = request.data || {};

  if (!storeCode || !pin) {
    throw new HttpsError(
      "invalid-argument",
      "Kode Toko dan PIN Kasir wajib diisi."
    );
  }

  const cleanCode = String(storeCode).toUpperCase().trim();
  const cleanPin = String(pin).trim();

  if (cleanCode.length < 2 || cleanCode.length > 32 || cleanPin.length < 4 || cleanPin.length > 16) {
    throw new HttpsError(
      "invalid-argument",
      "Format Kode Toko atau PIN Kasir tidak valid."
    );
  }

  // Rate-limit / Brute-force lockout per storeCode
  const attemptDocId = cleanCode.replace(/[^A-Z0-9_-]/g, "_");
  const attemptRef = db.collection("cashier_pin_attempts").doc(attemptDocId);
  const nowMs = Date.now();

  try {
    const attemptSnap = await attemptRef.get();
    if (attemptSnap.exists) {
      const att = attemptSnap.data() || {};
      const lockedUntilMs = Number(att.lockedUntilMs || 0);
      if (lockedUntilMs > nowMs) {
        const waitMin = Math.max(1, Math.ceil((lockedUntilMs - nowMs) / 60000));
        throw new HttpsError(
          "resource-exhausted",
          `Terlalu banyak percobaan PIN gagal. Coba lagi dalam ${waitMin} menit.`
        );
      }
    }

    // 1. Cari pemilik toko berdasarkan Kode Toko (utamakan `store_codes`, fallback legacy `storeCodes`)
    let codeDoc = await db.collection("store_codes").doc(cleanCode).get();
    if (!codeDoc.exists) {
      codeDoc = await db.collection("storeCodes").doc(cleanCode).get();
    }
    if (!codeDoc.exists) {
      throw new HttpsError(
        "not-found",
        "Kode Toko tidak ditemukan. Pastikan kode toko sudah benar."
      );
    }

    const codeData = codeDoc.data();
    if (!codeData?.isActive) {
      throw new HttpsError(
        "permission-denied",
        "Akses toko sedang dinonaktifkan."
      );
    }

    const ownerUid = String(codeData.ownerUid || "");
    if (!ownerUid) {
      throw new HttpsError("internal", "Data pemilik toko tidak valid.");
    }

    // 2. Cari kasir aktif yang cocok PIN-nya (mendukung hash scrypt & plaintext legacy)
    const activeCashiersSnap = await db
      .collection("users")
      .doc(ownerUid)
      .collection("cashiers")
      .where("isActive", "==", true)
      .get();

    const matchedDoc = activeCashiersSnap.docs.find((docSnap) => {
      const data = docSnap.data();
      return verifyPinMatch(cleanPin, String(data.pin || ""));
    });

    if (!matchedDoc) {
      // Catat kegagalan untuk proteksi brute-force
      const prev = attemptSnap.exists ? attemptSnap.data() || {} : {};
      const windowStartMs = Number(prev.windowStartMs || 0);
      const isWithinWindow = nowMs - windowStartMs < LOCKOUT_WINDOW_MS;
      const nextCount = isWithinWindow ? Number(prev.count || 0) + 1 : 1;
      const lockedUntilMs =
        nextCount >= MAX_FAILED_ATTEMPTS ? nowMs + LOCKOUT_WINDOW_MS : 0;

      await attemptRef.set(
        {
          storeCode: cleanCode,
          count: nextCount,
          windowStartMs: isWithinWindow ? windowStartMs : nowMs,
          lockedUntilMs,
          updatedAt: new Date(nowMs).toISOString(),
        },
        { merge: true }
      );

      throw new HttpsError(
        "unauthenticated",
        "PIN Kasir salah atau akun kasir tidak aktif."
      );
    }

    // Reset counter percobaan gagal setelah berhasil login
    if (attemptSnap.exists) {
      await attemptRef.delete().catch(() => {});
    }

    const cashierData = matchedDoc.data();
    const effectiveRole =
      cashierData.role === "supervisor" ? "supervisor" : "cashier";
    const assignedOutletId = String(cashierData.outletId || "default");

    // Update last active
    await matchedDoc.ref.update({
      lastActiveAt: new Date(nowMs).toISOString(),
    });

    // 3. Terbitkan Firebase Custom Token yang terikat ketat ke tenantOwnerUid, cashierId & outletId
    const rawSessionUid = `cashier_${ownerUid.slice(0, 20)}_${matchedDoc.id}`;
    const cashierSessionUid = rawSessionUid.slice(0, 128);

    const customToken = await admin.auth().createCustomToken(cashierSessionUid, {
      isCashierSession: true,
      role: effectiveRole,
      tenantOwnerUid: ownerUid,
      cashierId: matchedDoc.id,
      outletId: assignedOutletId,
      storeCode: cleanCode,
    });

    return {
      success: true,
      customToken,
      ownerUid,
      shopName: codeData.shopName || "POS UMKM",
      cashier: {
        id: matchedDoc.id,
        name: cashierData.name,
        role: effectiveRole,
        outletId: assignedOutletId,
        isActive: cashierData.isActive,
      },
    };
  } catch (error: any) {
    if (error instanceof HttpsError) {
      throw error;
    }
    logger.error("Error verifying cashier PIN (v2):", error);
    throw new HttpsError(
      "internal",
      "Terjadi kesalahan saat memverifikasi PIN kasir."
    );
  }
});
