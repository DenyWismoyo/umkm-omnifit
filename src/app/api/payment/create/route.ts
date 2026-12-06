import { NextResponse } from "next/server";
import { getPlanDetails } from "@/data/subscriptionPlans";
import { SubscriptionPlanId } from "@/types";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      planId,
      planName,
      amount,
      userEmail,
      userName,
      userId,
      transactionId,
    } = body;

    const mayarApiKey = process.env.MAYAR_API_KEY;

    if (!mayarApiKey) {
      return NextResponse.json(
        { error: "MAYAR_API_KEY belum dikonfigurasi di server." },
        { status: 500 }
      );
    }

    if (!userId || !planId || !transactionId) {
      return NextResponse.json(
        { error: "Parameter userId, planId, dan transactionId wajib diisi." },
        { status: 400 }
      );
    }

    // Validasi harga di server berdasarkan katalog paket resmi (cegah manipulasi nominal dari client)
    const officialPlan = getPlanDetails(planId as SubscriptionPlanId);
    const verifiedAmount = officialPlan ? officialPlan.price : Number(amount);
    const verifiedPlanName = officialPlan
      ? `${officialPlan.name}`
      : planName || "Upgrade POS UMKM Pro";

    if (!verifiedAmount || verifiedAmount <= 0) {
      return NextResponse.json(
        { error: "Nominal paket tidak valid." },
        { status: 400 }
      );
    }

    const host = request.headers.get("host") || "localhost:3000";
    const protocol = host.includes("localhost") ? "http" : "https";
    const redirectUrl = `${protocol}://${host}/checkout/${encodeURIComponent(
      transactionId
    )}?planId=${encodeURIComponent(planId)}`;

    // Call Mayar API to create Single Payment Link
    const response = await fetch("https://api.mayar.id/hl/v1/payment/create", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${mayarApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: userName || "Pelanggan POS UMKM",
        email: userEmail || "owner@posumkm.id",
        amount: verifiedAmount,
        mobile: "089900000000",
        description: `Upgrade POS UMKM Pro: ${verifiedPlanName} [${transactionId}]`,
        redirectUrl,
        expiredAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        extraData: {
          userId,
          planId,
          transactionId,
        },
        customField: transactionId,
        reference_id: transactionId,
        referenceId: transactionId,
      }),
    });

    const mayarData = await response.json();

    if (!response.ok || (mayarData.statusCode && mayarData.statusCode !== 200)) {
      console.error("Mayar API Error:", mayarData);
      return NextResponse.json(
        { error: mayarData.message || "Gagal membuat link pembayaran Mayar." },
        { status: 400 }
      );
    }

    const paymentLink = mayarData.data?.link || null;
    const mayarTransactionId = mayarData.data?.id || mayarData.data?.transactionId || null;

    return NextResponse.json({
      success: true,
      transactionId,
      mayarTransactionId,
      paymentLink,
      amount: verifiedAmount,
      planId,
    });
  } catch (error: any) {
    console.error("Payment Create API Error:", error);
    return NextResponse.json(
      { error: error.message || "Terjadi kesalahan server saat menghubungi Mayar." },
      { status: 500 }
    );
  }
}
