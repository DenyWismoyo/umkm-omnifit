"use client";

import { CashierShift, ShopProfile, Transaction } from "@/types";
import { formatRupiah } from "@/lib/utils";
import { getEffectivePosConfig } from "@/lib/posConfig";

/**
 * Web Bluetooth ESC/POS Thermal Printer Driver (58mm & 80mm)
 * Mendukung printer thermal Bluetooth standar (RPP02N, Eppos, Panda, VSC, BellaV, dll.)
 * melalui Chrome Android, Edge, dan Chrome Desktop.
 */

const KNOWN_PRINTER_SERVICES = [
  "000018f0-0000-1000-8000-00805f9b34fb",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "0000ff00-0000-1000-8000-00805f9b34fb",
];

let cachedCharacteristic: any = null;
let cachedDeviceName: string | null = null;

export function isBluetoothPrintSupported(): boolean {
  return typeof navigator !== "undefined" && "bluetooth" in navigator;
}

export function getConnectedPrinterName(): string | null {
  return cachedDeviceName;
}

export async function connectBluetoothPrinter(): Promise<string> {
  if (!isBluetoothPrintSupported()) {
    throw new Error(
      "Browser ini belum mendukung Web Bluetooth. Gunakan Google Chrome di Android/Desktop atau tombol Cetak Biasa."
    );
  }

  const bt = (navigator as any).bluetooth;
  const device = await bt.requestDevice({
    acceptAllDevices: true,
    optionalServices: KNOWN_PRINTER_SERVICES,
  });

  if (!device || !device.gatt) {
    throw new Error("Perangkat printer Bluetooth tidak ditemukan.");
  }

  const server = await device.gatt.connect();
  let writableChar: any = null;

  for (const serviceUuid of KNOWN_PRINTER_SERVICES) {
    try {
      const service = await server.getPrimaryService(serviceUuid);
      const chars = await service.getCharacteristics();
      const found = chars.find(
        (c: any) => c.properties?.write || c.properties?.writeWithoutResponse
      );
      if (found) {
        writableChar = found;
        break;
      }
    } catch {
      // Coba service UUID berikutnya
    }
  }

  if (!writableChar) {
    throw new Error(
      "Karakteristik ESC/POS tidak ditemukan pada perangkat Bluetooth ini. Pastikan printer thermal sudah aktif."
    );
  }

  cachedCharacteristic = writableChar;
  cachedDeviceName = device.name || "Thermal Printer";

  device.addEventListener("gattserverdisconnected", () => {
    cachedCharacteristic = null;
    cachedDeviceName = null;
  });

  return cachedDeviceName || "Thermal Printer";
}

async function writeEscPosBytes(bytes: Uint8Array): Promise<void> {
  if (!cachedCharacteristic) {
    await connectBluetoothPrinter();
  }
  const CHUNK_SIZE = 120;
  for (let offset = 0; offset < bytes.length; offset += CHUNK_SIZE) {
    const chunk = bytes.slice(offset, offset + CHUNK_SIZE);
    if (cachedCharacteristic.properties?.writeWithoutResponse) {
      await cachedCharacteristic.writeValueWithoutResponse(chunk);
    } else {
      await cachedCharacteristic.writeValue(chunk);
    }
    await new Promise((r) => setTimeout(r, 25));
  }
}

function padRow(left: string, right: string, width: number): string {
  const cleanLeft = left.replace(/[^\x20-\x7E]/g, "");
  const cleanRight = right.replace(/[^\x20-\x7E]/g, "");
  const spaces = Math.max(1, width - cleanLeft.length - cleanRight.length);
  if (cleanLeft.length + cleanRight.length + 1 > width) {
    return `${cleanLeft.slice(0, Math.max(4, width - cleanRight.length - 1))} ${cleanRight}`;
  }
  return `${cleanLeft}${" ".repeat(spaces)}${cleanRight}`;
}

function buildEscPosPayload(lines: Array<{ text: string; align?: "left" | "center" | "right"; bold?: boolean }>): Uint8Array {
  const encoder = new TextEncoder();
  const parts: number[] = [];

  // Initialize printer (ESC @)
  parts.push(0x1b, 0x40);

  for (const line of lines) {
    // Align: ESC a n (0=left, 1=center, 2=right)
    const alignCode = line.align === "center" ? 1 : line.align === "right" ? 2 : 0;
    parts.push(0x1b, 0x61, alignCode);
    // Bold: ESC E n
    parts.push(0x1b, 0x45, line.bold ? 1 : 0);

    const safeText = line.text.replace(/[^\x20-\x7E\n]/g, "") + "\n";
    parts.push(...Array.from(encoder.encode(safeText)));
  }

  // Reset align & bold, feed 4 lines, partial cut
  parts.push(0x1b, 0x45, 0x00, 0x1b, 0x61, 0x00, 0x0a, 0x0a, 0x0a, 0x0a);
  parts.push(0x1d, 0x56, 0x41, 0x03);

  return new Uint8Array(parts);
}

export async function printReceiptBluetooth(
  transaction: Transaction,
  shopProfile: ShopProfile | null
): Promise<void> {
  const cfg = getEffectivePosConfig(shopProfile);
  const width = shopProfile?.paperSize === "80mm" ? 42 : 32;
  const divider = "-".repeat(width);
  const rp = (n: number) => formatRupiah(n).replace(/\u00A0/g, " ");

  const lines: Array<{ text: string; align?: "left" | "center" | "right"; bold?: boolean }> = [
    { text: (shopProfile?.shopName || "POS UMKM").toUpperCase(), align: "center", bold: true },
  ];

  if (cfg.receiptHeaderNote) {
    lines.push({ text: cfg.receiptHeaderNote, align: "center" });
  }
  if (cfg.receiptShowAddress && shopProfile?.address) {
    lines.push({ text: shopProfile.address, align: "center" });
  }
  if (cfg.receiptShowPhone && shopProfile?.phoneNumber) {
    lines.push({ text: `Telp: ${shopProfile.phoneNumber}`, align: "center" });
  }

  lines.push({ text: divider });
  lines.push({ text: `No   : ${transaction.invoiceNumber}` });
  lines.push({
    text: `Tgl  : ${new Date(transaction.date).toLocaleString("id-ID", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })}`,
  });
  if (cfg.receiptShowCashier) {
    lines.push({ text: `Kasir: ${transaction.cashierName || shopProfile?.ownerName || "Kasir"}` });
  }
  if (transaction.customerName) lines.push({ text: `Plgn : ${transaction.customerName}` });
  if (transaction.stylistName) lines.push({ text: `Staf : ${transaction.stylistName}` });
  lines.push({ text: divider });

  for (const item of transaction.items) {
    const label = item.variantName
      ? `${item.productName} (${item.variantName})`
      : item.productName;
    lines.push({ text: label, bold: true });
    if (item.modifiers && item.modifiers.length > 0) {
      lines.push({ text: `  + ${item.modifiers.map((m) => m.name).join(", ")}` });
    }
    lines.push({
      text: padRow(`${item.quantity} x ${rp(item.sellingPrice)}`, rp(item.subtotal), width),
    });
  }

  lines.push({ text: divider });
  lines.push({ text: padRow("Subtotal", rp(transaction.subtotal), width) });
  if (transaction.discount > 0) {
    lines.push({ text: padRow("Diskon", `-${rp(transaction.discount)}`, width) });
  }
  if (transaction.taxAmount > 0) {
    lines.push({ text: padRow(`Pajak (${transaction.taxRate}%)`, rp(transaction.taxAmount), width) });
  }
  lines.push({ text: padRow("TOTAL", rp(transaction.totalAmount), width), bold: true });
  lines.push({
    text: padRow(transaction.paymentMethod.toUpperCase(), rp(transaction.amountPaid), width),
  });
  lines.push({ text: padRow("Kembalian", rp(transaction.changeAmount), width) });
  lines.push({ text: divider });

  if (cfg.receiptWifiName) {
    lines.push({
      text: `Wi-Fi: ${cfg.receiptWifiName}${cfg.receiptWifiPassword ? ` | Pass: ${cfg.receiptWifiPassword}` : ""}`,
      align: "center",
    });
  }
  if (cfg.receiptShowSocial && (shopProfile?.instagram || shopProfile?.tiktok)) {
    const soc = [
      shopProfile.instagram ? `IG: ${shopProfile.instagram}` : "",
      shopProfile.tiktok ? `TikTok: ${shopProfile.tiktok}` : "",
    ]
      .filter(Boolean)
      .join(" | ");
    lines.push({ text: soc, align: "center" });
  }

  lines.push({
    text: shopProfile?.receiptFooter || "Terima kasih atas kunjungan Anda!",
    align: "center",
  });
  if (!shopProfile?.hideWatermark) {
    lines.push({ text: "Powered by POS UMKM Pro", align: "center" });
  }

  const payload = buildEscPosPayload(lines);
  for (let c = 0; c < cfg.receiptCopies; c++) {
    await writeEscPosBytes(payload);
    if (c + 1 < cfg.receiptCopies) {
      await new Promise((r) => setTimeout(r, 400));
    }
  }
}

export async function printTestReceiptBluetooth(shopProfile: ShopProfile | null): Promise<void> {
  const sampleTrx: Transaction = {
    id: "TEST",
    invoiceNumber: `${getEffectivePosConfig(shopProfile).invoicePrefix}-TEST-001`,
    date: new Date().toISOString(),
    items: [
      {
        productId: "p1",
        productName: "Produk Contoh A",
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
    taxRate: shopProfile?.taxPercentage || 0,
    taxAmount: Math.round((36000 * (shopProfile?.taxPercentage || 0)) / 100),
    totalAmount: 36000 + Math.round((36000 * (shopProfile?.taxPercentage || 0)) / 100),
    totalCost: 20000,
    grossProfit: 16000,
    paymentMethod: "cash",
    amountPaid: 50000,
    changeAmount: 50000 - (36000 + Math.round((36000 * (shopProfile?.taxPercentage || 0)) / 100)),
    cashierName: shopProfile?.ownerName || "Owner",
    status: "completed",
  };
  await printReceiptBluetooth(sampleTrx, shopProfile);
}

export async function printShiftSummaryBluetooth(
  shift: CashierShift,
  shopProfile: ShopProfile | null
): Promise<void> {
  const width = shopProfile?.paperSize === "80mm" ? 42 : 32;
  const divider = "-".repeat(width);
  const rp = (n: number) => formatRupiah(n).replace(/\u00A0/g, " ");

  const lines: Array<{ text: string; align?: "left" | "center" | "right"; bold?: boolean }> = [
    { text: (shopProfile?.shopName || "POS UMKM").toUpperCase(), align: "center", bold: true },
    { text: "REKAP TUTUP SHIFT KASIR", align: "center", bold: true },
    { text: divider },
    { text: `Kasir : ${shift.cashierName}` },
    { text: `Buka  : ${new Date(shift.openedAt).toLocaleString("id-ID")}` },
    {
      text: `Tutup : ${
        shift.closedAt ? new Date(shift.closedAt).toLocaleString("id-ID") : "Aktif"
      }`,
    },
    { text: `Total Trx: ${shift.transactionCount}` },
    { text: divider },
    { text: padRow("Modal Awal", rp(shift.openingCash), width) },
    { text: padRow("Jual Tunai", rp(shift.cashSalesTotal), width) },
    { text: padRow("Non-Tunai", rp(shift.nonCashSalesTotal), width) },
    { text: padRow("Kas Masuk", rp(shift.cashInTotal), width) },
    { text: padRow("Kas Keluar", `-${rp(shift.cashOutTotal)}`, width) },
    { text: divider },
    { text: padRow("Ekspektasi Laci", rp(shift.expectedCash), width), bold: true },
  ];

  if (shift.actualCash !== undefined) {
    lines.push({ text: padRow("Uang Fisik", rp(shift.actualCash), width), bold: true });
    const diff = shift.discrepancy || 0;
    lines.push({
      text: padRow("Selisih", `${diff >= 0 ? "+" : ""}${rp(diff)}`, width),
      bold: true,
    });
  }

  lines.push({ text: divider });
  if (shift.notes) lines.push({ text: `Catatan: ${shift.notes}` });

  const payload = buildEscPosPayload(lines);
  await writeEscPosBytes(payload);
}
