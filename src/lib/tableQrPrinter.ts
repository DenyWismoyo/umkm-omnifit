"use client";

import { RestaurantTable, ShopProfile } from "@/types";
import { getStorePublicOrigin } from "@/lib/whitelabelConfig";
import { getEffectivePosConfig } from "@/lib/posConfig";

export type QrPrintLayout = "a6_tent" | "a4_grid_6" | "a4_grid_9" | "thermal_58" | "thermal_80";
export type QrCardTheme = "dark" | "minimal" | "brand";

export interface TableQrPrintOptions {
  layout: QrPrintLayout;
  theme: QrCardTheme;
  headline: string;
  subtext: string;
  showLogo: boolean;
  showZone: boolean;
  showCapacity: boolean;
  showWifi: boolean;
  showUrl: boolean;
  showCutLines: boolean;
}

export const DEFAULT_TABLE_QR_PRINT_OPTIONS: TableQrPrintOptions = {
  layout: "a4_grid_6",
  theme: "dark",
  headline: "SCAN UNTUK PESAN",
  subtext: "Arahkan kamera HP ke QR • Pesan langsung tanpa antre",
  showLogo: true,
  showZone: true,
  showCapacity: true,
  showWifi: true,
  showUrl: true,
  showCutLines: true,
};

function escapeHtml(text: string): string {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildTableMenuUrl(
  shopProfile: ShopProfile | null | undefined,
  tableNumber?: string
): string {
  const storeCode = (shopProfile?.storeCode || "TOKO-DEMO").toUpperCase().trim();
  const origin = getStorePublicOrigin(shopProfile);
  const base = `${origin}/menu/${encodeURIComponent(storeCode)}`;
  if (!tableNumber || !tableNumber.trim()) return base;
  return `${base}?table=${encodeURIComponent(tableNumber.trim())}`;
}

export function buildDisplayQueueUrl(shopProfile: ShopProfile | null | undefined): string {
  const storeCode = (shopProfile?.storeCode || "TOKO-DEMO").toUpperCase().trim();
  const origin = getStorePublicOrigin(shopProfile);
  return `${origin}/display/${encodeURIComponent(storeCode)}`;
}

export function buildQrImageUrl(data: string, size = 320): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&ecc=M&data=${encodeURIComponent(
    data
  )}`;
}

/**
 * Mencetak 1 atau banyak QR Stand / Stiker Meja melalui hidden iframe terisolasi.
 * Mendukung A6 Tent Card, Lembar Stiker A4 (6 / 9 meja per halaman), dan Label Thermal 58mm/80mm.
 */
export async function printTableQrCards(
  tables: Array<Pick<RestaurantTable, "tableNumber" | "zone" | "capacity" | "qrHeadline" | "qrSubtext">>,
  shopProfile: ShopProfile | null,
  options: TableQrPrintOptions
): Promise<void> {
  if (typeof window === "undefined" || typeof document === "undefined" || tables.length === 0) {
    return;
  }

  const posConfig = getEffectivePosConfig(shopProfile);
  const shopName = shopProfile?.shopName || "TOKO UMKM";
  const primaryColor = shopProfile?.brandColorPrimary || "#059669";
  const secondaryColor = shopProfile?.brandColorSecondary || "#0f766e";
  const isThermal = options.layout === "thermal_58" || options.layout === "thermal_80";
  const isA6 = options.layout === "a6_tent";
  const isGrid9 = options.layout === "a4_grid_9";

  const themeCss = isThermal
    ? `
      .card { background: #ffffff; color: #000000; border: 1px dashed #000000; }
      .badge { background: #000000; color: #ffffff; }
      .muted { color: #111111; }
      .qr-wrap { border: 1px solid #000000; background: #ffffff; }
    `
    : options.theme === "dark"
    ? `
      .card { background: linear-gradient(160deg, #0f172a 0%, #1e293b 55%, #064e3b 100%); color: #ffffff; border: 1.5px solid #334155; }
      .badge { background: rgba(16, 185, 129, 0.2); color: #6ee7b7; border: 1px solid rgba(52, 211, 153, 0.4); }
      .muted { color: #cbd5e1; }
      .qr-wrap { background: #ffffff; border: 4px solid #ffffff; }
    `
    : options.theme === "brand"
    ? `
      .card { background: linear-gradient(155deg, ${primaryColor} 0%, ${secondaryColor} 100%); color: #ffffff; border: 1.5px solid ${primaryColor}; }
      .badge { background: rgba(255, 255, 255, 0.2); color: #ffffff; border: 1px solid rgba(255, 255, 255, 0.35); }
      .muted { color: rgba(255, 255, 255, 0.9); }
      .qr-wrap { background: #ffffff; border: 4px solid #ffffff; }
    `
    : `
      .card { background: #ffffff; color: #0f172a; border: 1.5px solid #cbd5e1; }
      .badge { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
      .muted { color: #475569; }
      .qr-wrap { background: #ffffff; border: 1.5px solid #e2e8f0; }
    `;

  const pageCss =
    options.layout === "thermal_58"
      ? `@page { size: 58mm auto; margin: 0; } body { width: 52mm; margin: 0 auto; }`
      : options.layout === "thermal_80"
      ? `@page { size: 80mm auto; margin: 0; } body { width: 72mm; margin: 0 auto; }`
      : isA6
      ? `@page { size: A6 portrait; margin: 6mm; }`
      : `@page { size: A4 portrait; margin: 8mm; }`;

  const gridCss = isThermal
    ? `.grid { display: flex; flex-direction: column; gap: 6mm; padding: 2mm 0; } .card { padding: 3.5mm; border-radius: 3mm; page-break-after: always; break-after: page; }`
    : isA6
    ? `.grid { display: block; } .card { width: 100%; min-height: 132mm; padding: 8mm 6mm; border-radius: 6mm; page-break-after: always; break-after: page; display: flex; flex-direction: column; justify-content: space-between; }`
    : isGrid9
    ? `.grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5mm; } .card { padding: 4.5mm 3.5mm; border-radius: 4mm; break-inside: avoid; page-break-inside: avoid; ${
        options.showCutLines ? "outline: 1px dashed #94a3b8; outline-offset: 2mm;" : ""
      } }`
    : `.grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6mm; } .card { padding: 6mm 5mm; border-radius: 5mm; break-inside: avoid; page-break-inside: avoid; ${
        options.showCutLines ? "outline: 1px dashed #94a3b8; outline-offset: 2.5mm;" : ""
      } }`;

  const qrPixelSize = isThermal ? 150 : isGrid9 ? 120 : isA6 ? 210 : 155;

  const cardsHtml = tables
    .map((t) => {
      const url = buildTableMenuUrl(shopProfile, t.tableNumber);
      const qrSrc = buildQrImageUrl(url, 360);
      const headline = t.qrHeadline?.trim() || options.headline || "SCAN UNTUK PESAN";
      const subtext = t.qrSubtext?.trim() || options.subtext || "";
      const metaParts = [
        options.showZone && t.zone ? t.zone : "",
        options.showCapacity && t.capacity ? `${t.capacity} Kursi` : "",
      ].filter(Boolean);

      return `
        <article class="card">
          <div class="header">
            ${
              options.showLogo && shopProfile?.logoUrl && !isThermal
                ? `<img class="logo" src="${escapeHtml(shopProfile.logoUrl)}" alt="Logo" />`
                : ""
            }
            <div class="shop-name">${escapeHtml(shopName)}</div>
            <div class="badge">${escapeHtml(headline)}</div>
          </div>

          <div class="table-title">${escapeHtml(t.tableNumber)}</div>
          ${metaParts.length > 0 ? `<div class="meta muted">${escapeHtml(metaParts.join(" • "))}</div>` : ""}

          <div class="qr-wrap">
            <img class="qr-img" src="${escapeHtml(qrSrc)}" alt="QR ${escapeHtml(t.tableNumber)}" />
          </div>

          <div class="footer">
            ${subtext ? `<div class="subtext muted">${escapeHtml(subtext)}</div>` : ""}
            ${
              options.showWifi && posConfig.receiptWifiName
                ? `<div class="wifi">Wi-Fi: <strong>${escapeHtml(posConfig.receiptWifiName)}</strong>${
                    posConfig.receiptWifiPassword
                      ? ` • Pass: <strong>${escapeHtml(posConfig.receiptWifiPassword)}</strong>`
                      : ""
                  }</div>`
                : ""
            }
            ${
              options.showUrl
                ? `<div class="url muted">${escapeHtml(url.replace(/^https?:\/\//, ""))}</div>`
                : ""
            }
          </div>
        </article>
      `;
    })
    .join("");

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>QR Meja - ${escapeHtml(shopName)}</title>
  <style>
    ${pageCss}
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    ${themeCss}
    ${gridCss}
    .card { text-align: center; }
    .header { display: flex; flex-direction: column; align-items: center; gap: 4px; }
    .logo { width: ${isGrid9 ? 28 : 40}px; height: ${isGrid9 ? 28 : 40}px; object-fit: contain; border-radius: 8px; background: #ffffff; padding: 3px; }
    .shop-name { font-size: ${isGrid9 ? 11 : isThermal ? 12 : 14}px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.6px; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: ${isGrid9 ? 8 : 9.5}px; font-weight: 800; letter-spacing: 0.6px; text-transform: uppercase; }
    .table-title { font-size: ${isGrid9 ? 18 : isA6 ? 28 : isThermal ? 18 : 22}px; font-weight: 900; margin: ${isGrid9 ? 4 : 6}px 0 2px; line-height: 1.1; }
    .meta { font-size: ${isGrid9 ? 9 : 10.5}px; font-weight: 600; margin-bottom: 6px; }
    .qr-wrap { display: inline-flex; padding: ${isThermal ? 4 : 6}px; border-radius: 12px; margin: 4px auto; }
    .qr-img { width: ${qrPixelSize}px; height: ${qrPixelSize}px; display: block; object-fit: contain; }
    .footer { margin-top: 6px; display: flex; flex-direction: column; gap: 3px; }
    .subtext { font-size: ${isGrid9 ? 8.5 : 10}px; line-height: 1.35; }
    .wifi { font-size: ${isGrid9 ? 8.5 : 9.5}px; }
    .url { font-size: ${isGrid9 ? 7 : 8}px; font-family: ui-monospace, monospace; word-break: break-all; opacity: 0.8; }
  </style>
</head>
<body>
  <div class="grid">${cardsHtml}</div>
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
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    } catch {
      // ignore
    }
  };

  try {
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      cleanup();
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();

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
        new Promise<void>((resolve) => setTimeout(resolve, 4000)),
      ]);
    } else {
      await new Promise((r) => setTimeout(r, 80));
    }

    const win = iframe.contentWindow;
    win.addEventListener("afterprint", cleanup, { once: true });
    win.focus();
    win.print();
    setTimeout(cleanup, 60_000);
  } catch {
    cleanup();
  }
}
