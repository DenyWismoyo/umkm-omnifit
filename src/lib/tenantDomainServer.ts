import { CustomDomainMapping, ResolvedBrandConfig } from "@/types";
import { getAdminDb } from "@/lib/firebaseAdmin";
import {
  getEnvWhiteLabelBrand,
  isPlatformDefaultHost,
  normalizeHostname,
} from "@/lib/whitelabelConfig";

interface CachedResolution {
  value: ResolvedBrandConfig;
  expiresAt: number;
}

const DOMAIN_CACHE_TTL_MS = 60_000;
const domainCache = new Map<string, CachedResolution>();

export function invalidateDomainCache(hostname: string): void {
  const clean = normalizeHostname(hostname);
  if (clean) {
    domainCache.delete(clean);
  }
}

/**
 * Resolves branding & tenant identity from an incoming HTTP Host header.
 * Priority:
 * 1. Model A — Custom Domain in Firestore (`custom_domains/{hostname}`)
 * 2. Model B — Dedicated Env White-Label (`NEXT_PUBLIC_WL_MODE=dedicated`)
 * 3. Default Platform SaaS (`POS UMKM Pro`)
 */
export async function resolveTenantByHost(
  rawHost?: string | null
): Promise<ResolvedBrandConfig> {
  const envBrand = getEnvWhiteLabelBrand();
  const hostname = normalizeHostname(rawHost);

  if (!hostname || isPlatformDefaultHost(hostname)) {
    return envBrand;
  }

  const cached = domainCache.get(hostname);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  try {
    const db = getAdminDb();
    let snap = await db.collection("custom_domains").doc(hostname).get();

    // Support otomatis versi tanpa www. jika user membuka www.pos.toko.id
    if (!snap.exists && hostname.startsWith("www.")) {
      snap = await db.collection("custom_domains").doc(hostname.slice(4)).get();
    }

    if (snap.exists) {
      const data = snap.data() as CustomDomainMapping;
      if (data && data.isActive !== false && data.ownerUid) {
        // Ambil aset branding terbaru dari profil toko owner agar perubahan logo/warna langsung tercermin
        let ownerBrand: Record<string, any> = {};
        try {
          const ownerSnap = await db.collection("users").doc(data.ownerUid).get();
          if (ownerSnap.exists) {
            ownerBrand = ownerSnap.data() || {};
          }
        } catch {
          // fallback ke snapshot custom_domains
        }

        const shopName =
          String(ownerBrand.shopName || data.shopName || envBrand.appName).trim() ||
          envBrand.appName;
        const logoUrl = String(ownerBrand.logoUrl || data.logoUrl || "").trim() || undefined;
        const bannerUrl = String(ownerBrand.bannerUrl || data.bannerUrl || "").trim() || undefined;

        const resolved: ResolvedBrandConfig = {
          mode: "custom_domain",
          isWhiteLabel: true,
          hidePlatformBranding:
            typeof ownerBrand.hideWatermark === "boolean"
              ? ownerBrand.hideWatermark
              : data.hideWatermark !== false,
          hostname: data.hostname || hostname,
          ownerUid: data.ownerUid,
          storeCode: String(ownerBrand.storeCode || data.storeCode || "")
            .trim()
            .toUpperCase() || undefined,
          appName: shopName,
          shortName: shopName.slice(0, 14),
          companyName: shopName,
          tagline:
            String(ownerBrand.tagline || data.tagline || "").trim() ||
            "Sistem Kasir & Layanan Digital Resmi",
          appUrl: `https://${hostname}`,
          primaryColor: ownerBrand.brandColorPrimary || data.brandColorPrimary || "#059669",
          secondaryColor: ownerBrand.brandColorSecondary || data.brandColorSecondary || "#10b981",
          logoUrl,
          bannerUrl,
          faviconUrl: logoUrl,
          landingMode: data.landingMode === "menu" ? "menu" : "login",
          domainVerified: Boolean(data.verified),
        };

        domainCache.set(hostname, {
          value: resolved,
          expiresAt: Date.now() + DOMAIN_CACHE_TTL_MS,
        });
        return resolved;
      }
    }
  } catch (err) {
    console.warn("[tenantDomainServer] Failed resolving custom domain:", hostname, err);
  }

  // Fallback aman ke env brand (cached singkat 15 detik agar tidak membebani Firestore saat domain asing)
  domainCache.set(hostname, {
    value: envBrand,
    expiresAt: Date.now() + 15_000,
  });
  return envBrand;
}
