import { DecodedIdToken } from "firebase-admin/auth";
import { getAdminAuth, getAdminDb, verifyRequestAuth } from "@/lib/firebaseAdmin";

/**
 * Daftar email Super Admin bawaan platform.
 * Dapat diperluas lewat environment variable SUPER_ADMIN_EMAILS (pisahkan dengan koma).
 */
const DEFAULT_SUPER_ADMIN_EMAILS = ["deny.wismoyo@gmail.com"];

function getConfiguredSuperAdminEmails(): Set<string> {
  const fromEnv = (process.env.SUPER_ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return new Set([...DEFAULT_SUPER_ADMIN_EMAILS, ...fromEnv]);
}

export interface SuperAdminAuthResult {
  uid: string;
  email: string;
  decoded: DecodedIdToken;
}

/**
 * Memeriksa apakah request berasal dari pengguna dengan hak akses `super_admin`.
 * Sumber otoritas:
 * 1. Firebase Auth Custom Claims (`role === "super_admin"` atau `superAdmin === true`)
 * 2. Dokumen Firestore `users/{uid}.systemRole === "super_admin"`
 * 3. Email terverifikasi dalam daftar SUPER_ADMIN_EMAILS (otomatis mempromosikan custom claims & Firestore!)
 */
export async function verifySuperAdmin(
  request: Request
): Promise<SuperAdminAuthResult | null> {
  const decoded = await verifyRequestAuth(request);
  if (!decoded || decoded.firebase?.sign_in_provider === "anonymous") {
    return null;
  }

  const uid = decoded.uid;
  const email = (decoded.email || "").trim().toLowerCase();
  const isEmailVerified = Boolean(decoded.email_verified);

  const hasClaim =
    decoded.role === "super_admin" || decoded.superAdmin === true;

  if (hasClaim) {
    return { uid, email, decoded };
  }

  const db = getAdminDb();
  const userRef = db.collection("users").doc(uid);

  // Cek Firestore systemRole
  let hasFirestoreRole = false;
  try {
    const snap = await userRef.get();
    hasFirestoreRole = snap.exists && snap.data()?.systemRole === "super_admin";
  } catch (err) {
    console.warn("[superAdmin] Failed reading user doc:", err);
  }

  const allowedEmails = getConfiguredSuperAdminEmails();
  const isBootstrapEmail = Boolean(email && isEmailVerified && allowedEmails.has(email));

  if (!hasFirestoreRole && !isBootstrapEmail) {
    return null;
  }

  // Otomatis promosikan Firebase Custom Claims + Firestore systemRole agar konsisten di semua lapisan
  try {
    await getAdminAuth().setCustomUserClaims(uid, {
      ...(decoded.role ? {} : {}),
      role: "super_admin",
      superAdmin: true,
    });
  } catch (err) {
    console.warn("[superAdmin] Failed syncing custom claims:", err);
  }

  if (!hasFirestoreRole) {
    try {
      await userRef.set(
        {
          systemRole: "super_admin",
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch (err) {
      console.warn("[superAdmin] Failed syncing Firestore systemRole:", err);
    }
  }

  return { uid, email, decoded };
}
