import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";
import { verifySuperAdmin } from "@/lib/superAdmin";
import { isValidIdPhone, phoneToSyntheticEmail } from "@/lib/phoneAuthHelper";

export const runtime = "nodejs";

/**
 * Opsi B — Reset Kata Sandi oleh Super Admin (Fallback saat pemilik akun No. HP / Email terkunci):
 * Hanya dapat diakses oleh Super Admin terverifikasi (`verifySuperAdmin`).
 * Mendukung pencarian target melalui Nomor HP (otomatis ke `@phone.posumkm.id`), Email, atau UID.
 */
export async function POST(request: NextRequest) {
  try {
    const admin = await verifySuperAdmin(request);
    if (!admin) {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya Super Admin yang dapat melakukan reset kata sandi pengguna." },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const identifier = String(body?.identifier || "").trim();
    const newPassword = String(body?.newPassword || "");

    if (!identifier) {
      return NextResponse.json(
        { error: "Masukkan Nomor HP, Email, atau UID pengguna target." },
        { status: 400 }
      );
    }

    if (newPassword.length < 8 || newPassword.length > 128) {
      return NextResponse.json(
        { error: "Kata sandi sementara minimal 8 karakter." },
        { status: 400 }
      );
    }

    const adminAuth = getAdminAuth();
    let targetUser = null;

    // 1. Jika format email -> cari berdasarkan email langsung
    if (identifier.includes("@")) {
      try {
        targetUser = await adminAuth.getUserByEmail(identifier.toLowerCase());
      } catch {
        // lanjut cek recoveryEmail di Firestore
      }
      if (!targetUser) {
        const db = getAdminDb();
        const recSnap = await db
          .collection("users")
          .where("recoveryEmail", "==", identifier.toLowerCase())
          .limit(1)
          .get();
        if (!recSnap.empty) {
          targetUser = await adminAuth.getUser(recSnap.docs[0].id).catch(() => null);
        }
      }
    } else if (isValidIdPhone(identifier)) {
      // 2. Jika nomor HP Indonesia -> cek akun sintetis `@phone.posumkm.id`
      const syntheticEmail = phoneToSyntheticEmail(identifier);
      targetUser = await adminAuth.getUserByEmail(syntheticEmail).catch(() => null);
    }

    // 3. Fallback: coba anggap sebagai UID langsung
    if (!targetUser) {
      targetUser = await adminAuth.getUser(identifier).catch(() => null);
    }

    if (!targetUser) {
      return NextResponse.json(
        { error: `Pengguna dengan identitas "${identifier}" tidak ditemukan.` },
        { status: 404 }
      );
    }

    await adminAuth.updateUser(targetUser.uid, { password: newPassword });
    await adminAuth.revokeRefreshTokens(targetUser.uid);

    return NextResponse.json({
      success: true,
      uid: targetUser.uid,
      email: targetUser.email || "",
      displayName: targetUser.displayName || "",
      resetBy: admin.email,
      message: `Kata sandi untuk ${targetUser.displayName || targetUser.email || targetUser.uid} berhasil direset dan sesi lama telah dicabut.`,
    });
  } catch (err: any) {
    console.error("[api/auth/admin-reset-password] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Gagal mereset kata sandi pengguna." },
      { status: 500 }
    );
  }
}
