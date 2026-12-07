import { getApps, initializeApp, App } from "firebase-admin/app";
import { getFirestore, Firestore } from "firebase-admin/firestore";
import { getAuth, Auth, DecodedIdToken } from "firebase-admin/auth";

let adminApp: App | null = null;

function ensureAdminApp(): App {
  if (adminApp) return adminApp;
  const existing = getApps();
  if (existing.length > 0) {
    adminApp = existing[0];
    return adminApp;
  }
  const projectId =
    process.env.FIREBASE_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    "omnifit-system";

  adminApp = initializeApp({ projectId });
  return adminApp;
}

export function getAdminDb(): Firestore {
  return getFirestore(ensureAdminApp());
}

export function getAdminAuth(): Auth {
  return getAuth(ensureAdminApp());
}

/**
 * Verifikasi Firebase ID Token dari Authorization Bearer header (prioritas utama)
 * atau fallback cookie `__session`.
 */
export async function verifyRequestAuth(request: Request): Promise<DecodedIdToken | null> {
  const authHeader = request.headers.get("authorization") || "";
  let token = "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    token = authHeader.slice(7).trim();
  }

  if (!token) {
    const cookieHeader = request.headers.get("cookie") || "";
    const match = cookieHeader.match(/(?:^|;\s*)__session=([^;]+)/);
    if (match?.[1]) {
      token = decodeURIComponent(match[1]);
    }
  }

  if (!token || token === "active-session" || token.length < 30) {
    return null;
  }

  try {
    return await getAdminAuth().verifyIdToken(token);
  } catch (err) {
    console.warn("[firebaseAdmin] ID token verification failed:", err);
    return null;
  }
}
