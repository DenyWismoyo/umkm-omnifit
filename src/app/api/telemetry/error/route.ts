import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, verifyRequestAuth } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";

/**
 * Endpoint telemetri error terstruktur (Cloud Logging JSON + Firestore `error_telemetry`).
 * Membatasi ukuran payload agar tahan terhadap spam log.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const authUser = await verifyRequestAuth(request).catch(() => null);
    const entry = {
      severity: "ERROR",
      event: "client_runtime_error",
      source: String(body.source || "runtime").slice(0, 40),
      message: String(body.message || "Unknown error").slice(0, 500),
      digest: String(body.digest || "").slice(0, 120),
      pathname: String(body.pathname || "").slice(0, 200),
      userAgent: String(body.userAgent || "").slice(0, 250),
      uid: authUser?.uid || "anonymous",
      createdAt: new Date().toISOString(),
    };

    // Structured JSON log -> otomatis terindeks oleh Google Cloud Logging di App Hosting
    console.error(JSON.stringify(entry));

    // Simpan ke koleksi Admin-SDK-only `error_telemetry` (non-blocking)
    await getAdminDb()
      .collection("error_telemetry")
      .add(entry)
      .catch(() => {});

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
