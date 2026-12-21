import { NextResponse } from "next/server";
import { getAdminDb, verifyRequestAuth } from "@/lib/firebaseAdmin";

const PAID_STATUSES = ["PAID", "SUCCESS", "SETTLED", "COMPLETED"];

/**
 * Jika pembayaran terkonfirmasi lunas langsung dari server Mayar V2,
 * teruskan payload terverifikasi ke Cloud Function paymentWebhook (Firebase Admin SDK)
 * agar Firestore payment_transactions & subscription user langsung aktif secara atomik
 * meskipun URL Webhook global di dashboard Mayar diarahkan ke project lain.
 */
async function triggerInternalSubscriptionActivation(params: {
  transactionId: string;
  mayarId?: string;
  amount: number;
  userId?: string;
  planId?: string;
}) {
  const webhookSecret =
    process.env.INTERNAL_WEBHOOK_SECRET ||
    process.env.MAYAR_WEBHOOK_SECRET_V2 ||
    process.env.MAYAR_WEBHOOK_SECRET;
  const cfWebhookUrl =
    process.env.FIREBASE_PAYMENT_WEBHOOK_URL ||
    "https://paymentwebhook-zq5eve2xoa-as.a.run.app";

  if (!cfWebhookUrl || !params.transactionId || !webhookSecret) return;

  try {
    await fetch(cfWebhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-internal-webhook-secret": webhookSecret,
      },
      body: JSON.stringify({
        event: "payment.received",
        data: {
          id: params.mayarId || params.transactionId,
          status: "PAID",
          transactionStatus: "PAID",
          amount: params.amount,
          reference_id: params.transactionId,
          referenceId: params.transactionId,
          customField: params.transactionId,
          extraData: {
            transactionId: params.transactionId,
            ...(params.userId ? { userId: params.userId } : {}),
            ...(params.planId ? { planId: params.planId } : {}),
          },
        },
      }),
    });
  } catch (err) {
    console.warn("[PAYMENT VERIFY] Internal activation forward warning:", err);
  }
}

/**
 * GET /api/payment/verify?mayarId=...&transactionId=...
 * Memverifikasi status transaksi secara langsung ke server Mayar API V2 (Anti-Bypass).
 * Wajib terautentikasi sebagai pemilik transaksi asli.
 */
export async function GET(request: Request) {
  try {
    const authUser = await verifyRequestAuth(request);
    if (
      !authUser ||
      authUser.firebase?.sign_in_provider === "anonymous" ||
      authUser.isCashierSession === true
    ) {
      return NextResponse.json(
        { paid: false, error: "Autentikasi pemilik toko diperlukan." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    let mayarId = searchParams.get("mayarId") || "";
    const transactionId = searchParams.get("transactionId") || "";

    const mayarApiKey = process.env.MAYAR_API_KEY_V2 || process.env.MAYAR_API_KEY;
    if (!mayarApiKey) {
      return NextResponse.json(
        { paid: false, error: "MAYAR_API_KEY belum dikonfigurasi di server." },
        { status: 500 }
      );
    }

    if (!mayarId && !transactionId) {
      return NextResponse.json(
        { paid: false, error: "Parameter mayarId atau transactionId wajib diisi." },
        { status: 400 }
      );
    }

    // Ambil userId, planId, dan mayarId secara otoritatif dari Firestore (anti-spoofing query params)
    const userId = authUser.uid;
    let planId = searchParams.get("planId") || "";
    if (transactionId) {
      const txSnap = await getAdminDb()
        .collection("payment_transactions")
        .doc(transactionId)
        .get();
      if (txSnap.exists) {
        const txDoc = txSnap.data();
        if (txDoc?.userId && txDoc.userId !== authUser.uid) {
          return NextResponse.json(
            { paid: false, error: "Transaksi bukan milik akun Anda." },
            { status: 403 }
          );
        }
        planId = txDoc?.planId || planId;
        mayarId = txDoc?.mayarTransactionId || mayarId;
      }
    }

    // 1. Cek langsung detail payment request di Mayar API V2 (GET /hl/v2/payments/{id})
    if (mayarId) {
      const res = await fetch(
        `https://api.mayar.id/hl/v2/payments/${encodeURIComponent(mayarId)}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${mayarApiKey}`,
            "Content-Type": "application/json",
          },
          cache: "no-store",
        }
      );

      if (res.ok) {
        const payload = await res.json();
        const data = payload?.data || payload;
        const statusStr = String(
          data?.status || data?.transactionStatus || ""
        ).toUpperCase();
        const nestedTxs: any[] = Array.isArray(data?.transactions) ? data.transactions : [];
        const hasPaidNested = nestedTxs.some((tx) =>
          PAID_STATUSES.includes(String(tx?.status || "").toUpperCase())
        );
        const isPaid = PAID_STATUSES.includes(statusStr) || hasPaidNested;
        const verifiedAmount = Number(data?.amount || 0);

        if (isPaid) {
          await triggerInternalSubscriptionActivation({
            transactionId,
            mayarId,
            amount: verifiedAmount,
            userId,
            planId,
          });
        }

        return NextResponse.json({
          paid: isPaid,
          status: isPaid ? "PAID" : statusStr || "PENDING",
          mayarId,
          transactionId,
          amount: verifiedAmount,
        });
      }
    }

    // 2. Fallback: cek daftar transaksi V2 terbaru (GET /hl/v2/transactions?limit=50)
    const listRes = await fetch("https://api.mayar.id/hl/v2/transactions?limit=50", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${mayarApiKey}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });

    if (listRes.ok) {
      const listPayload = await listRes.json();
      const rows: any[] = Array.isArray(listPayload?.data) ? listPayload.data : [];
      const matched = rows.find((row) => {
        const ref =
          row?.reference_id ||
          row?.referenceId ||
          row?.customField ||
          row?.extraData?.transactionId ||
          "";
        const desc = String(
          row?.description || row?.productName || row?.paymentLink?.description || ""
        );
        return (
          (mayarId &&
            (row?.id === mayarId ||
              row?.paymentLinkId === mayarId ||
              row?.paymentLinkTransactionId === mayarId)) ||
          (transactionId && (ref === transactionId || desc.includes(transactionId)))
        );
      });

      if (matched) {
        const statusStr = String(
          matched?.status || matched?.transactionStatus || ""
        ).toUpperCase();
        const isPaid = PAID_STATUSES.includes(statusStr);
        const verifiedAmount = Number(matched?.credit || matched?.amount || 0);

        if (isPaid) {
          await triggerInternalSubscriptionActivation({
            transactionId,
            mayarId: matched?.id || mayarId,
            amount: verifiedAmount,
            userId,
            planId,
          });
        }

        return NextResponse.json({
          paid: isPaid,
          status: isPaid ? "PAID" : statusStr || "PENDING",
          mayarId: matched?.id || mayarId,
          transactionId,
          amount: verifiedAmount,
        });
      }
    }

    return NextResponse.json({
      paid: false,
      status: "PENDING",
      transactionId,
    });
  } catch (error: any) {
    console.error("Payment Verify API Error:", error);
    return NextResponse.json(
      { paid: false, error: error.message || "Gagal memverifikasi pembayaran." },
      { status: 500 }
    );
  }
}
