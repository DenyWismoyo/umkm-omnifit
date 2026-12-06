import { NextResponse } from "next/server";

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
    process.env.MAYAR_WEBHOOK_SECRET_V2 || process.env.MAYAR_WEBHOOK_SECRET;
  const cfWebhookUrl =
    process.env.FIREBASE_PAYMENT_WEBHOOK_URL ||
    "https://paymentwebhook-zq5eve2xoa-as.a.run.app";

  if (!cfWebhookUrl || !params.transactionId) return;

  try {
    await fetch(cfWebhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(webhookSecret ? { "x-internal-webhook-secret": webhookSecret } : {}),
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
 * GET /api/payment/verify?mayarId=...&transactionId=...&userId=...&planId=...
 * Memverifikasi status transaksi secara langsung ke server Mayar API V2 (Anti-Bypass).
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const mayarId = searchParams.get("mayarId") || "";
    const transactionId = searchParams.get("transactionId") || "";
    const userId = searchParams.get("userId") || "";
    const planId = searchParams.get("planId") || "";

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
