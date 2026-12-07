"use client";

import { ShopProfile, Transaction } from "@/types";
import { formatRupiah } from "@/lib/utils";
import { getEffectivePosConfig } from "@/lib/posConfig";

function escapeHtml(text: string): string {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildSingleReceiptMarkup(
  transaction: Transaction,
  shopProfile: ShopProfile | null,
  copyIndex: number,
  totalCopies: number
): string {
  const cfg = getEffectivePosConfig(shopProfile);
  const isCancelled = transaction.status === "cancelled";
  const dateObj = new Date(transaction.date);
  const dateStr = dateObj.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const timeStr = dateObj.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const socialText = [shopProfile?.instagram, shopProfile?.tiktok]
    .filter(Boolean)
    .join(" • ");

  const itemsHtml = transaction.items
    .map((item) => {
      const name = escapeHtml(
        item.variantName ? `${item.productName} (${item.variantName})` : item.productName
      );
      const mods =
        item.modifiers && item.modifiers.length > 0
          ? `<div class="muted">+ ${escapeHtml(item.modifiers.map((m) => m.name).join(", "))}</div>`
          : "";
      const discNote =
        item.discount > 0 ? ` (disc ${escapeHtml(formatRupiah(item.discount))})` : "";

      return `
        <div class="item">
          <div class="item-name">${name}</div>
          ${mods}
          <div class="row">
            <span>${item.quantity} x ${escapeHtml(formatRupiah(item.sellingPrice))}${discNote}</span>
            <span class="bold">${escapeHtml(formatRupiah(item.subtotal))}</span>
          </div>
        </div>
      `;
    })
    .join("");

  const logoHtml =
    cfg.receiptShowLogo && shopProfile?.logoUrl
      ? `<img class="logo" src="${escapeHtml(shopProfile.logoUrl)}" alt="Logo" />`
      : "";

  const copyLabel =
    totalCopies > 1
      ? `<div class="copy-tag">${copyIndex === 0 ? "SALINAN PELANGGAN" : "ARSIP KASIR"}</div>`
      : "";

  return `
    <section class="receipt-sheet ${copyIndex + 1 < totalCopies ? "page-break" : ""}">
      ${
        isCancelled
          ? `<div class="void-box">VOID / DIBATALKAN${
              transaction.voidReason ? ` — ${escapeHtml(transaction.voidReason)}` : ""
            }</div>`
          : ""
      }
      <div class="center block">
        ${logoHtml}
        <div class="shop-name">${escapeHtml(shopProfile?.shopName || "TOKO UMKM")}</div>
        ${cfg.receiptHeaderNote ? `<div class="sub">${escapeHtml(cfg.receiptHeaderNote)}</div>` : ""}
        ${cfg.receiptShowAddress && shopProfile?.address ? `<div class="sub">${escapeHtml(shopProfile.address)}</div>` : ""}
        ${cfg.receiptShowPhone && shopProfile?.phoneNumber ? `<div class="sub">Telp: ${escapeHtml(shopProfile.phoneNumber)}</div>` : ""}
      </div>

      <div class="divider"></div>

      <div class="block meta">
        <div class="row">
          <span>No: ${escapeHtml(transaction.invoiceNumber)}</span>
          <span>${escapeHtml(dateStr)}</span>
        </div>
        ${
          cfg.receiptShowCashier
            ? `<div class="row">
                <span>Kasir: ${escapeHtml(transaction.cashierName || shopProfile?.ownerName || "Kasir")}</span>
                <span>${escapeHtml(timeStr)}</span>
              </div>`
            : `<div class="row"><span>Waktu</span><span>${escapeHtml(timeStr)}</span></div>`
        }
        ${
          transaction.customerName
            ? `<div class="row bold"><span>Pelanggan</span><span>${escapeHtml(transaction.customerName)}</span></div>`
            : ""
        }
        ${
          transaction.stylistName
            ? `<div class="row"><span>Staf</span><span>${escapeHtml(transaction.stylistName)}</span></div>`
            : ""
        }
      </div>

      <div class="divider"></div>

      <div class="block items">
        ${itemsHtml}
      </div>

      <div class="divider"></div>

      <div class="block totals">
        <div class="row">
          <span>Subtotal</span>
          <span>${escapeHtml(formatRupiah(transaction.subtotal))}</span>
        </div>
        ${
          transaction.discount > 0
            ? `<div class="row">
                <span>Diskon${transaction.promoCode ? ` (${escapeHtml(transaction.promoCode)})` : ""}</span>
                <span>-${escapeHtml(formatRupiah(transaction.discount))}</span>
              </div>`
            : ""
        }
        ${
          transaction.taxAmount > 0
            ? `<div class="row">
                <span>Pajak (${transaction.taxRate}%${cfg.taxMode === "inclusive" ? " incl." : ""})</span>
                <span>${escapeHtml(formatRupiah(transaction.taxAmount))}</span>
              </div>`
            : ""
        }
        <div class="row grand-total">
          <span>TOTAL</span>
          <span>${escapeHtml(formatRupiah(transaction.totalAmount))}</span>
        </div>
        <div class="row">
          <span>Metode (${escapeHtml(transaction.paymentMethod.toUpperCase())})</span>
          <span>${escapeHtml(formatRupiah(transaction.amountPaid))}</span>
        </div>
        <div class="row bold">
          <span>Kembalian</span>
          <span>${escapeHtml(formatRupiah(transaction.changeAmount))}</span>
        </div>
      </div>

      <div class="divider"></div>

      <div class="center footer">
        ${
          cfg.receiptWifiName
            ? `<div class="bold">Wi-Fi: ${escapeHtml(cfg.receiptWifiName)}${
                cfg.receiptWifiPassword ? ` • Pass: ${escapeHtml(cfg.receiptWifiPassword)}` : ""
              }</div>`
            : ""
        }
        ${cfg.receiptShowSocial && socialText ? `<div>${escapeHtml(socialText)}</div>` : ""}
        <div class="footer-note">${escapeHtml(shopProfile?.receiptFooter || "Terima kasih telah berbelanja!")}</div>
        ${!shopProfile?.hideWatermark ? `<div class="watermark">Powered by POS UMKM Pro</div>` : ""}
        ${copyLabel}
      </div>
    </section>
  `;
}

/**
 * Mencetak struk thermal 58mm/80mm melalui hidden iframe terisolasi.
 * Menghindari masalah terpotong oleh modal Radix/overflow serta menghindari halaman kosong.
 */
export async function printReceiptBrowser(
  transaction: Transaction,
  shopProfile: ShopProfile | null
): Promise<void> {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const cfg = getEffectivePosConfig(shopProfile);
  const paperWidthMm = shopProfile?.paperSize === "80mm" ? 80 : 58;
  const contentWidthMm = paperWidthMm === 80 ? 72 : 48;
  const fontSizePx = paperWidthMm === 80 ? 12 : 11;
  const totalCopies = cfg.receiptCopies === 2 ? 2 : 1;

  const copiesMarkup = Array.from({ length: totalCopies }, (_, i) =>
    buildSingleReceiptMarkup(transaction, shopProfile, i, totalCopies)
  ).join("");

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Struk ${escapeHtml(transaction.invoiceNumber)}</title>
  <style>
    @page {
      size: ${paperWidthMm}mm auto;
      margin: 0;
    }
    * {
      box-sizing: border-box;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #000000;
      font-family: "Courier New", Courier, ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: ${fontSizePx}px;
      line-height: 1.38;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .receipt-sheet {
      width: ${contentWidthMm}mm;
      margin: 0 auto;
      padding: 3mm 1.5mm 6mm;
    }
    .page-break {
      page-break-after: always;
      break-after: page;
    }
    .center {
      text-align: center;
    }
    .bold {
      font-weight: 700;
    }
    .logo {
      display: block;
      width: 42px;
      height: 42px;
      object-fit: contain;
      margin: 0 auto 4px;
    }
    .shop-name {
      font-size: ${fontSizePx + 2}px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }
    .sub {
      font-size: ${fontSizePx - 1}px;
      margin-top: 2px;
      word-break: break-word;
    }
    .divider {
      border-top: 1px dashed #000000;
      margin: 6px 0;
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 6px;
    }
    .meta .row, .totals .row {
      margin: 1.5px 0;
    }
    .item {
      margin: 4px 0;
    }
    .item-name {
      font-weight: 700;
      word-break: break-word;
    }
    .muted {
      font-size: ${fontSizePx - 1}px;
    }
    .grand-total {
      font-size: ${fontSizePx + 2}px;
      font-weight: 700;
      border-top: 1px solid #000000;
      padding-top: 4px;
      margin-top: 4px !important;
      margin-bottom: 4px !important;
    }
    .void-box {
      border: 1px solid #000000;
      padding: 3px 4px;
      text-align: center;
      font-weight: 700;
      margin-bottom: 6px;
      font-size: ${fontSizePx - 1}px;
    }
    .footer {
      font-size: ${fontSizePx - 1}px;
    }
    .footer > div {
      margin-top: 3px;
    }
    .footer-note {
      font-style: italic;
    }
    .watermark, .copy-tag {
      font-size: ${fontSizePx - 2}px;
      margin-top: 4px;
    }
  </style>
</head>
<body>
  ${copiesMarkup}
</body>
</html>`;

  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";

  document.body.appendChild(iframe);

  const cleanup = () => {
    try {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    } catch {
      // ignore cleanup error
    }
  };

  try {
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      cleanup();
      window.print();
      return;
    }

    doc.open();
    doc.write(html);
    doc.close();

    // Tunggu logo selesai dimuat (maks 1.2 detik) agar gambar tidak kosong saat print
    const imgs = Array.from(doc.querySelectorAll("img"));
    if (imgs.length > 0) {
      await Promise.race([
        Promise.all(
          imgs.map(
            (img) =>
              new Promise<void>((resolve) => {
                if (img.complete) return resolve();
                img.onload = () => resolve();
                img.onerror = () => resolve();
              })
          )
        ),
        new Promise<void>((resolve) => setTimeout(resolve, 1200)),
      ]);
    } else {
      await new Promise((r) => setTimeout(r, 60));
    }

    const win = iframe.contentWindow;
    win.addEventListener("afterprint", cleanup, { once: true });
    win.focus();
    win.print();

    // Fallback cleanup jika browser tidak menembak event afterprint
    setTimeout(cleanup, 60_000);
  } catch {
    cleanup();
    window.print();
  }
}

export async function printTestReceiptBrowser(shopProfile: ShopProfile | null): Promise<void> {
  const cfg = getEffectivePosConfig(shopProfile);
  const taxRate = shopProfile?.taxPercentage || 0;
  const taxAmount = Math.round((36000 * taxRate) / 100);
  const totalAmount = cfg.taxMode === "inclusive" ? 36000 : 36000 + taxAmount;

  const sampleTrx: Transaction = {
    id: "TEST-BROWSER",
    invoiceNumber: `${cfg.invoicePrefix}-TEST-001`,
    date: new Date().toISOString(),
    items: [
      {
        productId: "sample-1",
        productName: "Produk Contoh Thermal",
        costPrice: 10000,
        sellingPrice: 18000,
        quantity: 2,
        discount: 0,
        subtotal: 36000,
        unit: "Pcs",
      },
    ],
    itemCount: 2,
    subtotal: 36000,
    discount: 0,
    taxRate,
    taxAmount,
    totalAmount,
    totalCost: 20000,
    grossProfit: 16000,
    paymentMethod: "cash",
    amountPaid: 50000,
    changeAmount: Math.max(0, 50000 - totalAmount),
    cashierName: shopProfile?.ownerName || "Owner",
    status: "completed",
  };

  await printReceiptBrowser(sampleTrx, shopProfile);
}
