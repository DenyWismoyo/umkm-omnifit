import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth } from "@/lib/firebaseAdmin";
import { phoneToSyntheticEmail } from "@/lib/phoneAuthHelper";

export const runtime = "nodejs";

/**
 * Opsi A — Reset Kata Sandi Akun No. HP via SMS OTP Firebase:
 * 1. Client memverifikasi SMS OTP Firebase untuk nomor HP miliknya.
 * 2. Client mengirim Firebase ID Token dari sesi OTP tersebut (Bearer) + `newPassword`.
 * 3. Server memverifikasi bahwa token benar-benar dari provider `phone`, mengekstrak `phone_number`,
 *    mencari akun sintetis `628xxx@phone.posumkm.id`, lalu memperbarui kata sandinya via Admin SDK.
 */
export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization") || "";
    const token = authHeader.toLowerCase().startsWith("bearer ")
      ? authHeader.slice(7).trim()
      : "";

    if (!token || token.length < 30) {
      return NextResponse.json(
        { error: "Token verifikasi SMS OTP tidak ditemukan." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const newPassword = String(body?.newPassword || "");

    if (newPassword.length < 8 || newPassword.length > 128) {
      return NextResponse.json(
        { error: "Kata sandi baru minimal 8 karakter dan maksimal 128 karakter." },
        { status: 400 }
      );
    }

    const adminAuth = getAdminAuth();
    let decoded;
    try {
      decoded = await adminAuth.verifyIdToken(token);
    } catch {
      return NextResponse.json(
        { error: "Sesi verifikasi SMS OTP tidak valid atau kedaluwarsa. Ulangi kirim OTP." },
        { status: 401 }
      );
    }

    const provider = decoded.firebase?.sign_in_provider;
    const verifiedPhone = String(decoded.phone_number || "").trim();

    if (provider !== "phone" || !verifiedPhone) {
      return NextResponse.json(
        { error: "Reset sandi No. HP wajib melalui verifikasi SMS OTP terlebih dahulu." },
        { status: 403 }
      );
    }

    const syntheticEmail = phoneToSyntheticEmail(verifiedPhone);

    let targetUser;
    try {
      targetUser = await adminAuth.getUserByEmail(syntheticEmail);
    } catch {
      return NextResponse.json(
        {
          error:
            "Akun dengan Nomor HP + Kata Sandi tersebut tidak ditemukan. Silakan masuk langsung menggunakan SMS OTP atau daftar baru.",
        },
        { status: 404 }
      );
    }

    await adminAuth.updateUser(targetUser.uid, {
      password: newPassword,
    });
    // Cabut refresh token lama demi keamanan pasca-reset (OWASP ASVS)
    await adminAuth.revokeRefreshTokens(targetUser.uid);

    return NextResponse.json({
      success: true,
      message: "Kata sandi akun Nomor HP Anda berhasil diperbarui. Silakan masuk dengan sandi baru.",
    });
  } catch (err: any) {
    console.error("[api/auth/reset-phone-password] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Gagal memperbarui kata sandi." },
      { status: 500 }
    );
  }
}
