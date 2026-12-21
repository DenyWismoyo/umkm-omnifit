import { onRequest } from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import crypto from "crypto";
import { db } from "../admin";

function timingSafeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifikasi autentikasi webhook secara FAIL-CLOSED:
 * Mendukung (1) Header `x-internal-webhook-secret` dari server Next.js terpercaya, atau
 * (2) HMAC-SHA256 signature langsung dari Mayar (`x-callback-signature` / `x-mayar-signature` / `x-webhook-signature`).
 */
function isAuthorizedWebhookRequest(req: any): { authorized: boolean; misconfigured?: boolean } {
  const internalSecret = process.env.INTERNAL_WEBHOOK_SECRET || "";
  const mayarSecret =
    process.env.MAYAR_WEBHOOK_SECRET_V2 || process.env.MAYAR_WEBHOOK_SECRET || "";

  if (!internalSecret && !mayarSecret) {
    return { authorized: false, misconfigured: true };
  }

  // 1. Cek secret internal (dari /api/payment/webhook atau /api/payment/verify)
  const providedInternal = String(req.headers["x-internal-webhook-secret"] || "").trim();
  if (providedInternal) {
    if (internalSecret && timingSafeCompare(providedInternal, internalSecret)) {
      return { authorized: true };
    }
    if (mayarSecret && timingSafeCompare(providedInternal, mayarSecret)) {
      return { authorized: true };
    }
  }

  // 2. Cek HMAC-SHA256 langsung dari Mayar
  const sigHeader = String(
    req.headers["x-callback-signature"] ||
      req.headers["x-mayar-signature"] ||
      req.headers["x-webhook-signature"] ||
      ""
  ).trim();

  if (sigHeader && mayarSecret && req.rawBody) {
    try {
      const expected = crypto
        .createHmac("sha256", mayarSecret)
        .update(req.rawBody)
        .digest("hex");
      const cleanSig = sigHeader.replace(/^sha256=/i, "").trim();
      if (timingSafeCompare(expected, cleanSig)) {
        return { authorized: true };
      }
    } catch {
      return { authorized: false };
    }
  }

  return { authorized: false };
}

/**
 * Cloud Function v2: HTTPS Webhook Handler untuk Callback Pembayaran Mayar.id & QRIS.
 */
export const paymentWebhook = onRequest(
  { cors: false, secrets: ["MAYAR_WEBHOOK_SECRET"] },
  async (req, res) => {
    // Only accept POST requests
    if (req.method !== "POST") {
      res.status(405).send("Method Not Allowed");
      return;
    }

    const authCheck = isAuthorizedWebhookRequest(req);
    if (authCheck.misconfigured) {
      logger.error("paymentWebhook misconfigured: no webhook secret set in environment.");
      res.status(500).json({ error: "Webhook secret is not configured" });
      return;
    }
    if (!authCheck.authorized) {
      logger.warn("Rejected unauthorized paymentWebhook request.");
      res.status(401).json({ error: "Unauthorized webhook request" });
      return;
    }

    try {
      const payload = req.body || {};
      logger.info("Received verified Payment Webhook Payload (v2)");

      if (payload.event === "testing" || payload.event === "ping") {
        res.status(200).json({ status: "success", message: "Ping OK" });
        return;
      }

      const mayarData = payload.data || payload;
      const transactionId = String(
        mayarData?.reference_id ||
          mayarData?.referenceId ||
          mayarData?.customField ||
          mayarData?.custom_field ||
          mayarData?.extraData?.transactionId ||
          payload?.extraData?.transactionId ||
          payload?.reference_id ||
          ""
      ).trim();

      let userId = String(
        payload?.metadata?.userId ||
          payload?.extraData?.userId ||
          mayarData?.extraData?.userId ||
          ""
      ).trim();
      let planId = String(
        payload?.metadata?.planId ||
          payload?.extraData?.planId ||
          mayarData?.extraData?.planId ||
          ""
      ).trim();
      let amount = Number(mayarData?.amount || payload?.amount || 0);

      // Utamakan data otoritatif dari Firestore `payment_transactions/{transactionId}` + cek idempotensi
      if (transactionId) {
        const txSnap = await db.collection("payment_transactions").doc(transactionId).get();
        if (txSnap.exists) {
          const txDoc = txSnap.data();
          if (txDoc?.status === "PAID") {
            logger.info(`Transaction ${transactionId} already PAID — idempotent skip.`);
            res.status(200).json({ status: "already_processed", transactionId });
            return;
          }
          // Gunakan userId & planId otoritatif dari record PENDING yang tersimpan di server
          userId = txDoc?.userId || userId;
          planId = txDoc?.planId || planId;
          amount = amount || Number(txDoc?.amount || 0);
        }
      }

      if (!userId) {
        logger.warn("Webhook missing userId in payload and payment_transactions");
        res.status(400).json({ error: "Missing userId" });
        return;
      }

      planId = planId || "fnb-pro-monthly";

      const currentStatus = String(mayarData?.status || payload?.status || "").toUpperCase();
      const txStatus = String(mayarData?.transactionStatus || "").toUpperCase();
      const eventType = String(payload?.event || "").toLowerCase();

      const isPaymentSuccess =
        ["SUCCESS", "PAID", "SETTLED", "COMPLETED"].includes(currentStatus) ||
        ["SUCCESS", "PAID", "SETTLED"].includes(txStatus) ||
        eventType.includes("success") ||
        eventType.includes("paid") ||
        eventType.includes("payment.received");

      if (isPaymentSuccess) {
        const now = new Date();
        const isLifetime = planId.includes("lifetime");
        const isYearly = planId.includes("yearly") || planId.includes("tahunan");
        const periodDays = isLifetime ? 3650 : isYearly ? 365 : 30;
        const periodEnd = new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000);
        const nowIso = now.toISOString();
        const periodEndIso = periodEnd.toISOString();

        const normalizedPlan = planId.replace(/_/g, "-");
        const industry = normalizedPlan.split("-")[0] || "fnb";
        const tier = normalizedPlan.includes("enterprise")
          ? "enterprise"
          : normalizedPlan.includes("basic")
          ? "basic"
          : "pro";

        const batch = db.batch();

        // 1. Update Subscription Document (selaras dengan frontend & checkTrialExpiryScheduled)
        const subRef = db
          .collection("users")
          .doc(userId)
          .collection("subscription")
          .doc("current");

        batch.set(
          subRef,
          {
            id: "current",
            userId,
            status: "active",
            tier,
            industry,
            planId,
            planName: `Paket ${industry.toUpperCase()} ${tier.toUpperCase()}`,
            isTrial: false,
            isLifetime,
            currentPeriodStart: nowIso,
            currentPeriodEnd: periodEndIso,
            validUntil: periodEndIso,
            lastPaymentId: transactionId || mayarData?.id || "",
            lastPaymentAmount: amount,
            cancelAtPeriodEnd: false,
            updatedAt: nowIso,
          },
          { merge: true }
        );

        // 2. Tandai payment_transactions sebagai PAID jika dokumen ada
        if (transactionId) {
          const globalTxRef = db.collection("payment_transactions").doc(transactionId);
          batch.set(
            globalTxRef,
            {
              status: "PAID",
              mayarTransactionId: mayarData?.id || "",
              paidAt: nowIso,
              updatedAt: nowIso,
            },
            { merge: true }
          );
        }

        // 3. Record Payment Transaction History di bawah user
        const paymentRef = db
          .collection("users")
          .doc(userId)
          .collection("paymentTransactions")
          .doc(transactionId || db.collection("_").doc().id);

        batch.set(
          paymentRef,
          {
            id: paymentRef.id,
            userId,
            planId,
            amount,
            paymentMethod: mayarData?.paymentMethod || payload?.paymentMethod || "mayar",
            provider: "mayar",
            status: "SUCCESS",
            payloadReference: mayarData?.id || payload?.id || transactionId || "",
            createdAt: nowIso,
          },
          { merge: true }
        );

        await batch.commit();

        logger.info(`User ${userId} upgraded to ${tier} (${industry}) via verified Mayar webhook v2.`);
        res.status(200).json({ status: "success", message: "Subscription upgraded successfully" });
        return;
      }

      res.status(200).json({ status: "ignored", message: "Event not a success payment" });
    } catch (error: any) {
      logger.error("Error processing payment webhook (v2):", error);
      res.status(500).json({ error: error.message || "Internal Server Error" });
    }
  }
);
