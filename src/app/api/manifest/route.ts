import { NextRequest, NextResponse } from "next/server";
import { resolveTenantByHost } from "@/lib/tenantDomainServer";

/**
 * Dynamic PWA Web App Manifest per Hostname (Model A Custom Domain & Model B Dedicated).
 * Saat klien menginstall aplikasi ke layar utama HP/Tablet dari domain mereka sendiri,
 * nama aplikasi, warna status bar, dan ikon otomatis menggunakan brand klien.
 */
export async function GET(request: NextRequest) {
  const host =
    request.headers.get("x-forwarded-host") || request.headers.get("host");
  const brand = await resolveTenantByHost(host);

  const icons = brand.logoUrl
    ? [
        {
          src: brand.logoUrl,
          sizes: "192x192",
          type: "image/png",
          purpose: "any",
        },
        {
          src: brand.logoUrl,
          sizes: "512x512",
          type: "image/png",
          purpose: "any",
        },
      ]
    : [
        {
          src: "/icons/icon-192x192.svg",
          sizes: "192x192",
          type: "image/svg+xml",
          purpose: "any",
        },
        {
          src: "/icons/icon-512x512.svg",
          sizes: "512x512",
          type: "image/svg+xml",
          purpose: "maskable",
        },
      ];

  const manifest = {
    name: brand.isWhiteLabel
      ? brand.appName
      : `${brand.appName} - Aplikasi Kasir Multi-Industri`,
    short_name: brand.shortName,
    description: brand.tagline,
    start_url: brand.landingMode === "menu" && brand.storeCode ? `/menu/${brand.storeCode}` : "/",
    display: "standalone",
    background_color: "#0f172a",
    theme_color: brand.primaryColor || "#059669",
    orientation: "portrait",
    categories: ["business", "finance", "productivity"],
    icons,
  };

  return NextResponse.json(manifest, {
    headers: {
      "Content-Type": "application/manifest+json; charset=utf-8",
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
