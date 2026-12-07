import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, verifyRequestAuth } from "@/lib/firebaseAdmin";
import { isValidCustomDomain, normalizeHostname } from "@/lib/whitelabelConfig";
import { invalidateDomainCache } from "@/lib/tenantDomainServer";
import { CustomDomainMapping } from "@/types";

export async function POST(request: NextRequest) {
  try {
    const decoded = await verifyRequestAuth(request);
    if (!decoded || decoded.firebase?.sign_in_provider === "anonymous") {
      return NextResponse.json(
        { error: "Hanya pemilik toko (owner) yang dapat mengatur Custom Domain." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const rawDomain = String(body?.customDomain || "");
    const landingMode: "login" | "menu" =
      body?.landingMode === "menu" ? "menu" : "login";
    const hostname = normalizeHostname(rawDomain);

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
    const uid = decoded.uid;
    const userRef = db.collection("users").doc(uid);
    const userSnap = await userRef.get();
    const userData = (userSnap.data() || {}) as Record<string, any>;

    const oldDomain = normalizeHostname(userData.customDomain || "");
    const domainRef = db.collection("custom_domains").doc(hostname);
    const domainSnap = await domainRef.get();

    // Cegah pembajakan domain milik tenant lain
    if (domainSnap.exists) {
      const existing = domainSnap.data() as CustomDomainMapping;
      if (existing.ownerUid && existing.ownerUid !== uid) {
        return NextResponse.json(
          { error: `Domain "${hostname}" sudah terdaftar oleh usaha lain.` },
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
      ownerUid: uid,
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

    // Hapus mapping lama jika owner mengganti domain ke domain baru
    if (oldDomain && oldDomain !== hostname) {
      const oldRef = db.collection("custom_domains").doc(oldDomain);
      const oldSnap = await oldRef.get();
      if (oldSnap.exists && oldSnap.data()?.ownerUid === uid) {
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
    const decoded = await verifyRequestAuth(request);
    if (!decoded || decoded.firebase?.sign_in_provider === "anonymous") {
      return NextResponse.json({ error: "Tidak diizinkan." }, { status: 401 });
    }

    const db = getAdminDb();
    const uid = decoded.uid;
    const userRef = db.collection("users").doc(uid);
    const userSnap = await userRef.get();
    const oldDomain = normalizeHostname(userSnap.data()?.customDomain || "");

    const batch = db.batch();
    if (oldDomain) {
      const domRef = db.collection("custom_domains").doc(oldDomain);
      const domSnap = await domRef.get();
      if (domSnap.exists && domSnap.data()?.ownerUid === uid) {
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

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[api/domains/manage DELETE] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Gagal melepas Custom Domain." },
      { status: 500 }
    );
  }
}
