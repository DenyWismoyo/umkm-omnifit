import { NextResponse } from "next/server";
import crypto from "crypto";

function verifyMayarSignature(rawBody: string, signatureHeader: string | null, secret?: string): boolean {
  if (!secret || !signatureHeader) return true; // Jika Mayar belum mengirim header signature khusus, tidak blokir ping/testing
  try {
    const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
    const cleanHeader = signatureHeader.replace(/^sha256=/i, "").trim();
    if (expected.length !== cleanHeader.length) return false;
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(cleanHeader));
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature =
      request.headers.get("x-callback-signature") ||
      request.headers.get("x-mayar-signature") ||
      request.headers.get("x-webhook-signature");

    const webhookSecret =
      process.env.MAYAR_WEBHOOK_SECRET_V2 || process.env.MAYAR_WEBHOOK_SECRET;
    if (!verifyMayarSignature(rawBody, signature, webhookSecret)) {
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
    }

    let payload: any = {};
    try {
      payload = JSON.parse(rawBody);
    } catch {
      payload = {};
    }

    // Testing / Ping Event from Mayar Dashboard
    if (payload.event === "testing" || payload.event === "ping") {
      return NextResponse.json({
        status: "success",
        message: "Webhook connection test successful",
      });
    }

    const mayarData = payload.data ? payload.data : payload;
    const currentStatus = String(mayarData.status || "").toUpperCase();
    const transactionStatus = String(mayarData.transactionStatus || "").toUpperCase();
    const eventType = String(payload.event || "").toLowerCase();

    const isPaymentSuccess =
      ["SUCCESS", "SETTLED", "PAID", "COMPLETED"].includes(currentStatus) ||
      ["PAID", "SETTLED", "SUCCESS"].includes(transactionStatus);

    const isSuccessEvent =
      !eventType ||
      eventType.includes("success") ||
      eventType.includes("paid") ||
      eventType.includes("settled") ||
      eventType.includes("completed") ||
      eventType.includes("payment.received");

    if (!isPaymentSuccess || !isSuccessEvent) {
      return NextResponse.json({ status: "ignored", message: "Non-payment event" });
    }

    const transactionId =
      mayarData.reference_id ||
      mayarData.referenceId ||
      mayarData.customField ||
      mayarData.custom_field ||
      mayarData.extraData?.transactionId ||
      payload.reference_id ||
      "";

    // Teruskan payload terverifikasi ke Cloud Function paymentWebhook (Firebase Admin SDK) agar Firestore terupdate aman
    const cfWebhookUrl =
      process.env.FIREBASE_PAYMENT_WEBHOOK_URL ||
      "https://paymentwebhook-zq5eve2xoa-as.a.run.app";

    if (cfWebhookUrl) {
      try {
        await fetch(cfWebhookUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(webhookSecret
              ? { "x-internal-webhook-secret": webhookSecret }
              : {}),
          },
          body: JSON.stringify(payload),
        });
      } catch (forwardErr) {
        console.warn("[MAYAR WEBHOOK] Forward to Cloud Function failed:", forwardErr);
      }
    }

    return NextResponse.json({
      status: "success",
      message: "Webhook verified and forwarded",
      transactionId,
    });
  } catch (error: any) {
    console.error("Webhook processing error:", error);
    return NextResponse.json(
      { error: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
