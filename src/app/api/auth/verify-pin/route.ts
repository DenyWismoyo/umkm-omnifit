import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, verifyRequestAuth } from "@/lib/firebaseAdmin";
import { verifyPinMatch } from "@/lib/pinCrypto";

export const runtime = "nodejs";

/**
 * Verifikasi PIN secara aman di server (mendukung format hash `scrypt$` maupun plaintext legacy):
 * - `mode: "owner"` -> memverifikasi `ownerPin` untuk kembali ke mode Owner / Void / Unlock layar.
 * - `mode: "cashier"` -> memverifikasi PIN kasir (ganti shift di perangkat bersama / unlock layar kasir).
 */
export async function POST(request: NextRequest) {
  try {
    const authUser = await verifyRequestAuth(request);
    if (!authUser || authUser.firebase?.sign_in_provider === "anonymous") {
      return NextResponse.json({ valid: false, error: "Sesi tidak valid." }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const mode = body?.mode === "owner" ? "owner" : "cashier";
    const pin = String(body?.pin || "").trim();
    const cashierId = typeof body?.cashierId === "string" ? body.cashierId.trim() : "";

    const isCashierSession = authUser.isCashierSession === true;
    const ownerUid =
      isCashierSession && typeof authUser.tenantOwnerUid === "string"
        ? authUser.tenantOwnerUid
        : authUser.uid;

    const db = getAdminDb();

    if (mode === "owner") {
      if (isCashierSession) {
        return NextResponse.json(
          { valid: false, error: "Sesi kasir terpisah tidak diizinkan mengakses mode Owner." },
          { status: 403 }
        );
      }

      const userSnap = await db.collection("users").doc(ownerUid).get();
      const storedOwnerPin = String(userSnap.data()?.ownerPin || "").trim();

      // Jika owner belum mengatur ownerPin, izinkan langsung
      if (!storedOwnerPin) {
        return NextResponse.json({ valid: true, pinRequired: false });
      }

      if (!pin) {
        return NextResponse.json(
          { valid: false, pinRequired: true, error: "PIN Pemilik wajib diisi." },
          { status: 400 }
        );
      }

      const matched = verifyPinMatch(pin, storedOwnerPin);
      if (!matched) {
        return NextResponse.json(
          { valid: false, pinRequired: true, error: "PIN Pemilik salah." },
          { status: 401 }
        );
      }
      return NextResponse.json({ valid: true, pinRequired: true });
    }

    // Mode: cashier (verifikasi PIN kasir aktif milik toko)
    if (!pin || pin.length < 4) {
      return NextResponse.json(
        { valid: false, error: "PIN minimal 4 digit." },
        { status: 400 }
      );
    }

    const cashiersCol = db.collection("users").doc(ownerUid).collection("cashiers");

    if (cashierId) {
      const cSnap = await cashiersCol.doc(cashierId).get();
      if (!cSnap.exists) {
        return NextResponse.json({ valid: false, error: "Akun kasir tidak ditemukan." }, { status: 404 });
      }
      const data = cSnap.data() || {};
      if (data.isActive === false) {
        return NextResponse.json({ valid: false, error: "Akun kasir tidak aktif." }, { status: 403 });
      }
      if (!verifyPinMatch(pin, String(data.pin || ""))) {
        return NextResponse.json({ valid: false, error: "PIN Kasir salah." }, { status: 401 });
      }
      return NextResponse.json({
        valid: true,
        cashier: {
          id: cSnap.id,
          name: data.name,
          role: data.role === "supervisor" ? "supervisor" : "cashier",
          isActive: true,
        },
      });
    }

    // Jika kasir sesi terpisah sedang unlock layar tanpa cashierId, batasi hanya ke cashierId miliknya
    if (isCashierSession && typeof authUser.cashierId === "string" && authUser.cashierId) {
      const ownSnap = await cashiersCol.doc(authUser.cashierId).get();
      const data = ownSnap.exists ? ownSnap.data() || {} : {};
      if (!ownSnap.exists || data.isActive === false || !verifyPinMatch(pin, String(data.pin || ""))) {
        return NextResponse.json({ valid: false, error: "PIN Kasir salah." }, { status: 401 });
      }
      return NextResponse.json({
        valid: true,
        cashier: {
          id: ownSnap.id,
          name: data.name,
          role: data.role === "supervisor" ? "supervisor" : "cashier",
          isActive: true,
        },
      });
    }

    const activeSnap = await cashiersCol.where("isActive", "==", true).get();
    const matchedDoc = activeSnap.docs.find((d) =>
      verifyPinMatch(pin, String(d.data()?.pin || ""))
    );

    if (!matchedDoc) {
      return NextResponse.json(
        { valid: false, error: "PIN Kasir salah atau akun tidak aktif." },
        { status: 401 }
      );
    }

    const mData = matchedDoc.data();
    return NextResponse.json({
      valid: true,
      cashier: {
        id: matchedDoc.id,
        name: mData.name,
        role: mData.role === "supervisor" ? "supervisor" : "cashier",
        isActive: true,
      },
    });
  } catch (err: any) {
    console.error("[api/auth/verify-pin] Error:", err);
    return NextResponse.json(
      { valid: false, error: err?.message || "Gagal memverifikasi PIN." },
      { status: 500 }
    );
  }
}
