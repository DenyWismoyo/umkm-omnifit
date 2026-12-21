import { NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";
import { signPlanCookie, SignedPlanPayload } from "@/lib/planCookie";

export const runtime = "nodejs";

const SESSION_EXPIRES_IN_MS = 14 * 24 * 60 * 60 * 1000; // 14 hari (maksimum Firebase Session Cookie)
const SESSION_MAX_AGE_SEC = 14 * 24 * 60 * 60;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawIdToken = typeof body?.idToken === "string" ? body.idToken.trim() : "";
    const requestedRole = typeof body?.role === "string" ? body.role : undefined;

    if (!rawIdToken || rawIdToken === "active-session" || rawIdToken.length < 30) {
      return NextResponse.json(
        { error: "Firebase ID Token wajib disertakan dan valid." },
        { status: 401 }
      );
    }

    const adminAuth = getAdminAuth();
    let decoded;
    try {
      decoded = await adminAuth.verifyIdToken(rawIdToken);
    } catch {
      return NextResponse.json(
        { error: "Token autentikasi tidak valid atau sudah kedaluwarsa." },
        { status: 401 }
      );
    }

    // Tolak akun anonim lama (kasir wajib menggunakan Custom Token terikat tenantOwnerUid)
    if (decoded.firebase?.sign_in_provider === "anonymous") {
      return NextResponse.json(
        { error: "Sesi anonim tidak diizinkan. Silakan login kasir menggunakan Kode Toko & PIN." },
        { status: 403 }
      );
    }

    const isCashierToken = decoded.isCashierSession === true;
    const claimOwnerUid =
      typeof decoded.tenantOwnerUid === "string" ? decoded.tenantOwnerUid : "";

    if (isCashierToken && !claimOwnerUid) {
      return NextResponse.json(
        { error: "Claim tenantOwnerUid pada sesi kasir tidak ditemukan." },
        { status: 403 }
      );
    }

    const authoritativeOwnerUid = isCashierToken ? claimOwnerUid : decoded.uid;

    // Tentukan role secara otoritatif: kasir TIDAK PERNAH bisa naik menjadi owner;
    // owner boleh berpindah ke mode kasir pada perangkat bersama.
    let authoritativeRole: "owner" | "supervisor" | "cashier";
    if (isCashierToken) {
      authoritativeRole = decoded.role === "supervisor" ? "supervisor" : "cashier";
    } else if (requestedRole === "cashier") {
      authoritativeRole = "cashier";
    } else if (requestedRole === "supervisor") {
      authoritativeRole = "supervisor";
    } else {
      authoritativeRole = "owner";
    }

    // Baca profil toko & status langganan langsung dari Firestore via Admin SDK (anti manipulasi client)
    const db = getAdminDb();
    const [profileSnap, subSnap] = await Promise.all([
      db.collection("users").doc(authoritativeOwnerUid).get(),
      db
        .collection("users")
        .doc(authoritativeOwnerUid)
        .collection("subscription")
        .doc("current")
        .get(),
    ]);

    const profileData = (profileSnap.exists ? profileSnap.data() : {}) || {};
    const subData = (subSnap.exists ? subSnap.data() : {}) || {};

    const nowMs = Date.now();
    const trialEndsAtMs = subData.trialEndsAt
      ? new Date(subData.trialEndsAt).getTime() || 0
      : 0;
    const isTrial =
      subData.status === "trial" && (trialEndsAtMs === 0 || trialEndsAtMs > nowMs);

    const validEndMs = subData.validUntil
      ? new Date(subData.validUntil).getTime() || 0
      : subData.currentPeriodEnd
      ? new Date(subData.currentPeriodEnd).getTime() || 0
      : 0;
    const isPaidActive =
      subData.status === "active" &&
      (Boolean(subData.isLifetime) || validEndMs === 0 || validEndMs > nowMs);

    const isActive = isPaidActive || isTrial;
    const rawTier = String(subData.tier || "basic");
    const resolvedTier: "basic" | "pro" | "enterprise" = isTrial
      ? "pro"
      : isPaidActive
      ? rawTier === "enterprise"
        ? "enterprise"
        : rawTier === "pro"
        ? "pro"
        : "basic"
      : "basic";

    const planPayload: SignedPlanPayload = {
      userId: authoritativeOwnerUid,
      role: authoritativeRole,
      tier: resolvedTier,
      industry: String(subData.industry || profileData.industry || ""),
      isTrial,
      isActive,
      trialEndsAt: trialEndsAtMs,
      storeCode: String(profileData.storeCode || ""),
      updatedAt: nowMs,
    };

    // Buat Firebase Session Cookie jangka panjang (14 hari); fallback ke idToken jika izin IAM lokal terbatas
    let sessionCookieValue = rawIdToken;
    try {
      sessionCookieValue = await adminAuth.createSessionCookie(rawIdToken, {
        expiresIn: SESSION_EXPIRES_IN_MS,
      });
    } catch (cookieErr) {
      console.warn(
        "[api/auth/session] createSessionCookie fallback to verified ID token:",
        cookieErr
      );
    }

    const signedPlan = await signPlanCookie(planPayload);
    const response = NextResponse.json({ success: true, plan: planPayload });

    const isProd = process.env.NODE_ENV === "production";

    response.cookies.set("__session", sessionCookieValue, {
      httpOnly: true,
      secure: isProd,
      sameSite: "lax",
      maxAge: SESSION_MAX_AGE_SEC,
      path: "/",
    });

    // __plan kini HttpOnly & ditandatangani HMAC-SHA256 agar tidak bisa dimodifikasi dari browser DevTools
    response.cookies.set("__plan", signedPlan, {
      httpOnly: true,
      secure: isProd,
      sameSite: "lax",
      maxAge: SESSION_MAX_AGE_SEC,
      path: "/",
    });

    return response;
  } catch (error: any) {
    console.error("Error setting session cookies:", error);
    return NextResponse.json(
      { error: error.message || "Failed to set session cookies" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ success: true, message: "Logged out" });

  response.cookies.set("__session", "", {
    httpOnly: true,
    maxAge: 0,
    path: "/",
  });

  response.cookies.set("__plan", "", {
    httpOnly: true,
    maxAge: 0,
    path: "/",
  });

  return response;
}
