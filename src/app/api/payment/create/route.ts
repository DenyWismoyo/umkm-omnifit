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
        { error: "Autentikasi pemilik toko diperlukan untuk membuat pembayaran." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const {
      planId,
      planName,
      amount,
      userEmail,
      userName,
      transactionId,
    } = body;

    // Gunakan UID otoritatif dari token terverifikasi (anti-spoofing userId)
    const userId = authUser.uid;

    const mayarApiKey = process.env.MAYAR_API_KEY_V2 || process.env.MAYAR_API_KEY;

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

    // Mayar Headless API V2 (V1 /hl/v1 sudah dinonaktifkan sejak 1 Oktober 2026)
    // Catatan V2: jangan kirim redirectUrl di /hl/v2/payments/create karena ditolak HTTP 400 oleh Mayar V2
    const response = await fetch("https://api.mayar.id/hl/v2/payments/create", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${mayarApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: String(userName || "Pelanggan POS UMKM").slice(0, 100),
        email: String(userEmail || "owner@posumkm.id").trim(),
        amount: Math.round(verifiedAmount),
        mobile: "089900000000",
        description: `Upgrade POS UMKM Pro: ${verifiedPlanName} [${transactionId}]`,
        expiredAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      }),
    });

    const mayarData = await response.json().catch(() => ({}));

    if (!response.ok || (mayarData.statusCode && mayarData.statusCode !== 200)) {
      console.error("Mayar V2 Payment Create Error:", response.status, mayarData);
      const errDetail =
        mayarData?.messages ||
        mayarData?.message ||
        "Gagal membuat link pembayaran Mayar.";
      return NextResponse.json(
        { error: typeof errDetail === "string" ? errDetail : "Gagal membuat link pembayaran Mayar." },
        { status: 400 }
      );
    }

    const paymentLink = mayarData.data?.link || null;
    // Simpan paymentLinkId / id sebagai mayarTransactionId utama agar cocok dengan GET /hl/v2/payments/{id}
    const mayarTransactionId =
      mayarData.data?.id ||
      mayarData.data?.paymentLinkId ||
      mayarData.data?.transactionId ||
      null;

    return NextResponse.json({
      success: true,
      apiVersion: "v2",
      transactionId,
      mayarTransactionId,
      mayarOrderTransactionId: mayarData.data?.transactionId || null,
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
