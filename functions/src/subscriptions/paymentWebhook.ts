import { onRequest } from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import { db } from "../admin";

/**
 * Cloud Function v2: HTTPS Webhook Handler untuk Callback Pembayaran Mayar.id & QRIS.
 */
export const paymentWebhook = onRequest(
  { cors: true },
  async (req, res) => {
    // Only accept POST requests
    if (req.method !== "POST") {
      res.status(405).send("Method Not Allowed");
      return;
    }

    try {
      const payload = req.body || {};
      logger.info("Received Payment Webhook Payload (v2):", JSON.stringify(payload));

      if (payload.event === "testing" || payload.event === "ping") {
        res.status(200).json({ status: "success", message: "Ping OK" });
        return;
      }

      const mayarData = payload.data || payload;
      const transactionId =
        mayarData?.reference_id ||
        mayarData?.referenceId ||
        mayarData?.customField ||
        mayarData?.custom_field ||
        mayarData?.extraData?.transactionId ||
        payload?.extraData?.transactionId ||
        payload?.reference_id ||
        "";

      let userId =
        payload?.metadata?.userId ||
        payload?.extraData?.userId ||
        mayarData?.extraData?.userId ||
        "";
      let planId =
        payload?.metadata?.planId ||
        payload?.extraData?.planId ||
        mayarData?.extraData?.planId ||
        "";
      let amount = Number(mayarData?.amount || payload?.amount || 0);

      // Jika userId / planId tidak ikut di webhook Mayar, ambil dari dokumen payment_transactions/{transactionId}
      if ((!userId || !planId) && transactionId) {
        const txSnap = await db.collection("payment_transactions").doc(transactionId).get();
        if (txSnap.exists) {
          const txDoc = txSnap.data();
          userId = userId || txDoc?.userId || "";
          planId = planId || txDoc?.planId || "";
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

        logger.info(`User ${userId} upgraded to ${tier} (${industry}) via Mayar webhook v2.`);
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
