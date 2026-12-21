import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { checkRouteAccess, isPublicPath } from "@/lib/routePermissions";
import { verifyPlanCookie } from "@/lib/planCookie";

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

function hasPlausibleSessionToken(val?: string): boolean {
  return Boolean(val && val !== "active-session" && val.length >= 30);
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Lewati rute API & service worker
  if (pathname.startsWith("/api/") || pathname === "/sw.js") {
    return NextResponse.next();
  }

  // 0. Model B (Dedicated White-Label): root "/" langsung diarahkan ke Login / Menu tanpa landing SaaS
  const isDedicatedInstance = process.env.NEXT_PUBLIC_WL_MODE === "dedicated";
  const rawSessionCookie = request.cookies.get("__session")?.value;
  const hasSession = hasPlausibleSessionToken(rawSessionCookie);

  if (isDedicatedInstance && pathname === "/" && !hasSession) {
    const landingMode = process.env.NEXT_PUBLIC_WL_LANDING_MODE;
    const defaultStoreCode = process.env.NEXT_PUBLIC_WL_DEFAULT_STORE_CODE?.trim();
    if (landingMode === "menu" && defaultStoreCode) {
      return NextResponse.redirect(
        new URL(`/menu/${encodeURIComponent(defaultStoreCode)}`, request.url)
      );
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // 1. Verifikasi HMAC-SHA256 cookie `__plan` (tolak cookie yang dimanipulasi / tidak bertanda tangan)
  const rawPlanCookie = request.cookies.get("__plan")?.value;
  const verifiedPlan = await verifyPlanCookie(rawPlanCookie);
  const hasValidAuthenticatedPair = hasSession && Boolean(verifiedPlan);

  // 2. Jika user sudah login valid dan mengakses /login atau root /, langsung arahkan ke dashboard/pos/onboarding
  if (hasValidAuthenticatedPair && verifiedPlan && (pathname === "/login" || pathname === "/")) {
    let targetPath = "/dashboard";
    if (verifiedPlan.role === "cashier") {
      targetPath = "/pos";
    } else if (!verifiedPlan.industry) {
      targetPath = "/onboarding";
    }
    return NextResponse.redirect(new URL(targetPath, request.url));
  }

  // 3. Lewati rute publik murni lainnya (Menu pelanggan, Display, Checkout receipt, Pricing)
  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  // 4. Jika rute privat tapi tidak ada sesi atau cookie `__plan` tidak valid/dimanipulasi -> redirect ke login & bersihkan cookie korup
  if (!hasValidAuthenticatedPair || !verifiedPlan) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    const redirectRes = NextResponse.redirect(loginUrl);
    if (rawSessionCookie || rawPlanCookie) {
      redirectRes.cookies.set("__session", "", { httpOnly: true, maxAge: 0, path: "/" });
      redirectRes.cookies.set("__plan", "", { httpOnly: true, maxAge: 0, path: "/" });
    }
    return redirectRes;
  }

  // 5. Gunakan payload plan yang telah terverifikasi HMAC-SHA256
  const planData = { ...verifiedPlan };

  // Evaluasi masa berlaku trial secara real-time di edge bila trialEndsAt tersedia
  if (planData.isTrial && planData.trialEndsAt && Date.now() > Number(planData.trialEndsAt)) {
    planData.isTrial = false;
    planData.isActive = false;
    planData.tier = "basic";
  }

  // Arahkan owner baru yang belum memilih industri ke /onboarding
  if (
    planData.role !== "cashier" &&
    planData.role !== "supervisor" &&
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

  // 7. Hanya lakukan hard redirect jika peran kasir/supervisor tidak sah (role_unauthorized)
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
