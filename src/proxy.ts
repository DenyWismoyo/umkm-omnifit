import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { checkRouteAccess, isPublicPath } from "@/lib/routePermissions";

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, manifest.webmanifest, manifest.json, sitemap.xml, robots.txt, sw.js
     * - static asset extensions (.png, .jpg, .jpeg, .svg, .webp, .ico, .woff2, .woff, .ttf)
     */
    "/((?!_next/static|_next/image|favicon.ico|manifest\\.webmanifest|manifest\\.json|sitemap\\.xml|robots\\.txt|sw\\.js|workbox-.*\\.js|.*\\.(?:png|jpg|jpeg|svg|webp|ico|woff2|woff|ttf)$).*)",
  ],
};

function parsePlanCookie(rawCookie?: string): Record<string, any> | null {
  if (!rawCookie) return null;
  try {
    return JSON.parse(rawCookie);
  } catch {
    try {
      const decodedOnce = decodeURIComponent(rawCookie);
      try {
        return JSON.parse(decodedOnce);
      } catch {
        // Fallback transisi untuk cookie lama yang sempat ter-double-encode
        return JSON.parse(decodeURIComponent(decodedOnce));
      }
    } catch {
      return null;
    }
  }
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Lewati rute API & service worker
  if (pathname.startsWith("/api/") || pathname === "/sw.js") {
    return NextResponse.next();
  }

  // 0. Model B (Dedicated White-Label): root "/" langsung diarahkan ke Login / Menu tanpa landing SaaS
  const isDedicatedInstance = process.env.NEXT_PUBLIC_WL_MODE === "dedicated";
  const sessionCookie = request.cookies.get("__session")?.value;
  if (isDedicatedInstance && pathname === "/" && !sessionCookie) {
    const landingMode = process.env.NEXT_PUBLIC_WL_LANDING_MODE;
    const defaultStoreCode = process.env.NEXT_PUBLIC_WL_DEFAULT_STORE_CODE?.trim();
    if (landingMode === "menu" && defaultStoreCode) {
      return NextResponse.redirect(
        new URL(`/menu/${encodeURIComponent(defaultStoreCode)}`, request.url)
      );
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // 1. Baca cookie sesi Firebase & Plan langganan
  const planCookie = request.cookies.get("__plan")?.value;
  const parsedPlan = parsePlanCookie(planCookie);

  // 2. Jika user sudah login dan mengakses /login atau root /, langsung arahkan ke dashboard/pos/onboarding
  if (sessionCookie && (pathname === "/login" || pathname === "/")) {
    let targetPath = "/dashboard";
    if (parsedPlan) {
      if (parsedPlan.role === "cashier") {
        targetPath = "/pos";
      } else if (!parsedPlan.industry) {
        targetPath = "/onboarding";
      }
    }
    return NextResponse.redirect(new URL(targetPath, request.url));
  }

  // 3. Lewati rute publik murni lainnya (Menu pelanggan, Display, Checkout receipt, Pricing)
  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  // 4. Jika rute privat tapi tidak ada sesi, redirect ke halaman login
  if (!sessionCookie) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // 5. Parse data plan dari cookie (ringan & cepat di edge/server tanpa query DB)
  const planData: any = {
    role: "owner",
    tier: "basic",
    industry: "",
    isTrial: false,
    isActive: false,
    trialEndsAt: 0,
    ...(parsedPlan || {}),
  };

  // Evaluasi masa berlaku trial secara real-time di edge bila trialEndsAt tersedia
  if (planData.isTrial && planData.trialEndsAt && Date.now() > Number(planData.trialEndsAt)) {
    planData.isTrial = false;
    planData.isActive = false;
    planData.tier = "basic";
  }

  // Arahkan owner baru yang belum memilih industri ke /onboarding
  if (
    parsedPlan &&
    planData.role !== "cashier" &&
    !planData.industry &&
    pathname !== "/onboarding"
  ) {
    return NextResponse.redirect(new URL("/onboarding", request.url));
  }

  const effectiveIndustry = planData.industry || "universal";

  // 6. Evaluasi hak akses rute menggunakan matrix permission
  const accessResult = checkRouteAccess({
    pathname,
    role: planData.role,
    tier: planData.tier,
    industry: effectiveIndustry,
    isTrial: planData.isTrial,
    isActiveSubscription: planData.isActive,
  });

  // 7. Hanya lakukan hard redirect jika peran kasir tidak sah (role_unauthorized)
  if (!accessResult.allowed && accessResult.reason === "role_unauthorized" && accessResult.redirectUrl) {
    const targetUrl = new URL(accessResult.redirectUrl, request.url);
    return NextResponse.redirect(targetUrl);
  }

  // 8. Security Headers untuk response
  const response = NextResponse.next();
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");

  // Custom context headers untuk layout rendering
  if (effectiveIndustry) response.headers.set("X-Active-Industry", effectiveIndustry);
  if (planData.tier) response.headers.set("X-Active-Tier", planData.tier);
  if (planData.role) response.headers.set("X-Active-Role", planData.role);

  return response;
}

export default proxy;
