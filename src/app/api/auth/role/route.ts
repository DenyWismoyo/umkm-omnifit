import { NextRequest, NextResponse } from "next/server";
import { verifyRequestAuth } from "@/lib/firebaseAdmin";
import { verifySuperAdmin } from "@/lib/superAdmin";

/**
 * Mengembalikan status otorisasi sistem (`super_admin` vs `owner`) untuk pengguna yang sedang login.
 * Sekaligus memicu promosi otomatis Firebase Custom Claims + Firestore `systemRole`
 * untuk email super_admin yang terdaftar (e.g. deny.wismoyo@gmail.com).
 */
export async function GET(request: NextRequest) {
  const decoded = await verifyRequestAuth(request);
  if (!decoded) {
    return NextResponse.json(
      { authenticated: false, isSuperAdmin: false, systemRole: "owner" },
      { status: 401 }
    );
  }

  if (decoded.firebase?.sign_in_provider === "anonymous") {
    return NextResponse.json({
      authenticated: true,
      isSuperAdmin: false,
      systemRole: "owner",
    });
  }

  const admin = await verifySuperAdmin(request);
  const isSuperAdmin = Boolean(admin);

  return NextResponse.json({
    authenticated: true,
    uid: decoded.uid,
    email: decoded.email || "",
    isSuperAdmin,
    systemRole: isSuperAdmin ? "super_admin" : "owner",
  });
}
