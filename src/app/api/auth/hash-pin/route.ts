import { NextRequest, NextResponse } from "next/server";
import { verifyRequestAuth } from "@/lib/firebaseAdmin";
import { hashPinScrypt } from "@/lib/pinCrypto";

export const runtime = "nodejs";

/**
 * Meng-hash PIN 4-6 digit (Kasir atau Owner) di server menggunakan scrypt sebelum disimpan ke Firestore.
 */
export async function POST(request: NextRequest) {
  try {
    const authUser = await verifyRequestAuth(request);
    if (
      !authUser ||
      authUser.firebase?.sign_in_provider === "anonymous" ||
      authUser.isCashierSession === true
    ) {
      return NextResponse.json(
        { error: "Hanya pemilik toko terautentikasi yang dapat mengelola PIN." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const rawPin = String(body?.pin || "").trim();

    if (!/^\d{4,6}$/.test(rawPin)) {
      return NextResponse.json(
        { error: "PIN wajib berupa 4 hingga 6 digit angka." },
        { status: 400 }
      );
    }

    const hashedPin = hashPinScrypt(rawPin);
    return NextResponse.json({ success: true, hashedPin });
  } catch (err: any) {
    console.error("[api/auth/hash-pin] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Gagal memproses enkripsi PIN." },
      { status: 500 }
    );
  }
}
