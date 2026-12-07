import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { verifySuperAdmin } from "@/lib/superAdmin";
import { isValidCustomDomain, normalizeHostname } from "@/lib/whitelabelConfig";
import { invalidateDomainCache } from "@/lib/tenantDomainServer";
import { CustomDomainMapping } from "@/types";

export async function POST(request: NextRequest) {
  try {
    const admin = await verifySuperAdmin(request);
    if (!admin) {
      return NextResponse.json(
        { error: "Akses ditolak. Pengaturan Custom Domain hanya dapat diakses oleh Super Admin." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const targetOwnerUid = String(body?.targetOwnerUid || admin.uid).trim();
    const rawDomain = String(body?.customDomain || "");
    const landingMode: "login" | "menu" =
      body?.landingMode === "menu" ? "menu" : "login";
    const hostname = normalizeHostname(rawDomain);

    if (!targetOwnerUid) {
      return NextResponse.json(
        { error: "Target toko (targetOwnerUid) tidak valid." },
        { status: 400 }
      );
    }

    if (!isValidCustomDomain(hostname)) {
      return NextResponse.json(
        {
          error:
            "Format domain tidak valid atau merupakan domain reserved. Contoh yang benar: pos.namausaha.com atau kasir.tokoanda.id",
        },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const userRef = db.collection("users").doc(targetOwnerUid);
    const userSnap = await userRef.get();
    if (!userSnap.exists) {
      return NextResponse.json(
        { error: "Profil toko target tidak ditemukan di database." },
        { status: 404 }
      );
    }

    const userData = (userSnap.data() || {}) as Record<string, any>;
    const oldDomain = normalizeHostname(userData.customDomain || "");
    const domainRef = db.collection("custom_domains").doc(hostname);
    const domainSnap = await domainRef.get();

    // Cegah bentrok domain yang sudah terpasang pada tenant lain
    if (domainSnap.exists) {
      const existing = domainSnap.data() as CustomDomainMapping;
      if (existing.ownerUid && existing.ownerUid !== targetOwnerUid) {
        return NextResponse.json(
          { error: `Domain "${hostname}" sudah terdaftar oleh usaha lain (${existing.shopName || existing.ownerUid}).` },
          { status: 409 }
        );
      }
    }

    const now = new Date().toISOString();
    const isSameDomain = oldDomain === hostname;
    const preserveVerified =
      isSameDomain && Boolean(domainSnap.exists && domainSnap.data()?.verified);

    const mapping: CustomDomainMapping = {
      hostname,
      ownerUid: targetOwnerUid,
      storeCode: String(userData.storeCode || "").toUpperCase(),
      shopName: String(body?.shopName || userData.shopName || "Toko UMKM").trim(),
      ...(body?.tagline || userData.tagline
        ? { tagline: String(body?.tagline || userData.tagline).trim() }
        : {}),
      ...(body?.logoUrl || userData.logoUrl
        ? { logoUrl: String(body?.logoUrl || userData.logoUrl).trim() }
        : {}),
      ...(body?.bannerUrl || userData.bannerUrl
        ? { bannerUrl: String(body?.bannerUrl || userData.bannerUrl).trim() }
        : {}),
      brandColorPrimary: String(
        body?.brandColorPrimary || userData.brandColorPrimary || "#059669"
      ),
      brandColorSecondary: String(
        body?.brandColorSecondary || userData.brandColorSecondary || "#10b981"
      ),
      landingMode,
      hideWatermark:
        typeof body?.hideWatermark === "boolean"
          ? body.hideWatermark
          : Boolean(userData.hideWatermark ?? true),
      verified: preserveVerified,
      ...(preserveVerified && domainSnap.data()?.verifiedAt
        ? { verifiedAt: domainSnap.data()?.verifiedAt }
        : {}),
      isActive: true,
      createdAt: domainSnap.exists ? domainSnap.data()?.createdAt || now : now,
      updatedAt: now,
    };

    const batch = db.batch();

    // Hapus mapping lama jika super_admin mengganti domain milik tenant target
    if (oldDomain && oldDomain !== hostname) {
      const oldRef = db.collection("custom_domains").doc(oldDomain);
      const oldSnap = await oldRef.get();
      if (oldSnap.exists && oldSnap.data()?.ownerUid === targetOwnerUid) {
        batch.delete(oldRef);
        invalidateDomainCache(oldDomain);
      }
    }

    batch.set(domainRef, mapping, { merge: true });
    batch.set(
      userRef,
      {
        customDomain: hostname,
        customDomainLandingMode: landingMode,
        customDomainVerified: preserveVerified,
        whiteLabelMode: true,
        updatedAt: now,
      },
      { merge: true }
    );

    await batch.commit();
    invalidateDomainCache(hostname);

    return NextResponse.json({
      success: true,
      mapping,
      managedBy: admin.email,
    });
  } catch (err: any) {
    console.error("[api/domains/manage POST] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Gagal menyimpan konfigurasi Custom Domain." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const admin = await verifySuperAdmin(request);
    if (!admin) {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya Super Admin yang dapat melepas Custom Domain." },
        { status: 403 }
      );
    }

    const targetOwnerUid = (
      request.nextUrl.searchParams.get("targetOwnerUid") || admin.uid
    ).trim();

    const db = getAdminDb();
    const userRef = db.collection("users").doc(targetOwnerUid);
    const userSnap = await userRef.get();
    const oldDomain = normalizeHostname(userSnap.data()?.customDomain || "");

    const batch = db.batch();
    if (oldDomain) {
      const domRef = db.collection("custom_domains").doc(oldDomain);
      const domSnap = await domRef.get();
      if (domSnap.exists && domSnap.data()?.ownerUid === targetOwnerUid) {
        batch.delete(domRef);
      }
      invalidateDomainCache(oldDomain);
    }

    batch.set(
      userRef,
      {
        customDomain: "",
        customDomainVerified: false,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    await batch.commit();

    return NextResponse.json({ success: true, targetOwnerUid });
  } catch (err: any) {
    console.error("[api/domains/manage DELETE] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Gagal melepas Custom Domain." },
      { status: 500 }
    );
  }
}
