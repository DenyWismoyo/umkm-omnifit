import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyRequestAuth } from "@/lib/firebaseAdmin";
import { checkDistributedRateLimit } from "@/lib/distributedRateLimit";

export const runtime = "nodejs";

const ALLOWED_MODEL_ID = "gemini-3.5-flash-lite";
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${ALLOWED_MODEL_ID}:generateContent`;
const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024;

const EXPENSE_CATEGORIES = [
  "Bahan Baku / Kulakan",
  "Operasional",
  "Gaji Karyawan",
  "Sewa Tempat",
  "Listrik & Air",
  "Kemasan & Plastik",
  "Marketing / Iklan",
  "Lainnya",
];

const ScanReceiptSchema = z.object({
  merchantName: z.string().optional().nullable(),
  description: z.string().min(1),
  amount: z.union([z.number(), z.string()]),
  category: z.string().optional().nullable(),
  date: z.string().optional().nullable(),
  paymentMethod: z.string().optional().nullable(),
  items: z
    .array(
      z.object({
        name: z.string(),
        qty: z.union([z.number(), z.string()]).optional().nullable(),
        totalPrice: z.union([z.number(), z.string()]).optional().nullable(),
      })
    )
    .optional()
    .default([]),
});

function parseRupiah(val: unknown): number {
  if (typeof val === "number" && Number.isFinite(val)) return Math.max(0, Math.round(val));
  if (typeof val === "string") {
    const cleaned = val.trim().replace(/rp\.?/gi, "").replace(/\s+/g, "");
    const normalized = cleaned.replace(/[.,](?=\d{3}(?:\D|$))/g, "").replace(",", ".");
    const num = Number(normalized.replace(/[^0-9.-]/g, ""));
    if (Number.isFinite(num)) return Math.max(0, Math.round(num));
  }
  return 0;
}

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
      bucket: "ai_scan_expense",
      identifier: authUser.uid,
      cooldownMs: 4_000,
      windowMs: 60 * 60 * 1000,
      maxPerWindow: 40,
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
      return NextResponse.json({ error: "GEMINI_API_KEY belum tersedia di server." }, { status: 500 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const rawText = String(formData.get("rawText") || "").trim();
    const uploadedFile = file instanceof File && file.size > 0 ? file : null;

    if (!uploadedFile && !rawText) {
      return NextResponse.json(
        { error: "Unggah foto/PDF nota belanja atau tempel rincian belanja terlebih dahulu." },
        { status: 400 }
      );
    }

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

    if (uploadedFile) {
      if (uploadedFile.size > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json({ error: "Ukuran file maksimal 8 MB." }, { status: 400 });
      }
      const buffer = Buffer.from(await uploadedFile.arrayBuffer());
      const mimeType = uploadedFile.type || "image/jpeg";
      const ext = uploadedFile.name.split(".").pop()?.toLowerCase() || "";
      const safeMime =
        mimeType === "application/pdf" || ext === "pdf"
          ? "application/pdf"
          : mimeType.startsWith("image/")
          ? mimeType
          : "image/jpeg";

      parts.push({
        inlineData: {
          mimeType: safeMime,
          data: buffer.toString("base64"),
        },
      });
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const prompt = `Kamu adalah asisten akuntansi UMKM Indonesia. Baca nota belanja/kwitansi/tagihan ini dan ekstrak ke JSON valid persis:
{
  "merchantName": "Nama toko/supplier jika ada",
  "description": "Ringkasan singkat belanja (contoh: Belanja Bahan Baku di Indogrosir: Susu, Gula, Cup)",
  "amount": 125000,
  "category": "Pilih satu dari: ${EXPENSE_CATEGORIES.join(", ")}",
  "date": "YYYY-MM-DD (gunakan ${todayStr} jika tanggal tidak terbaca)",
  "paymentMethod": "cash atau transfer atau qris",
  "items": [
    { "name": "Nama barang", "qty": 2, "totalPrice": 35000 }
  ]
}
Semua nominal wajib integer Rupiah tanpa titik/simbol. Keluarkan HANYA JSON valid.${
      rawText ? `\n\nTeks nota:\n${rawText.slice(0, 12000)}` : ""
    }`;

    parts.push({ text: prompt });

    const res = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 2048,
          responseMimeType: "application/json",
        },
      }),
    });

    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return NextResponse.json(
        { error: "AI gagal membaca nota belanja. Pastikan gambar jelas." },
        { status: res.status === 429 ? 429 : 502 }
      );
    }

    const text =
      json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") ||
      "";
    const parsed = ScanReceiptSchema.safeParse(JSON.parse(extractJson(text)));
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Struktur hasil baca nota tidak valid. Coba foto ulang lebih jelas." },
        { status: 422 }
      );
    }

    const d = parsed.data;
    const validDate =
      d.date && /^\d{4}-\d{2}-\d{2}$/.test(d.date.trim()) ? d.date.trim() : todayStr;
    const matchedCat =
      EXPENSE_CATEGORIES.find(
        (c) => c.toLowerCase() === (d.category || "").trim().toLowerCase()
      ) || "Bahan Baku / Kulakan";
    const pm = (d.paymentMethod || "cash").toLowerCase();
    const safePm = pm.includes("qris") ? "qris" : pm.includes("transfer") ? "transfer" : "cash";

    return NextResponse.json({
      success: true,
      model: ALLOWED_MODEL_ID,
      expense: {
        merchantName: (d.merchantName || "").trim(),
        description: d.description.trim().slice(0, 200),
        amount: parseRupiah(d.amount),
        category: matchedCat,
        date: validDate,
        paymentMethod: safePm,
        items: (d.items || []).slice(0, 30).map((it) => ({
          name: it.name.trim(),
          qty: Number(it.qty) || 1,
          totalPrice: parseRupiah(it.totalPrice),
        })),
      },
    });
  } catch (err) {
    console.error("AI Scan Expense Error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memindai nota belanja." },
      { status: 500 }
    );
  }
}
