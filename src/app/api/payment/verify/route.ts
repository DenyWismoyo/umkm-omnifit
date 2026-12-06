import { NextResponse } from "next/server";

/**
 * GET /api/payment/verify?mayarId=...&transactionId=...
 * Memverifikasi status transaksi secara langsung ke server Mayar (Anti-Bypass).
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const mayarId = searchParams.get("mayarId") || "";
    const transactionId = searchParams.get("transactionId") || "";

    const mayarApiKey = process.env.MAYAR_API_KEY;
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

    // 1. Jika mayarId tersedia, cek langsung detail payment di Mayar API
    if (mayarId) {
      const res = await fetch(
        `https://api.mayar.id/hl/v1/payment/${encodeURIComponent(mayarId)}`,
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
        const isPaid = ["PAID", "SUCCESS", "SETTLED", "COMPLETED"].includes(statusStr);

        return NextResponse.json({
          paid: isPaid,
          status: statusStr || "PENDING",
          mayarId,
          transactionId,
          amount: Number(data?.amount || 0),
        });
      }
    }

    // 2. Fallback: cek riwayat transaksi terbaru di Mayar dan cocokkan referenceId / description
    const listRes = await fetch("https://api.mayar.id/hl/v1/transactions?page=1&pageSize=25", {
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
        const desc = String(row?.description || row?.productName || "");
        return (
          (mayarId && row?.id === mayarId) ||
          (transactionId && (ref === transactionId || desc.includes(transactionId)))
        );
      });

      if (matched) {
        const statusStr = String(
          matched?.status || matched?.transactionStatus || ""
        ).toUpperCase();
        const isPaid = ["PAID", "SUCCESS", "SETTLED", "COMPLETED"].includes(statusStr);
        return NextResponse.json({
          paid: isPaid,
          status: statusStr || "PENDING",
          mayarId: matched?.id || mayarId,
          transactionId,
          amount: Number(matched?.amount || 0),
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
