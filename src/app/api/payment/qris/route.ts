import { NextResponse } from "next/server";
import { getPlanDetails } from "@/data/subscriptionPlans";
import { verifyRequestAuth } from "@/lib/firebaseAdmin";
import { SubscriptionPlanId } from "@/types";

export async function POST(request: Request) {
  try {
    const authUser = await verifyRequestAuth(request);
    if (
      !authUser ||
      authUser.firebase?.sign_in_provider === "anonymous" ||
      authUser.isCashierSession === true
    ) {
      return NextResponse.json(
        { error: "Autentikasi pemilik toko diperlukan untuk membuat QRIS." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { transactionId, planId, amount } = body;

    const mayarApiKey = process.env.MAYAR_API_KEY_V2 || process.env.MAYAR_API_KEY;

    if (!mayarApiKey) {
      return NextResponse.json(
        { error: "MAYAR_API_KEY belum dikonfigurasi di server." },
        { status: 500 }
      );
    }

    const officialPlan = planId ? getPlanDetails(planId as SubscriptionPlanId) : undefined;
    const verifiedAmount = officialPlan ? officialPlan.price : Number(amount);

    if (!verifiedAmount || verifiedAmount <= 0) {
      return NextResponse.json(
        { error: "Nominal QRIS tidak valid." },
        { status: 400 }
      );
    }

    // Mayar Headless API V2 Dynamic QRIS endpoint (/hl/v2/qr-codes/create)
    const response = await fetch("https://api.mayar.id/hl/v2/qr-codes/create", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${mayarApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: Math.round(verifiedAmount),
      }),
    });

    const mayarData = await response.json().catch(() => ({}));

    if (!response.ok || (mayarData.statusCode && mayarData.statusCode !== 200)) {
      console.error("Mayar V2 QRIS Error:", response.status, mayarData);
      const errDetail =
        mayarData?.messages ||
        mayarData?.message ||
        "Gagal membuat QRIS Mayar.";
      return NextResponse.json(
        { error: typeof errDetail === "string" ? errDetail : "Gagal membuat QRIS Mayar." },
        { status: 400 }
      );
    }

    const qrUrl = mayarData.data?.url || mayarData.data?.qrcodeUrl || null;
    const qrString = mayarData.data?.qrString || null;

    return NextResponse.json({
      success: true,
      apiVersion: "v2",
      transactionId,
      qrUrl,
      qrString,
      amount: verifiedAmount,
    });
  } catch (error: any) {
    console.error("Payment QRIS API Error:", error);
    return NextResponse.json(
      { error: error.message || "Terjadi kesalahan server saat membuat QRIS." },
      { status: 500 }
    );
  }
}
