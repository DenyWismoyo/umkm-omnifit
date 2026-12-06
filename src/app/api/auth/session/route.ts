import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      idToken,
      userId,
      role = "owner",
      tier = "basic",
      industry = "",
      isTrial = false,
      isActive = true,
      trialEndsAt = 0,
      storeCode = "",
    } = body;

    const planPayload = {
      userId: userId || "",
      role: role || "owner",
      tier: isTrial ? "pro" : tier || "basic",
      industry: industry || "",
      isTrial: Boolean(isTrial),
      isActive: Boolean(isActive),
      trialEndsAt: Number(trialEndsAt) || 0,
      storeCode: storeCode || "",
      updatedAt: Date.now(),
    };

    // Next.js cookies.set otomatis melakukan encoding aman — JANGAN encodeURIComponent dua kali!
    const serializedPlan = JSON.stringify(planPayload);

    const response = NextResponse.json({ success: true, plan: planPayload });

    // Set __session cookie (httpOnly untuk keamanan token)
    response.cookies.set("__session", idToken || "active-session", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30, // 30 days
      path: "/",
    });

    // Set __plan cookie for fast edge / middleware evaluation
    response.cookies.set("__plan", serializedPlan, {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
    });

    return response;
  } catch (error: any) {
    console.error("Error setting session cookies:", error);
    return NextResponse.json(
      { error: error.message || "Failed to set session cookies" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ success: true, message: "Logged out" });

  response.cookies.set("__session", "", {
    maxAge: 0,
    path: "/",
  });

  response.cookies.set("__plan", "", {
    maxAge: 0,
    path: "/",
  });

  return response;
}
