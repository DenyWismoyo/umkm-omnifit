import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { verifySuperAdmin } from "@/lib/superAdmin";

export interface SuperAdminTenantItem {
  uid: string;
  shopName: string;
  ownerName: string;
  email: string;
  storeCode: string;
  industry: string;
  customDomain: string;
  customDomainLandingMode: "login" | "menu";
  customDomainVerified: boolean;
  whiteLabelMode: boolean;
  logoUrl: string;
  tagline: string;
  brandColorPrimary: string;
  brandColorSecondary: string;
  hideWatermark: boolean;
}

/**
 * Mengembalikan daftar seluruh tenant (toko) beserta status Custom Domain-nya.
 * Akses ketat HANYA untuk Super Admin.
 */
export async function GET(request: NextRequest) {
  try {
    const admin = await verifySuperAdmin(request);
    if (!admin) {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya Super Admin yang dapat melihat daftar tenant." },
        { status: 403 }
      );
    }

    const db = getAdminDb();
    const snap = await db.collection("users").limit(200).get();

    const tenants: SuperAdminTenantItem[] = snap.docs
      .map((doc) => {
        const d = doc.data() || {};
        return {
          uid: doc.id,
          shopName: String(d.shopName || "Tanpa Nama Toko"),
          ownerName: String(d.ownerName || ""),
          email: String(d.email || ""),
          storeCode: String(d.storeCode || ""),
          industry: String(d.industry || "universal"),
          customDomain: String(d.customDomain || ""),
          customDomainLandingMode:
            d.customDomainLandingMode === "menu" ? ("menu" as const) : ("login" as const),
          customDomainVerified: Boolean(d.customDomainVerified),
          whiteLabelMode: Boolean(d.whiteLabelMode),
          logoUrl: String(d.logoUrl || ""),
          tagline: String(d.tagline || ""),
          brandColorPrimary: String(d.brandColorPrimary || "#059669"),
          brandColorSecondary: String(d.brandColorSecondary || "#10b981"),
          hideWatermark: Boolean(d.hideWatermark),
        };
      })
      .sort((a, b) => {
        // Prioritaskan toko yang sudah punya custom domain di atas, lalu urutan abjad
        if (Boolean(a.customDomain) !== Boolean(b.customDomain)) {
          return a.customDomain ? -1 : 1;
        }
        return a.shopName.localeCompare(b.shopName);
      });

    return NextResponse.json({
      tenants,
      total: tenants.length,
      activeDomains: tenants.filter((t) => Boolean(t.customDomain)).length,
    });
  } catch (err: any) {
    console.error("[api/domains/tenants GET] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Gagal memuat daftar toko tenant." },
      { status: 500 }
    );
  }
}
