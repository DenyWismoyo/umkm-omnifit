import { NextRequest, NextResponse } from "next/server";
import dns from "node:dns/promises";
import { getAdminDb, verifyRequestAuth } from "@/lib/firebaseAdmin";
import {
  CNAME_TARGET_HOST,
  isValidCustomDomain,
  normalizeHostname,
} from "@/lib/whitelabelConfig";
import { invalidateDomainCache } from "@/lib/tenantDomainServer";

export async function POST(request: NextRequest) {
  try {
    const decoded = await verifyRequestAuth(request);
    if (!decoded || decoded.firebase?.sign_in_provider === "anonymous") {
      return NextResponse.json({ error: "Tidak diizinkan." }, { status: 401 });
    }

    const db = getAdminDb();
    const uid = decoded.uid;
    const userRef = db.collection("users").doc(uid);
    const userSnap = await userRef.get();
    const hostname = normalizeHostname(userSnap.data()?.customDomain || "");

    if (!hostname || !isValidCustomDomain(hostname)) {
      return NextResponse.json(
        { error: "Simpan nama Custom Domain Anda terlebih dahulu sebelum verifikasi DNS." },
        { status: 400 }
      );
    }

    const expectedTarget = normalizeHostname(CNAME_TARGET_HOST);
    let cnames: string[] = [];
    let aRecords: string[] = [];
    let targetIps: string[] = [];

    try {
      cnames = (await dns.resolveCname(hostname)).map((c) => normalizeHostname(c));
    } catch {
      // Domain mungkin menggunakan CNAME flattening (Cloudflare) atau A record langsung
    }

    try {
      aRecords = await dns.resolve4(hostname);
    } catch {
      // Belum ada A record
    }

    try {
      targetIps = await dns.resolve4(expectedTarget);
    } catch {
      // ignore target IP lookup error
    }

    const cnameMatch = cnames.some(
      (c) => c === expectedTarget || c.endsWith(`.${expectedTarget}`) || c.includes("hosted.app")
    );
    const ipMatch =
      aRecords.length > 0 &&
      targetIps.length > 0 &&
      aRecords.some((ip) => targetIps.includes(ip));

    const verified = cnameMatch || ipMatch;
    const now = new Date().toISOString();

    const batch = db.batch();
    batch.set(
      db.collection("custom_domains").doc(hostname),
      {
        verified,
        ...(verified ? { verifiedAt: now } : {}),
        updatedAt: now,
      },
      { merge: true }
    );
    batch.set(
      userRef,
      {
        customDomainVerified: verified,
        ...(verified ? { customDomainVerifiedAt: now } : {}),
        updatedAt: now,
      },
      { merge: true }
    );
    await batch.commit();
    invalidateDomainCache(hostname);

    return NextResponse.json({
      verified,
      hostname,
      expectedTarget,
      detectedCnames: cnames,
      detectedIps: aRecords,
      message: verified
        ? `DNS untuk ${hostname} terverifikasi mengarah ke server! Custom Domain siap digunakan.`
        : `DNS untuk ${hostname} belum mengarah ke ${expectedTarget}. Pastikan record CNAME sudah dipasang & tunggu propagasi 5–30 menit.`,
    });
  } catch (err: any) {
    console.error("[api/domains/verify POST] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Gagal memeriksa DNS domain." },
      { status: 500 }
    );
  }
}
