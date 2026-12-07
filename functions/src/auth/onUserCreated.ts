import { onDocumentCreated } from "firebase-functions/v2/firestore";
import * as logger from "firebase-functions/logger";
import { db } from "../admin";

/**
 * Cloud Function v2: Otomatis mengunci dan menginisialisasi Trial 30 Hari & Store Code saat dokumen user dibuat di Firestore.
 */
export const onUserCreated = onDocumentCreated("users/{userId}", async (event) => {
  const snap = event.data;
  if (!snap) return;

  const userId = event.params.userId;
  const userData = snap.data();
  const now = new Date();

  try {
    const userRef = db.collection("users").doc(userId);

    // 1. Generate unique 6-digit Store Code if missing (konsisten menggunakan koleksi `store_codes`)
    let storeCode = userData.storeCode;
    if (!storeCode) {
      storeCode = `TK-${Math.floor(100000 + Math.random() * 900000)}`;
      let isCodeUnique = false;
      let attempts = 0;

      while (!isCodeUnique && attempts < 5) {
        const codeCheck = await db.collection("store_codes").doc(storeCode).get();
        if (!codeCheck.exists) {
          isCodeUnique = true;
        } else {
          storeCode = `TK-${Math.floor(100000 + Math.random() * 900000)}`;
          attempts++;
        }
      }

      await userRef.update({
        storeCode: storeCode,
        updatedAt: now.toISOString(),
      });
    }

    // 2. Register Store Code Mapping for Cashier Login di `store_codes`
    await db.collection("store_codes").doc(storeCode).set({
      code: storeCode,
      ownerUid: userId,
      shopName: userData.shopName || "Toko Baru",
      ownerName: userData.ownerName || "Pemilik Toko",
      isActive: true,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    }, { merge: true });

    // 3. Catatan Anti-Trial-Abuse:
    // Aktivasi Trial 30 Hari kini dievaluasi & dikunci 100% oleh server `/api/trial/evaluate`
    // (cek Device Fingerprint, HttpOnly Cookie, Email Canonical, Nomor WA & IP rate-limit).
    // Jangan langsung memberikan status `trial` tanpa evaluasi anti-fraud di sini.
    logger.info(
      `User ${userId} v2 store code ${storeCode} provisioned (trial evaluation handled by /api/trial/evaluate)`
    );
  } catch (error) {
    logger.error(`Failed v2 provisioning for user ${userId}:`, error);
  }
});
