/**
 * Skrip migrasi idempoten: menyalin dokumen legacy `storeCodes/*` ke koleksi kanonik `store_codes/*`.
 * Jalankan secara manual saat ingin membersihkan koleksi legacy:
 *   GOOGLE_APPLICATION_CREDENTIALS=... node scripts/migrate-legacy-storecodes.mjs --dry-run
 *   GOOGLE_APPLICATION_CREDENTIALS=... node scripts/migrate-legacy-storecodes.mjs --apply
 */
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const isApply = process.argv.includes("--apply");
const projectId = process.env.FIREBASE_PROJECT_ID || "omnifit-system";

initializeApp({ credential: applicationDefault(), projectId });
const db = getFirestore();

async function run() {
  const legacySnap = await db.collection("storeCodes").get();
  console.log(`Found ${legacySnap.size} documents in legacy collection 'storeCodes'.`);

  let migrated = 0;
  let skipped = 0;

  for (const docSnap of legacySnap.docs) {
    const code = docSnap.id.toUpperCase().trim();
    const targetRef = db.collection("store_codes").doc(code);
    const targetSnap = await targetRef.get();

    if (targetSnap.exists) {
      skipped++;
      continue;
    }

    const data = docSnap.data();
    const payload = {
      code,
      ownerUid: data.ownerUid,
      shopName: data.shopName || "Toko UMKM",
      ownerName: data.ownerName || "Pemilik Toko",
      isActive: data.isActive ?? true,
      createdAt: data.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (isApply) {
      await targetRef.set(payload, { merge: true });
    }
    migrated++;
    console.log(`${isApply ? "[MIGRATED]" : "[DRY-RUN]"} ${code} -> store_codes/${code}`);
  }

  console.log(`Done. Migrated: ${migrated}, Already existed: ${skipped}. Mode: ${isApply ? "APPLY" : "DRY-RUN"}`);
}

run().catch((err) => {
  console.error("Migration error:", err);
  process.exit(1);
});
