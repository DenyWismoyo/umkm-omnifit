import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { z } from "zod";
import { verifyRequestAuth } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";

// Hanya izinkan model irit Flash Lite >= 3.5 (terkunci juga di level kuota GCP omnifit-system)
const ALLOWED_MODEL_ID = "gemini-3.5-flash-lite";
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${ALLOWED_MODEL_ID}:generateContent`;

const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB
const MAX_TEXT_CHARS = 28_000;
const MAX_EXTRACTED_ITEMS = 80;

// In-memory rate limiter per session/IP (melindungi kuota API dari spam)
const RATE_COOLDOWN_MS = 4_000;
const RATE_WINDOW_MS = 60 * 60 * 1000; // 1 jam
const RATE_MAX_PER_WINDOW = 35;

interface RateEntry {
  lastRequestAt: number;
  windowStart: number;
  count: number;
}
const rateLimitMap = new Map<string, RateEntry>();

function checkRateLimit(key: string): { allowed: boolean; retryAfterSec?: number; message?: string } {
  const now = Date.now();
  const entry = rateLimitMap.get(key);

  if (!entry) {
    rateLimitMap.set(key, { lastRequestAt: now, windowStart: now, count: 1 });
    return { allowed: true };
  }

  if (now - entry.lastRequestAt < RATE_COOLDOWN_MS) {
    const waitSec = Math.ceil((RATE_COOLDOWN_MS - (now - entry.lastRequestAt)) / 1000);
    return {
      allowed: false,
      retryAfterSec: waitSec,
      message: `Tunggu ${waitSec} detik sebelum memindai file berikutnya.`,
    };
  }

  if (now - entry.windowStart > RATE_WINDOW_MS) {
    entry.windowStart = now;
    entry.count = 1;
    entry.lastRequestAt = now;
    return { allowed: true };
  }

  if (entry.count >= RATE_MAX_PER_WINDOW) {
    const waitMin = Math.ceil((RATE_WINDOW_MS - (now - entry.windowStart)) / 60000);
    return {
      allowed: false,
      retryAfterSec: waitMin * 60,
      message: `Batas penggunaan AI sementara tercapai (${RATE_MAX_PER_WINDOW}x/jam). Coba lagi dalam ${waitMin} menit.`,
    };
  }

  entry.count += 1;
  entry.lastRequestAt = now;
  return { allowed: true };
}

function parseLooseNumber(val: unknown, fallback = 0): number {
  if (typeof val === "number" && Number.isFinite(val)) {
    return Math.max(0, Math.round(val));
  }
  if (typeof val === "string") {
    const cleaned = val.trim().replace(/rp\.?/gi, "").replace(/\s+/g, "");
    if (!cleaned) return fallback;
    // Tangani format Rupiah "15.000" atau "15,000"
    const normalized = cleaned.replace(/[.,](?=\d{3}(?:\D|$))/g, "").replace(",", ".");
    const parsed = Number(normalized.replace(/[^0-9.-]/g, ""));
    if (Number.isFinite(parsed)) return Math.max(0, Math.round(parsed));
  }
  return fallback;
}

function roundToFriendlyRupiah(amount: number): number {
  if (amount <= 0) return 0;
  if (amount < 1000) return Math.ceil(amount / 100) * 100;
  return Math.ceil(amount / 500) * 500;
}

const RawItemSchema = z.object({
  name: z.string().min(1),
  sku: z.string().optional().nullable(),
  barcode: z.string().optional().nullable(),
  categoryName: z.string().optional().nullable(),
  costPrice: z.union([z.number(), z.string()]).optional().nullable(),
  sellingPrice: z.union([z.number(), z.string()]).optional().nullable(),
  stock: z.union([z.number(), z.string()]).optional().nullable(),
  minStockAlert: z.union([z.number(), z.string()]).optional().nullable(),
  unit: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
});

const GeminiResponseSchema = z.object({
  items: z.array(RawItemSchema).default([]),
  summary: z.string().optional().nullable(),
});

interface StoreCategoryInput {
  id: string;
  name: string;
}

function parseExcelBufferToText(buffer: Buffer): string {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const sheetNames = workbook.SheetNames.slice(0, 3);
  const parts: string[] = [];

  for (const sheetName of sheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const csv = XLSX.utils.sheet_to_csv(sheet, { blankrows: false });
    if (csv.trim()) {
      parts.push(`--- SHEET: ${sheetName} ---\n${csv.trim()}`);
    }
  }

  return parts.join("\n\n").slice(0, MAX_TEXT_CHARS);
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    return fenceMatch[1].trim();
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export async function POST(request: NextRequest) {
  try {
    // 1. Verifikasi kriptografis Firebase Session Cookie / ID Token
    const authUser = await verifyRequestAuth(request);
    if (!authUser || authUser.firebase?.sign_in_provider === "anonymous") {
      return NextResponse.json(
        { error: "Sesi login tidak valid atau kedaluwarsa. Silakan login kembali." },
        { status: 401 }
      );
    }

    // 2. Cek ketersediaan API key server-side
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY belum dikonfigurasi di server." },
        { status: 500 }
      );
    }

    // 3. Rate limit per pengguna terverifikasi (UID)
    const rateKey = authUser.uid;
    const rateCheck = checkRateLimit(rateKey);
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

    // 4. Parse multipart/form-data
    const formData = await request.formData();
    const file = formData.get("file");
    const rawTextInput = String(formData.get("rawText") || "").trim();
    const docMode = String(formData.get("docMode") || "menu") === "supplier" ? "supplier" : "menu";
    const marginPctRaw = Number(formData.get("marginPct"));
    const marginPct = Number.isFinite(marginPctRaw) ? Math.min(500, Math.max(0, marginPctRaw)) : 30;

    let storeCategories: StoreCategoryInput[] = [];
    const categoriesRaw = formData.get("categories");
    if (typeof categoriesRaw === "string" && categoriesRaw.trim()) {
      try {
        const parsed = JSON.parse(categoriesRaw);
        if (Array.isArray(parsed)) {
          storeCategories = parsed
            .filter((c) => c && typeof c.id === "string" && typeof c.name === "string")
            .slice(0, 50);
        }
      } catch {
        // Abaikan jika JSON kategori tidak valid
      }
    }

    const uploadedFile = file instanceof File && file.size > 0 ? file : null;
    if (!uploadedFile && !rawTextInput) {
      return NextResponse.json(
        { error: "Unggah file (Foto, PDF, Excel, CSV, TXT) atau tempel teks daftar produk terlebih dahulu." },
        { status: 400 }
      );
    }

    // 5. Bangun parts untuk Gemini API
    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    let extractedFileText = "";
    let sourceLabel = "Teks / Daftar Manual";

    if (uploadedFile) {
      if (uploadedFile.size > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json(
          { error: "Ukuran file terlalu besar. Maksimal 8 MB per file." },
          { status: 400 }
        );
      }

      const fileName = uploadedFile.name || "dokumen";
      const ext = fileName.split(".").pop()?.toLowerCase() || "";
      const mimeType = (uploadedFile.type || "").toLowerCase();
      const buffer = Buffer.from(await uploadedFile.arrayBuffer());
      sourceLabel = fileName;

      const isImage =
        mimeType.startsWith("image/") ||
        ["jpg", "jpeg", "png", "webp", "heic", "heif"].includes(ext);
      const isPdf = mimeType === "application/pdf" || ext === "pdf";
      const isExcel =
        mimeType.includes("spreadsheet") ||
        mimeType.includes("excel") ||
        ["xlsx", "xls"].includes(ext);
      const isText =
        mimeType.startsWith("text/") ||
        mimeType === "application/json" ||
        ["csv", "tsv", "txt", "json"].includes(ext);

      if (isImage || isPdf) {
        const safeMime = isPdf
          ? "application/pdf"
          : mimeType.startsWith("image/")
          ? mimeType
          : ext === "png"
          ? "image/png"
          : ext === "webp"
          ? "image/webp"
          : "image/jpeg";

        parts.push({
          inlineData: {
            mimeType: safeMime,
            data: buffer.toString("base64"),
          },
        });
      } else if (isExcel) {
        try {
          extractedFileText = parseExcelBufferToText(buffer);
          if (!extractedFileText.trim()) {
            return NextResponse.json(
              { error: "File Excel kosong atau tidak memiliki data yang bisa dibaca." },
              { status: 400 }
            );
          }
        } catch {
          return NextResponse.json(
            { error: "Gagal membaca file Excel. Pastikan format .xlsx atau .xls valid." },
            { status: 400 }
          );
        }
      } else if (isText) {
        extractedFileText = buffer.toString("utf-8").slice(0, MAX_TEXT_CHARS).trim();
        if (!extractedFileText) {
          return NextResponse.json(
            { error: "File teks/CSV kosong." },
            { status: 400 }
          );
        }
      } else {
        return NextResponse.json(
          {
            error:
              "Format file belum didukung. Gunakan Foto (JPG/PNG/WebP), PDF, Excel (.xlsx/.xls), CSV, atau TXT.",
          },
          { status: 400 }
        );
      }
    }

    const categoryNamesList =
      storeCategories.length > 0
        ? storeCategories.map((c) => `"${c.name}"`).join(", ")
        : '"Makanan", "Minuman", "Snack & Cemilan", "Sembako", "Jasa / Layanan", "Lain-lain"';

    const modeGuidance =
      docMode === "supplier"
        ? `MODE DOKUMEN: NOTA KULAKAN / DAFTAR HARGA SUPPLIER.
- Harga per item pada dokumen dianggap sebagai "costPrice" (harga modal / beli per unit).
- Jika di dokumen ada harga total baris dan qty (misal: 2 dus x 24.000 = 48.000), hitung harga per satuan unit untuk "costPrice" dan masukkan qty sebagai "stock".
- Jika "sellingPrice" (harga jual) tidak tertulis di dokumen, sarankan "sellingPrice" dengan margin sekitar ${marginPct}% dari costPrice (dibulatkan wajar ke kelipatan 500 Rupiah).`
        : `MODE DOKUMEN: DAFTAR MENU / KATALOG HARGA JUAL.
- Harga pada dokumen dianggap sebagai "sellingPrice" (harga jual ke pelanggan).
- Jika harga modal / HPP tertulis di dokumen (misal pada file Excel/CSV), isi "costPrice" sesuai dokumen. Jika tidak tertulis, isi "costPrice": 0.
- Jika stok tertulis di dokumen, isi "stock" sesuai angka tersebut; jika tidak tertulis, isi "stock": 10.`;

    const promptText = `Kamu adalah asisten ekstraksi data katalog produk untuk aplikasi kasir UMKM Indonesia (POS UMKM Pro).
Tugasmu: ekstrak seluruh item produk/menu/barang dagangan yang valid dari dokumen/teks berikut ke dalam JSON terstruktur.

${modeGuidance}

ATURAN KETAT:
1. Keluarkan HANYA JSON valid dengan struktur persis:
{
  "summary": "Ringkasan singkat hasil baca dalam Bahasa Indonesia (1 kalimat)",
  "items": [
    {
      "name": "Nama produk rapi & jelas (wajib)",
      "sku": "Kode SKU jika ada, atau string kosong",
      "barcode": "Barcode jika ada, atau string kosong",
      "categoryName": "Pilih yang paling cocok dari daftar kategori toko: [${categoryNamesList}]",
      "costPrice": 0,
      "sellingPrice": 15000,
      "stock": 10,
      "minStockAlert": 5,
      "unit": "Pcs / Porsi / Cup / Botol / Kg / Pack / Sachet / Dus / Layanan",
      "description": "Keterangan singkat / varian jika relevan, atau string kosong"
    }
  ]
}
2. Semua harga dalam Rupiah berupa angka bulat (integer >= 0). Contoh: "15k" atau "15rb" = 15000, "12.500" = 12500.
3. Abaikan baris header tabel, subtotal, pajak, ongkir, diskon total, nomor telepon, alamat toko, atau catatan kaki nota.
4. Jika satu menu punya beberapa ukuran/varian dengan harga berbeda (misal Regular 15k, Large 20k), pisahkan menjadi item terpisah seperti "Es Kopi Susu (Regular)" dan "Es Kopi Susu (Large)".
5. Maksimal ekstrak ${MAX_EXTRACTED_ITEMS} item paling relevan. Jangan mengarang produk yang tidak ada di sumber.`;

    let combinedUserText = promptText;
    if (extractedFileText) {
      combinedUserText += `\n\n=== ISI FILE (${sourceLabel}) ===\n${extractedFileText}`;
    }
    if (rawTextInput) {
      combinedUserText += `\n\n=== TEKS / CATATAN TAMBAHAN ===\n${rawTextInput.slice(0, MAX_TEXT_CHARS)}`;
    }

    parts.push({ text: combinedUserText });

    // 6. Panggil Gemini API (strictly gemini-3.5-flash-lite)
    const geminiResponse = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts,
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 8192,
          responseMimeType: "application/json",
        },
      }),
    });

    const geminiJson = await geminiResponse.json().catch(() => null);

    if (!geminiResponse.ok) {
      const apiErrMsg = geminiJson?.error?.message || `HTTP ${geminiResponse.status}`;
      console.error("Gemini API error:", geminiResponse.status, apiErrMsg);

      if (geminiResponse.status === 429) {
        return NextResponse.json(
          { error: "Kuota AI sedang penuh sesaat. Tunggu beberapa detik lalu coba lagi." },
          { status: 429 }
        );
      }
      if (geminiResponse.status === 400) {
        return NextResponse.json(
          { error: "File tidak dapat diproses oleh AI. Pastikan gambar jelas atau file tidak rusak." },
          { status: 400 }
        );
      }
      return NextResponse.json(
        { error: "Layanan AI gagal memproses dokumen. Silakan coba lagi." },
        { status: 502 }
      );
    }

    const candidateText: string =
      geminiJson?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text || "")
        .join("") || "";

    if (!candidateText.trim()) {
      return NextResponse.json(
        { error: "AI tidak menemukan teks atau daftar produk yang dapat dibaca pada sumber ini." },
        { status: 422 }
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(extractJsonText(candidateText));
    } catch {
      console.error("Failed parsing Gemini JSON:", candidateText.slice(0, 300));
      return NextResponse.json(
        { error: "Format hasil pembacaan AI tidak valid. Coba ulangi dengan file yang lebih jelas." },
        { status: 422 }
      );
    }

    const validated = GeminiResponseSchema.safeParse(parsedJson);
    if (!validated.success) {
      return NextResponse.json(
        { error: "Struktur data produk dari AI tidak sesuai. Silakan coba lagi." },
        { status: 422 }
      );
    }

    // 7. Normalisasi & cocokkan kategori toko
    const categoryLookup = new Map<string, StoreCategoryInput>();
    for (const cat of storeCategories) {
      categoryLookup.set(cat.name.trim().toLowerCase(), cat);
    }

    const normalizedItems = validated.data.items
      .slice(0, MAX_EXTRACTED_ITEMS)
      .map((item) => {
        const name = item.name.trim().slice(0, 120);
        let costPrice = parseLooseNumber(item.costPrice, 0);
        let sellingPrice = parseLooseNumber(item.sellingPrice, 0);

        if (docMode === "supplier" && costPrice > 0 && sellingPrice === 0) {
          sellingPrice = roundToFriendlyRupiah(costPrice * (1 + marginPct / 100));
        }

        const stock = parseLooseNumber(item.stock, 10);
        const minStockAlert = parseLooseNumber(item.minStockAlert, 5);
        const unit = (item.unit || "Pcs").trim().slice(0, 24) || "Pcs";

        const rawCatName = (item.categoryName || "").trim();
        let matchedCat = categoryLookup.get(rawCatName.toLowerCase());
        if (!matchedCat && rawCatName) {
          for (const cat of storeCategories) {
            const cLower = cat.name.toLowerCase();
            const rLower = rawCatName.toLowerCase();
            if (cLower.includes(rLower) || rLower.includes(cLower)) {
              matchedCat = cat;
              break;
            }
          }
        }

        return {
          name,
          sku: (item.sku || "").trim().slice(0, 40),
          barcode: (item.barcode || "").trim().slice(0, 40),
          categoryId: matchedCat?.id || "",
          categoryName: matchedCat?.name || rawCatName || "",
          costPrice,
          sellingPrice,
          stock,
          minStockAlert,
          unit,
          description: (item.description || "").trim().slice(0, 240),
        };
      })
      .filter((item) => item.name.length > 0);

    return NextResponse.json({
      success: true,
      model: ALLOWED_MODEL_ID,
      source: sourceLabel,
      summary:
        validated.data.summary?.trim() ||
        `Berhasil mengekstrak ${normalizedItems.length} produk dari ${sourceLabel}.`,
      items: normalizedItems,
    });
  } catch (error: unknown) {
    console.error("AI Extract Products API Error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan server saat mengekstrak produk." },
      { status: 500 }
    );
  }
}
