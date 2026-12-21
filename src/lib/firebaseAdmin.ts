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
 * atau verifikasi Firebase Session Cookie / ID Token dari cookie `__session`.
 */
export async function verifyRequestAuth(request: Request): Promise<DecodedIdToken | null> {
  const adminAuth = getAdminAuth();
  const authHeader = request.headers.get("authorization") || "";

  if (authHeader.toLowerCase().startsWith("bearer ")) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken && bearerToken !== "active-session" && bearerToken.length >= 30) {
      try {
        return await adminAuth.verifyIdToken(bearerToken);
      } catch (err) {
        console.warn("[firebaseAdmin] Bearer ID token verification failed:", err);
      }
    }
  }

  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader.match(/(?:^|;\s*)__session=([^;]+)/);
  if (!match?.[1]) {
    return null;
  }

  let cookieToken = "";
  try {
    cookieToken = decodeURIComponent(match[1]).trim();
  } catch {
    return null;
  }

  if (!cookieToken || cookieToken === "active-session" || cookieToken.length < 30) {
    return null;
  }

  // Prioritas 1: Firebase Session Cookie (dibuat via createSessionCookie di /api/auth/session)
  try {
    return await adminAuth.verifySessionCookie(cookieToken, true);
  } catch {
    // Fallback: Firebase ID Token jangka pendek (misal di dev/emulator tanpa permission session cookie)
    try {
      return await adminAuth.verifyIdToken(cookieToken);
    } catch (err) {
      console.warn("[firebaseAdmin] Session/ID token verification failed:", err);
      return null;
    }
  }
}
