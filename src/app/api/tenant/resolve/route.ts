import { NextRequest, NextResponse } from "next/server";
import { resolveTenantByHost } from "@/lib/tenantDomainServer";

export async function GET(request: NextRequest) {
  const queryHost = request.nextUrl.searchParams.get("host");
  const headerHost =
    request.headers.get("x-forwarded-host") || request.headers.get("host");

  const brand = await resolveTenantByHost(queryHost || headerHost);

  return NextResponse.json(brand, {
    headers: {
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
