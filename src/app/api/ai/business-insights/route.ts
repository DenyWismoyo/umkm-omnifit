import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyRequestAuth } from "@/lib/firebaseAdmin";
import { checkDistributedRateLimit } from "@/lib/distributedRateLimit";

export const runtime = "nodejs";

const ALLOWED_MODEL_ID = "gemini-3.5-flash-lite";
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${ALLOWED_MODEL_ID}:generateContent`;

const InsightsResponseSchema = z.object({
  headline: z.string(),
  healthScore: z.number().min(0).max(100),
  highlights: z.array(z.string()).default([]),
  warnings: z.array(z.string()).default([]),
  actionPlan: z.array(z.string()).default([]),
});

function extractJson(raw: string): string {
  const trimmed = raw.trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) return fence[1].trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start !== -1 && end > start) return trimmed.slice(start, end + 1);
  return trimmed;
}

export async function POST(request: NextRequest) {
  try {
    const authUser = await verifyRequestAuth(request);
    if (!authUser || authUser.firebase?.sign_in_provider === "anonymous") {
      return NextResponse.json({ error: "Sesi login tidak valid atau kedaluwarsa." }, { status: 401 });
    }

    const rateCheck = await checkDistributedRateLimit({
      bucket: "ai_insights",
      identifier: authUser.uid,
      cooldownMs: 5_000,
      windowMs: 60 * 60 * 1000,
      maxPerWindow: 25,
    });
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: rateCheck.message },
        {
          status: 429,
          headers: rateCheck.retryAfterSec
            ? { "Retry-After": String(rateCheck.retryAfterSec) }
            : undefined,
        }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "GEMINI_API_KEY belum dikonfigurasi." }, { status: 500 });
    }

    const body = await request.json();

    const prompt = `Kamu adalah konsultan bisnis & keuangan UMKM Indonesia yang tajam, praktis, dan to-the-point.
Analisa ringkasan performa toko berikut dan berikan rekomendasi nyata (bukan teori umum) dalam Bahasa Indonesia:

DATA TOKO:
${JSON.stringify(body, null, 2).slice(0, 12000)}

Keluarkan HANYA JSON valid dengan struktur persis:
{
  "headline": "1 kalimat ringkasan kondisi bisnis saat ini",
  "healthScore": 78,
  "highlights": ["3 poin pencapaian/kekuatan utama dengan angka nyata"],
  "warnings": ["2-3 poin risiko/kebocoran margin/dead stock yang perlu diwaspadai"],
  "actionPlan": ["3-4 langkah konkret yang bisa langsung dilakukan minggu ini untuk menaikkan profit"]
}`;

    const res = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.25,
          maxOutputTokens: 2048,
          responseMimeType: "application/json",
        },
      }),
    });

    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return NextResponse.json(
        { error: "Layanan AI Analis sedang sibuk. Coba lagi sebentar." },
        { status: res.status === 429 ? 429 : 502 }
      );
    }

    const text =
      json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") ||
      "";
    const parsed = InsightsResponseSchema.safeParse(JSON.parse(extractJson(text)));
    if (!parsed.success) {
      return NextResponse.json({ error: "Gagal memformat analisa AI." }, { status: 422 });
    }

    return NextResponse.json({
      success: true,
      model: ALLOWED_MODEL_ID,
      insights: parsed.data,
    });
  } catch (err) {
    console.error("AI Business Insights Error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menganalisa laporan bisnis." },
      { status: 500 }
    );
  }
}
