import { NextResponse } from "next/server";
import crypto from "crypto";
import { getAdminDb, verifyRequestAuth } from "@/lib/firebaseAdmin";
import {
  hashLedgerKey,
  maskEmailForHint,
  readCookieValue,
} from "@/lib/trialAntiFraud";

const DEVICE_COOKIE_NAME = "__pos_did";
const DEVICE_COOKIE_MAX_AGE = 60 * 60 * 24 * 730; // 2 tahun

/**
 * POST /api/trial/register-device
 *
 * Continuous Multi-Device Trial Tracking:
 * Dipanggil secara senyap saat Owner ATAU Kasir Anonim (login via Kode Toko & PIN di HP/Tablet lain)
 * menggunakan toko yang sedang berstatus `trial`.
 *
 * Tujuannya: mendaftarkan SEMUA perangkat (HP Owner, Tablet Kasir 1, Tablet Kasir 2, Laptop)
 * ke `trial_ledger_devices` & `trial_ledger_installs` + memasang HttpOnly cookie `__pos_did`,
 * sehingga setelah masa trial berakhir tidak ada satu pun perangkat tersebut yang bisa
 * dipakai membuat akun Gmail baru untuk mengulang Trial 30 Hari.
 */
export async function POST(request: Request) {
  try {
    const decoded = await verifyRequestAuth(request);
    if (!decoded || !decoded.uid) {
      return NextResponse.json({ registered: false }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const storeOwnerUid =
      typeof body.storeOwnerUid === "string" && body.storeOwnerUid.trim()
        ? body.storeOwnerUid.trim()
        : decoded.uid;

    const cookieInstallId = readCookieValue(request, DEVICE_COOKIE_NAME);
    const bodyInstallId = typeof body.installId === "string" ? body.installId.trim().slice(0, 128) : "";
    const effectiveInstallId = cookieInstallId || bodyInstallId || crypto.randomUUID();

    const rawDeviceHash =
      typeof body.deviceHash === "string" && body.deviceHash.trim().length >= 16
        ? body.deviceHash.trim().slice(0, 128)
        : "";
    const deviceLabel =
      typeof body.deviceLabel === "string" ? body.deviceLabel.trim().slice(0, 100) : "Cashier Device";
    const role = typeof body.role === "string" ? body.role : "cashier";

    const db = getAdminDb();
    const ownerRef = db.collection("users").doc(storeOwnerUid);
    const subRef = ownerRef.collection("subscription").doc("current");

    const [ownerSnap, subSnap] = await Promise.all([ownerRef.get(), subRef.get()]);
    if (!subSnap.exists) {
      const res = NextResponse.json({ registered: false, effectiveInstallId });
      res.cookies.set(DEVICE_COOKIE_NAME, effectiveInstallId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: DEVICE_COOKIE_MAX_AGE,
        path: "/",
      });
      return res;
    }

    const subData = subSnap.data() || {};
    const isTrialOrBlockedTrial =
      subData.status === "trial" || subData.planId === "trial";

    if (isTrialOrBlockedTrial) {
      const nowIso = new Date().toISOString();
      const ownerEmail = String(ownerSnap.data()?.email || "");
      const emailHint = maskEmailForHint(ownerEmail);

      const installKey = hashLedgerKey("install", effectiveInstallId);
      const installRef = db.collection("trial_ledger_installs").doc(installKey);

      const tasks: Promise<any>[] = [
        installRef.get().then((s) => {
          if (!s.exists) {
            return installRef.set({
              ownerUid: storeOwnerUid,
              emailHint,
              deviceLabel,
              role,
              createdAt: nowIso,
              lastSeenAt: nowIso,
            });
          }
          if (s.data()?.ownerUid === storeOwnerUid) {
            return installRef.set({ lastSeenAt: nowIso, deviceLabel }, { merge: true });
          }
        }),
      ];

      if (rawDeviceHash) {
        const deviceKey = hashLedgerKey("device", rawDeviceHash);
        const deviceRef = db.collection("trial_ledger_devices").doc(deviceKey);
        tasks.push(
          deviceRef.get().then((s) => {
            if (!s.exists) {
              return deviceRef.set({
                ownerUid: storeOwnerUid,
                emailHint,
                deviceLabel,
                role,
                createdAt: nowIso,
                lastSeenAt: nowIso,
              });
            }
            if (s.data()?.ownerUid === storeOwnerUid) {
              return deviceRef.set({ lastSeenAt: nowIso, deviceLabel }, { merge: true });
            }
          })
        );
      }

      await Promise.all(tasks);
    }

    const res = NextResponse.json({
      registered: isTrialOrBlockedTrial,
      effectiveInstallId,
    });
    res.cookies.set(DEVICE_COOKIE_NAME, effectiveInstallId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: DEVICE_COOKIE_MAX_AGE,
      path: "/",
    });
    return res;
  } catch (error: any) {
    console.warn("[/api/trial/register-device] Warning:", error?.message || error);
    return NextResponse.json({ registered: false }, { status: 200 });
  }
}
