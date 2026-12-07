import { NextResponse } from "next/server";
import crypto from "crypto";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, verifyRequestAuth } from "@/lib/firebaseAdmin";
import {
  canonicalizeEmail,
  extractClientIp,
  getTodayUtcDateKey,
  hashLedgerKey,
  maskEmailForHint,
  normalizeIndonesiaPhone,
  readCookieValue,
} from "@/lib/trialAntiFraud";
import {
  extractPhoneFromSyntheticEmail,
  isSyntheticPhoneEmail,
} from "@/lib/phoneAuthHelper";
import { IndustryPack, TrialBlockReason, UserSubscription } from "@/types";

const DEVICE_COOKIE_NAME = "__pos_did";
const DEVICE_COOKIE_MAX_AGE = 60 * 60 * 24 * 730; // 2 tahun
const VALID_INDUSTRIES = new Set<IndustryPack>([
  "fnb",
  "retail",
  "salon",
  "laundry",
  "universal",
  "coffeeshop",
]);
const IP_DAILY_TRIAL_LIMIT = 3;

interface LedgerRecord {
  ownerUid: string;
  emailHint?: string;
  deviceLabel?: string;
  createdAt: string;
  lastSeenAt?: string;
}

function attachDeviceCookie(response: NextResponse, installId: string) {
  response.cookies.set(DEVICE_COOKIE_NAME, installId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: DEVICE_COOKIE_MAX_AGE,
    path: "/",
  });
}

/**
 * POST /api/trial/evaluate
 *
 * Endpoint otoritatif server-side (Firebase Admin SDK) untuk:
 * 1. Mengevaluasi kelayakan Trial 30 Hari akun baru berdasarkan 5 lapis ledger:
 *    - Sticky Install ID (HttpOnly Cookie + IndexedDB + localStorage) [+100]
 *    - Hardware/WebGL/Canvas/Audio Fingerprint Hash [+85]
 *    - Canonical Email Hash (anti Gmail dot/plus alias) [+100] & Disposable Domain [+100]
 *    - Normalized WhatsApp Phone Hash [+100]
 *    - IP 24-Hour Rate-Limit [+45 jika >= 3 trial/hari]
 * 2. Mencatat secara otomatis setiap device baru yang dipakai selama masa trial (Continuous Tracking).
 * 3. Mengelola update `industry` dan auto-downgrade bila trial telah habis.
 */
export async function POST(request: Request) {
  try {
    const decoded = await verifyRequestAuth(request);
    if (!decoded || !decoded.uid) {
      return NextResponse.json(
        { error: "Sesi autentikasi tidak valid." },
        { status: 401 }
      );
    }

    const signInProvider = decoded.firebase?.sign_in_provider;
    if (signInProvider === "anonymous") {
      return NextResponse.json(
        { error: "Akun kasir anonim tidak dapat mengaktifkan trial." },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const uid = decoded.uid;
    const rawEmail = String(decoded.email || body.email || "").trim().toLowerCase();
    const isPhoneSynthetic = isSyntheticPhoneEmail(rawEmail);
    const phoneFromSynthetic = extractPhoneFromSyntheticEmail(rawEmail);
    const phoneFromToken = String(decoded.phone_number || "").trim();
    const emailHint = isPhoneSynthetic
      ? phoneFromSynthetic
        ? `${phoneFromSynthetic.slice(0, 4)}****${phoneFromSynthetic.slice(-3)}`
        : "Akun HP"
      : rawEmail
      ? maskEmailForHint(rawEmail)
      : phoneFromToken
      ? `${phoneFromToken.slice(0, 6)}****${phoneFromToken.slice(-3)}`
      : "Akun HP";

    const cookieInstallId = readCookieValue(request, DEVICE_COOKIE_NAME);
    const bodyInstallId = typeof body.installId === "string" ? body.installId.trim().slice(0, 128) : "";
    const effectiveInstallId = cookieInstallId || bodyInstallId || crypto.randomUUID();

    const rawDeviceHash =
      typeof body.deviceHash === "string" && body.deviceHash.trim().length >= 16
        ? body.deviceHash.trim().slice(0, 128)
        : "";
    const deviceLabel =
      typeof body.deviceLabel === "string" ? body.deviceLabel.trim().slice(0, 100) : "Web Device";

    const requestedIndustry =
      typeof body.industry === "string" && VALID_INDUSTRIES.has(body.industry as IndustryPack)
        ? (body.industry as IndustryPack)
        : undefined;

    const db = getAdminDb();
    const now = new Date();
    const nowIso = now.toISOString();

    const userRef = db.collection("users").doc(uid);
    const subRef = userRef.collection("subscription").doc("current");

    const [userSnap, subSnap] = await Promise.all([userRef.get(), subRef.get()]);
    const userData = userSnap.exists ? userSnap.data() || {} : {};
    const existingSub = subSnap.exists ? (subSnap.data() as UserSubscription) : null;

    const resolvedPhoneRaw =
      typeof body.phoneNumber === "string" && body.phoneNumber.trim()
        ? body.phoneNumber
        : phoneFromToken
        ? phoneFromToken
        : phoneFromSynthetic
        ? phoneFromSynthetic
        : typeof userData.phoneNumber === "string"
        ? userData.phoneNumber
        : "";
    const normalizedPhone = normalizeIndonesiaPhone(resolvedPhoneRaw);

    const installKey = hashLedgerKey("install", effectiveInstallId);
    const deviceKey = rawDeviceHash ? hashLedgerKey("device", rawDeviceHash) : "";
    const emailInfo = isPhoneSynthetic
      ? { canonical: "", isDisposable: false }
      : canonicalizeEmail(rawEmail);
    const emailKey = emailInfo.canonical ? hashLedgerKey("email", emailInfo.canonical) : "";
    const phoneKey = normalizedPhone ? hashLedgerKey("phone", normalizedPhone) : "";
    const clientIp = extractClientIp(request);
    const ipWindowKey = clientIp
      ? `${hashLedgerKey("ip", clientIp)}_${getTodayUtcDateKey()}`
      : "";

    const ledgerInstallRef = db.collection("trial_ledger_installs").doc(installKey);
    const ledgerDeviceRef = deviceKey ? db.collection("trial_ledger_devices").doc(deviceKey) : null;
    const ledgerEmailRef = emailKey ? db.collection("trial_ledger_emails").doc(emailKey) : null;
    const ledgerPhoneRef = phoneKey ? db.collection("trial_ledger_phones").doc(phoneKey) : null;
    const ledgerIpRef = ipWindowKey
      ? db.collection("trial_ledger_ip_windows").doc(ipWindowKey)
      : null;

    // Helper: daftarkan device/install/email/phone ke ledger jika belum dimiliki akun lain
    const recordDeviceToLedger = async (ownerUid: string, ownerEmailHint: string) => {
      const writes: Promise<any>[] = [];
      const baseRecord: LedgerRecord = {
        ownerUid,
        emailHint: ownerEmailHint,
        deviceLabel,
        createdAt: nowIso,
        lastSeenAt: nowIso,
      };

      writes.push(
        ledgerInstallRef.get().then((s) => {
          if (!s.exists) {
            return ledgerInstallRef.set(baseRecord);
          }
          if (s.data()?.ownerUid === ownerUid) {
            return ledgerInstallRef.set({ lastSeenAt: nowIso, deviceLabel }, { merge: true });
          }
        })
      );

      if (ledgerDeviceRef) {
        writes.push(
          ledgerDeviceRef.get().then((s) => {
            if (!s.exists) {
              return ledgerDeviceRef.set(baseRecord);
            }
            if (s.data()?.ownerUid === ownerUid) {
              return ledgerDeviceRef.set({ lastSeenAt: nowIso, deviceLabel }, { merge: true });
            }
          })
        );
      }

      if (ledgerEmailRef) {
        writes.push(
          ledgerEmailRef.get().then((s) => {
            if (!s.exists) {
              return ledgerEmailRef.set(baseRecord);
            }
          })
        );
      }

      if (ledgerPhoneRef) {
        writes.push(
          ledgerPhoneRef.get().then((s) => {
            if (!s.exists) {
              return ledgerPhoneRef.set(baseRecord);
            }
          })
        );
      }

      await Promise.all(writes);
    };

    // =========================================================================
    // CASE 1: AKUN BERBAYAR AKTIF — Jangan pernah diganggu anti-fraud trial!
    // =========================================================================
    if (existingSub && existingSub.status === "active") {
      const validUntilMs = existingSub.validUntil
        ? new Date(existingSub.validUntil).getTime()
        : existingSub.currentPeriodEnd
        ? new Date(existingSub.currentPeriodEnd).getTime()
        : 0;

      if (!existingSub.isLifetime && validUntilMs > 0 && Date.now() > validUntilMs) {
        const expiredPaid: UserSubscription = {
          ...existingSub,
          status: "expired",
          tier: "basic",
          isTrial: false,
          ...(requestedIndustry ? { industry: requestedIndustry } : {}),
          updatedAt: nowIso,
        };
        await subRef.set(expiredPaid, { merge: true });
        const res = NextResponse.json({
          subscription: expiredPaid,
          effectiveInstallId,
          trialBlocked: false,
        });
        attachDeviceCookie(res, effectiveInstallId);
        return res;
      }

      let finalSub = existingSub;
      if (requestedIndustry && existingSub.industry !== requestedIndustry) {
        finalSub = { ...existingSub, industry: requestedIndustry, updatedAt: nowIso };
        await subRef.set({ industry: requestedIndustry, updatedAt: nowIso }, { merge: true });
      }
      const res = NextResponse.json({
        subscription: finalSub,
        effectiveInstallId,
        trialBlocked: false,
      });
      attachDeviceCookie(res, effectiveInstallId);
      return res;
    }

    // =========================================================================
    // CASE 2: AKUN SUDAH PERNAH DIEVALUASI (ATAU LEGACY TRIAL YANG SUDAH BERJALAN > 3 MENIT)
    // =========================================================================
    const existingStartMs = existingSub?.trialStartedAt
      ? new Date(existingSub.trialStartedAt).getTime()
      : 0;
    const isLegacyRunningTrial =
      Boolean(existingSub) &&
      existingSub?.status === "trial" &&
      !existingSub?.trialEvaluated &&
      existingStartMs > 0 &&
      Date.now() - existingStartMs > 3 * 60 * 1000;

    if (existingSub && (existingSub.trialEvaluated || isLegacyRunningTrial)) {
      let updatedSub: UserSubscription = { ...existingSub };
      let dirty = false;

      if (isLegacyRunningTrial) {
        updatedSub.trialEvaluated = true;
        dirty = true;
      }

      if (requestedIndustry && updatedSub.industry !== requestedIndustry) {
        updatedSub.industry = requestedIndustry;
        dirty = true;
      }

      // Cek apakah nomor WA yang baru diinput saat onboarding sudah dipakai trial akun lain
      if (updatedSub.status === "trial" && ledgerPhoneRef) {
        const phoneSnap = await ledgerPhoneRef.get();
        if (phoneSnap.exists && phoneSnap.data()?.ownerUid !== uid) {
          const prevOwner = phoneSnap.data() as LedgerRecord;
          updatedSub = {
            ...updatedSub,
            status: "expired",
            tier: "basic",
            isTrial: false,
            planName: "Paket Basic (Nomor WA Sudah Pernah Trial)",
            trialEvaluated: true,
            trialBlocked: true,
            trialBlockReason: "phone_already_used",
            trialBlockedHintEmail: prevOwner.emailHint || "",
            trialRiskScore: 100,
            updatedAt: nowIso,
          };
          dirty = true;
        }
      }

      // Cek masa kedaluwarsa trial
      if (updatedSub.status === "trial" && updatedSub.trialEndsAt) {
        const endMs = new Date(updatedSub.trialEndsAt).getTime();
        if (Date.now() > endMs) {
          updatedSub = {
            ...updatedSub,
            status: "expired",
            tier: "basic",
            isTrial: false,
            updatedAt: nowIso,
          };
          dirty = true;
        }
      }

      if (dirty) {
        updatedSub.updatedAt = nowIso;
        await subRef.set(updatedSub, { merge: true });
      }

      // Continuous Multi-Device Tracking: daftarkan semua device yang digunakan akun trial ini!
      if (updatedSub.status === "trial" || updatedSub.trialBlocked !== true) {
        await recordDeviceToLedger(uid, emailHint);
      }

      const res = NextResponse.json({
        subscription: updatedSub,
        effectiveInstallId,
        trialBlocked: Boolean(updatedSub.trialBlocked),
        trialBlockReason: updatedSub.trialBlockReason || null,
        trialBlockedHintEmail: updatedSub.trialBlockedHintEmail || "",
      });
      attachDeviceCookie(res, effectiveInstallId);
      return res;
    }

    // =========================================================================
    // CASE 3: AKUN BARU — JALANKAN EVALUASI ANTI-TRIAL-ABUSE 5 LAPIS
    // =========================================================================
    const [installSnap, deviceSnap, emailSnap, phoneSnap, ipSnap] = await Promise.all([
      ledgerInstallRef.get(),
      ledgerDeviceRef ? ledgerDeviceRef.get() : Promise.resolve(null),
      ledgerEmailRef ? ledgerEmailRef.get() : Promise.resolve(null),
      ledgerPhoneRef ? ledgerPhoneRef.get() : Promise.resolve(null),
      ledgerIpRef ? ledgerIpRef.get() : Promise.resolve(null),
    ]);

    let riskScore = 0;
    let blockReason: TrialBlockReason | undefined;
    let hintEmail = "";
    const matchedSignals: string[] = [];

    if (emailInfo.isDisposable) {
      riskScore += 100;
      blockReason = blockReason || "disposable_email";
      matchedSignals.push("disposable_email");
    }

    if (installSnap.exists && installSnap.data()?.ownerUid !== uid) {
      const rec = installSnap.data() as LedgerRecord;
      riskScore += 100;
      blockReason = blockReason || "install_already_used";
      hintEmail = hintEmail || rec.emailHint || "";
      matchedSignals.push("install_cookie_or_idb");
    }

    if (emailSnap && emailSnap.exists && emailSnap.data()?.ownerUid !== uid) {
      const rec = emailSnap.data() as LedgerRecord;
      riskScore += 100;
      blockReason = blockReason || "email_alias_used";
      hintEmail = hintEmail || rec.emailHint || "";
      matchedSignals.push("canonical_email_alias");
    }

    if (phoneSnap && phoneSnap.exists && phoneSnap.data()?.ownerUid !== uid) {
      const rec = phoneSnap.data() as LedgerRecord;
      riskScore += 100;
      blockReason = blockReason || "phone_already_used";
      hintEmail = hintEmail || rec.emailHint || "";
      matchedSignals.push("whatsapp_phone_hash");
    }

    if (deviceSnap && deviceSnap.exists && deviceSnap.data()?.ownerUid !== uid) {
      const rec = deviceSnap.data() as LedgerRecord;
      riskScore += 85;
      blockReason = blockReason || "device_already_used";
      hintEmail = hintEmail || rec.emailHint || "";
      matchedSignals.push("hardware_fingerprint");
    }

    const ipDailyCount = ipSnap && ipSnap.exists ? Number(ipSnap.data()?.count || 0) : 0;
    if (ipDailyCount >= IP_DAILY_TRIAL_LIMIT) {
      riskScore += 45;
      if (!blockReason && riskScore >= 80) {
        blockReason = "ip_rate_limited";
      }
      matchedSignals.push(`ip_daily_limit_${ipDailyCount}`);
    }

    // Jika IP terlalu sering dipakai (>= 5 kali/hari), langsung blokir juga
    if (ipDailyCount >= 5) {
      riskScore += 55;
      blockReason = blockReason || "ip_rate_limited";
    }

    const isBlocked = riskScore >= 80;

    if (isBlocked) {
      const blockedSub: UserSubscription = {
        status: "expired",
        planId: "trial",
        planName: "Paket Basic (Trial Perangkat Sudah Terpakai)",
        industry: requestedIndustry || existingSub?.industry || (userData.industry as IndustryPack) || ("" as IndustryPack),
        tier: "basic",
        isTrial: false,
        trialStartedAt: nowIso,
        trialEndsAt: nowIso,
        currentPeriodStart: nowIso,
        currentPeriodEnd: nowIso,
        trialEvaluated: true,
        trialBlocked: true,
        trialBlockReason: blockReason || "device_already_used",
        trialBlockedHintEmail: hintEmail,
        trialRiskScore: riskScore,
        updatedAt: nowIso,
      };

      await Promise.all([
        subRef.set(blockedSub, { merge: true }),
        db.collection("trial_abuse_logs").add({
          uid,
          emailHint,
          matchedHintEmail: hintEmail,
          riskScore,
          reason: blockReason || "device_already_used",
          signals: matchedSignals,
          deviceLabel,
          createdAt: nowIso,
        }),
      ]);

      const res = NextResponse.json({
        subscription: blockedSub,
        effectiveInstallId,
        trialBlocked: true,
        trialBlockReason: blockedSub.trialBlockReason,
        trialBlockedHintEmail: hintEmail,
      });
      attachDeviceCookie(res, effectiveInstallId);
      return res;
    }

    // =========================================================================
    // LOLOS VERIFIKASI -> AKTIFKAN TRIAL 30 HARI & KUNCI SEMUA SINYAL KE LEDGER
    // =========================================================================
    const baseStartDate =
      typeof userData.createdAt === "string" && !Number.isNaN(Date.parse(userData.createdAt))
        ? new Date(userData.createdAt)
        : now;
    const trialEnds = new Date(baseStartDate.getTime() + 30 * 24 * 60 * 60 * 1000);
    const alreadyExpired = Date.now() > trialEnds.getTime();

    const grantedSub: UserSubscription = {
      status: alreadyExpired ? "expired" : "trial",
      planId: "trial",
      planName: alreadyExpired
        ? "Masa Trial 30 Hari Berakhir"
        : "Trial Gratis (30 Hari) + Akses HPP",
      industry:
        requestedIndustry ||
        existingSub?.industry ||
        (userData.industry as IndustryPack) ||
        ("" as IndustryPack),
      tier: alreadyExpired ? "basic" : "pro",
      isTrial: !alreadyExpired,
      trialStartedAt: baseStartDate.toISOString(),
      trialEndsAt: trialEnds.toISOString(),
      currentPeriodStart: baseStartDate.toISOString(),
      currentPeriodEnd: trialEnds.toISOString(),
      trialEvaluated: true,
      trialBlocked: false,
      trialRiskScore: riskScore,
      updatedAt: nowIso,
    };

    const ledgerTasks: Promise<any>[] = [
      subRef.set(grantedSub, { merge: true }),
      recordDeviceToLedger(uid, emailHint),
    ];

    if (ledgerIpRef) {
      ledgerTasks.push(
        ledgerIpRef.set(
          {
            count: FieldValue.increment(1),
            lastSeenAt: nowIso,
            date: getTodayUtcDateKey(),
          },
          { merge: true }
        )
      );
    }

    await Promise.all(ledgerTasks);

    const res = NextResponse.json({
      subscription: grantedSub,
      effectiveInstallId,
      trialBlocked: false,
    });
    attachDeviceCookie(res, effectiveInstallId);
    return res;
  } catch (error: any) {
    console.error("[/api/trial/evaluate] Error:", error);
    return NextResponse.json(
      { error: error?.message || "Gagal mengevaluasi status trial." },
      { status: 500 }
    );
  }
}
