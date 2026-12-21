import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";

/**
 * Mengambil data publik non-PII storefront untuk `/menu/[storeCode]` dan `/display/[storeCode]`.
 * Menggunakan Firebase Admin SDK agar tidak membuka dokumen sensitif `users/{uid}` (ownerPin, rekening, PII) ke publik.
 * Sekaligus melakukan backfill otomatis ke koleksi `public_storefronts/{storeCode}` untuk toko eksisting.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ storeCode: string }> }
) {
  try {
    const { storeCode: rawCode } = await context.params;
    const storeCode = decodeURIComponent(rawCode || "").toUpperCase().trim();

    if (!storeCode || storeCode.length < 2 || storeCode.length > 32) {
      return NextResponse.json({ error: "Kode toko tidak valid." }, { status: 400 });
    }

    const db = getAdminDb();

    // 1. Cek koleksi publik non-PII `public_storefronts/{storeCode}` terlebih dahulu
    const publicRef = db.collection("public_storefronts").doc(storeCode);
    const publicSnap = await publicRef.get();
    if (publicSnap.exists) {
      const data = publicSnap.data();
      if (data?.isActive === false) {
        return NextResponse.json({ error: "Toko tidak aktif." }, { status: 404 });
      }
      return NextResponse.json(
        { storefront: data },
        {
          headers: {
            "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
          },
        }
      );
    }

    // 2. Fallback & backfill aman untuk toko lama dari `store_codes` -> `users/{ownerUid}`
    let codeSnap = await db.collection("store_codes").doc(storeCode).get();
    if (!codeSnap.exists) {
      codeSnap = await db.collection("storeCodes").doc(storeCode).get();
    }
    if (!codeSnap.exists) {
      return NextResponse.json({ error: "Toko tidak ditemukan." }, { status: 404 });
    }

    const codeData = codeSnap.data() || {};
    if (codeData.isActive === false || !codeData.ownerUid) {
      return NextResponse.json({ error: "Toko tidak aktif." }, { status: 404 });
    }

    const ownerUid = String(codeData.ownerUid);
    const userSnap = await db.collection("users").doc(ownerUid).get();
    const u = (userSnap.exists ? userSnap.data() : {}) || {};
    const now = new Date().toISOString();

    // Whitelist KETAT field publik non-PII (TIDAK PERNAH menyertakan ownerPin, email, phoneNumber, bankAccount, wifiPassword)
    const safeStorefront: Record<string, unknown> = {
      storeCode,
      ownerUid,
      shopName: String(u.shopName || codeData.shopName || "Toko UMKM"),
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };

    const optionalFields = [
      "tagline",
      "address",
      "operatingHours",
      "instagram",
      "tiktok",
      "logoUrl",
      "bannerUrl",
      "brandThemePreset",
      "brandColorPrimary",
      "brandColorSecondary",
      "hideWatermark",
      "qrisImageUrl",
      "qrisNmid",
      "qrisMerchantName",
      "industry",
      "tableCount",
    ] as const;

    for (const key of optionalFields) {
      if (u[key] !== undefined && u[key] !== null) {
        safeStorefront[key] = u[key];
      }
    }

    // Backfill non-blocking agar request berikutnya bisa langsung dibaca dari `public_storefronts`
    publicRef.set(safeStorefront, { merge: true }).catch((err) => {
      console.warn("[api/storefront] Backfill warning:", err);
    });

    return NextResponse.json(
      { storefront: safeStorefront },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (err) {
    console.error("[api/storefront] Error:", err);
    return NextResponse.json(
      { error: "Gagal memuat profil toko publik." },
      { status: 500 }
    );
  }
}
