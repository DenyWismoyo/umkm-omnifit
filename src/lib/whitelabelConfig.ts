import { ResolvedBrandConfig, ShopProfile } from "@/types";

/**
 * Konfigurasi White-Label Terpadu (Model A: Multi-Tenant Custom Domain + Model B: Dedicated Env Instance)
 *
 * Untuk Model B (Deploy Terpisah / Dedicated):
 * Cukup set environment variable NEXT_PUBLIC_WL_* di Firebase App Hosting / .env.local,
 * tanpa mengubah satu baris kode pun!
 */

const PLATFORM_DEFAULT_URL =
  process.env.NEXT_PUBLIC_WL_APP_URL || "https://umkm.omnifit.cloud";

export const CNAME_TARGET_HOST =
  process.env.NEXT_PUBLIC_WL_CNAME_TARGET || "umkm.omnifit.cloud";

export const RESERVED_PLATFORM_HOSTS = new Set<string>([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "umkm.omnifit.cloud",
  "www.umkm.omnifit.cloud",
  "posumkm.id",
  "www.posumkm.id",
  ...(process.env.NEXT_PUBLIC_WL_RESERVED_HOSTS || "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean),
]);

export function normalizeHostname(rawHost?: string | null): string {
  if (!rawHost) return "";
  return rawHost
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "")
    .replace(/\.$/, "");
}

export function isValidCustomDomain(hostname: string): boolean {
  const clean = normalizeHostname(hostname);
  if (!clean || clean.length < 4 || clean.length > 253) return false;
  if (RESERVED_PLATFORM_HOSTS.has(clean)) return false;
  if (
    clean.endsWith(".localhost") ||
    clean.endsWith(".web.app") ||
    clean.endsWith(".firebaseapp.com") ||
    clean.endsWith(".hosted.app") ||
    clean.endsWith(".run.app")
  ) {
    return false;
  }
  // Standard domain label regex (harus punya minimal 1 titik, misal pos.toko.id atau toko.com)
  return /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/.test(clean);
}

export function isPlatformDefaultHost(rawHost?: string | null): boolean {
  const clean = normalizeHostname(rawHost);
  if (!clean) return true;
  if (RESERVED_PLATFORM_HOSTS.has(clean)) return true;
  if (
    clean.endsWith(".localhost") ||
    clean.endsWith(".web.app") ||
    clean.endsWith(".firebaseapp.com") ||
    clean.endsWith(".hosted.app") ||
    clean.endsWith(".run.app")
  ) {
    return true;
  }
  return false;
}

/**
 * Mengembalikan konfigurasi brand default berdasarkan Model B (ENV) atau default platform SaaS.
 */
export function getEnvWhiteLabelBrand(): ResolvedBrandConfig {
  const isDedicated = process.env.NEXT_PUBLIC_WL_MODE === "dedicated";
  const hidePlatformBranding =
    isDedicated || process.env.NEXT_PUBLIC_WL_HIDE_PLATFORM_BRANDING === "true";

  const appName =
    process.env.NEXT_PUBLIC_WL_APP_NAME?.trim() || "POS UMKM Pro";
  const shortName =
    process.env.NEXT_PUBLIC_WL_SHORT_NAME?.trim() ||
    (isDedicated ? appName.slice(0, 14) : "POS UMKM");
  const companyName =
    process.env.NEXT_PUBLIC_WL_COMPANY_NAME?.trim() ||
    (isDedicated ? appName : "Omnifit Cloud");
  const tagline =
    process.env.NEXT_PUBLIC_WL_TAGLINE?.trim() ||
    (isDedicated
      ? "Sistem Kasir & Manajemen Usaha Terintegrasi"
      : "Aplikasi Kasir Online & Manajemen Usaha Multi-Industri");

  const landingEnv = process.env.NEXT_PUBLIC_WL_LANDING_MODE;
  const landingMode: ResolvedBrandConfig["landingMode"] = isDedicated
    ? landingEnv === "menu"
      ? "menu"
      : "login"
    : "saas_home";

  return {
    mode: isDedicated ? "dedicated" : "saas",
    isWhiteLabel: isDedicated || hidePlatformBranding,
    hidePlatformBranding,
    storeCode: process.env.NEXT_PUBLIC_WL_DEFAULT_STORE_CODE?.trim().toUpperCase() || undefined,
    appName,
    shortName,
    companyName,
    tagline,
    appUrl: PLATFORM_DEFAULT_URL,
    primaryColor: process.env.NEXT_PUBLIC_WL_PRIMARY_COLOR?.trim() || "#059669",
    secondaryColor: process.env.NEXT_PUBLIC_WL_SECONDARY_COLOR?.trim() || "#10b981",
    logoUrl: process.env.NEXT_PUBLIC_WL_LOGO_URL?.trim() || undefined,
    bannerUrl: process.env.NEXT_PUBLIC_WL_BANNER_URL?.trim() || undefined,
    faviconUrl: process.env.NEXT_PUBLIC_WL_FAVICON_URL?.trim() || undefined,
    landingMode,
  };
}

/**
 * Menghasilkan URL publik terbaik untuk toko (memprioritaskan custom domain terverifikasi).
 */
export function getStorePublicOrigin(shopProfile?: ShopProfile | null): string {
  if (
    shopProfile?.customDomain &&
    shopProfile?.customDomainVerified &&
    isValidCustomDomain(shopProfile.customDomain)
  ) {
    return `https://${normalizeHostname(shopProfile.customDomain)}`;
  }
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return PLATFORM_DEFAULT_URL;
}
