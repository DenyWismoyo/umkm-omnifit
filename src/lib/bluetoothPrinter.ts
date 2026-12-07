"use client";

import { CashierShift, ShopProfile, Transaction } from "@/types";
import { formatRupiah } from "@/lib/utils";
import { getEffectivePosConfig } from "@/lib/posConfig";

/**
 * Web Bluetooth ESC/POS Thermal Printer Driver (58mm & 80mm) — Always-Ready Edition
 *
 * Keunggulan:
 * - Mendukung 8 UUID standar printer thermal BLE (RPP02N, Eppos, Panda, VSC, Zjiang, Xprinter, Iware, Kassen, BellaV, MPT-II)
 *   plus pemindaian otomatis semua primary services sebagai fallback.
 * - Menyimpan referensi perangkat & metadata di localStorage agar bisa auto-reconnect diam-diam
 *   saat printer bangun dari sleep atau halaman dimuat ulang (`navigator.bluetooth.getDevices()`).
 * - Adaptive chunking (64 byte dengan fallback otomatis 20 byte) agar karakter tidak terpotong/berantakan.
 * - Reactive pub/sub state agar status printer selalu tampil real-time di POS, Modal Struk, & Pengaturan.
 */

const KNOWN_PRINTER_SERVICES = [
  "000018f0-0000-1000-8000-00805f9b34fb", // Standard BLE Thermal
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2", // Star / Generic BLE
  "49535343-fe7d-4ae5-8fa9-9fafd205e455", // ISSC / Microchip (RPP02N, Eppos, Panda)
  "0000ff00-0000-1000-8000-00805f9b34fb", // Generic Chinese Thermal
  "0000ffe0-0000-1000-8000-00805f9b34fb", // HM-10 / Zjiang / Iware
  "0000ae30-0000-1000-8000-00805f9b34fb", // Xprinter / JieLi
  "0000fff0-0000-1000-8000-00805f9b34fb", // MPT-II / Kassen
  "bef8d6c9-9c21-4c9e-b632-bd58c1009f9f", // Generic ESC/POS BLE
];

const LAST_PRINTER_STORAGE_KEY = "pos_umkm_bt_printer_v1";

export type BluetoothPrinterStatus =
  | "disconnected"
  | "paired"
  | "connecting"
  | "reconnecting"
  | "connected"
  | "printing";

export interface BluetoothPrinterState {
  status: BluetoothPrinterStatus;
  deviceName: string | null;
  lastKnownName: string | null;
  supported: boolean;
  lastError: string | null;
}

interface StoredPrinterMeta {
  id?: string;
  name: string;
  updatedAt: number;
}

let cachedDevice: any = null;
let cachedCharacteristic: any = null;
let cachedDeviceName: string | null = null;
let currentStatus: BluetoothPrinterStatus = "disconnected";
let lastErrorMessage: string | null = null;
let reconnectPromise: Promise<string> | null = null;
let autoReconnectAttempted = false;

const listeners = new Set<(state: BluetoothPrinterState) => void>();

export function isBluetoothPrintSupported(): boolean {
  return typeof navigator !== "undefined" && "bluetooth" in navigator;
}

function readStoredPrinterMeta(): StoredPrinterMeta | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LAST_PRINTER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.name === "string" && parsed.name.trim()) {
      return parsed as StoredPrinterMeta;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeStoredPrinterMeta(meta: StoredPrinterMeta | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!meta) {
      window.localStorage.removeItem(LAST_PRINTER_STORAGE_KEY);
    } else {
      window.localStorage.setItem(LAST_PRINTER_STORAGE_KEY, JSON.stringify(meta));
    }
  } catch {
    // ignore storage errors
  }
}

export function getBluetoothPrinterState(): BluetoothPrinterState {
  const stored = readStoredPrinterMeta();
  const isActuallyConnected = Boolean(cachedDevice?.gatt?.connected && cachedCharacteristic);
  const derivedStatus: BluetoothPrinterStatus =
    currentStatus === "connecting" ||
    currentStatus === "reconnecting" ||
    currentStatus === "printing"
      ? currentStatus
      : isActuallyConnected
      ? "connected"
      : cachedDevice || stored?.name
      ? "paired"
      : "disconnected";

  return {
    status: derivedStatus,
    deviceName: isActuallyConnected ? cachedDeviceName : null,
    lastKnownName: cachedDeviceName || stored?.name || null,
    supported: isBluetoothPrintSupported(),
    lastError: lastErrorMessage,
  };
}

function emitPrinterState(): void {
  const snapshot = getBluetoothPrinterState();
  listeners.forEach((fn) => {
    try {
      fn(snapshot);
    } catch {
      // ignore subscriber errors
    }
  });
}

export function subscribeBluetoothPrinterState(
  listener: (state: BluetoothPrinterState) => void
): () => void {
  listeners.add(listener);
  listener(getBluetoothPrinterState());
  return () => {
    listeners.delete(listener);
  };
}

export function getConnectedPrinterName(): string | null {
  if (cachedDevice?.gatt?.connected && cachedCharacteristic) {
    return cachedDeviceName;
  }
  return null;
}

async function discoverWritableCharacteristic(server: any): Promise<any> {
  // 1. Coba daftar service UUID printer thermal yang paling umum terlebih dahulu
  for (const serviceUuid of KNOWN_PRINTER_SERVICES) {
    try {
      const service = await server.getPrimaryService(serviceUuid);
      const chars = await service.getCharacteristics();
      const found =
        chars.find((c: any) => c.properties?.writeWithoutResponse) ||
        chars.find((c: any) => c.properties?.write);
      if (found) return found;
    } catch {
      // Lanjut ke service UUID berikutnya
    }
  }

  // 2. Fallback: pindai semua primary service yang terbuka pada perangkat BLE
  if (typeof server.getPrimaryServices === "function") {
    try {
      const services = await server.getPrimaryServices();
      for (const service of services) {
        try {
          const chars = await service.getCharacteristics();
          const found =
            chars.find((c: any) => c.properties?.writeWithoutResponse) ||
            chars.find((c: any) => c.properties?.write);
          if (found) return found;
        } catch {
          // skip restricted service
        }
      }
    } catch {
      // ignore fallback failure
    }
  }

  return null;
}

async function attachAndBindDevice(device: any): Promise<string> {
  if (!device || !device.gatt) {
    throw new Error("Perangkat printer Bluetooth tidak mendukung koneksi GATT.");
  }

  const server = device.gatt.connected ? device.gatt : await device.gatt.connect();
  const writableChar = await discoverWritableCharacteristic(server);

  if (!writableChar) {
    try {
      device.gatt.disconnect();
    } catch {
      // ignore
    }
    throw new Error(
      "Karakteristik cetak ESC/POS tidak ditemukan pada perangkat ini. Pastikan Anda memilih Printer Thermal Bluetooth yang sedang menyala."
    );
  }

  const name = device.name || "Thermal Printer";
  const isNewDevice = cachedDevice !== device;
  cachedDevice = device;
  cachedCharacteristic = writableChar;
  cachedDeviceName = name;
  lastErrorMessage = null;
  currentStatus = "connected";

  writeStoredPrinterMeta({
    id: device.id,
    name,
    updatedAt: Date.now(),
  });

  if (isNewDevice && typeof device.addEventListener === "function") {
    device.addEventListener("gattserverdisconnected", () => {
      cachedCharacteristic = null;
      if (cachedDevice === device) {
        currentStatus = "paired";
        emitPrinterState();
      }
    });
  }

  emitPrinterState();
  return name;
}

/**
 * Mencoba menyambung ulang secara diam-diam (tanpa popup) ke printer yang sebelumnya sudah pernah dipasangkan.
 * Sangat ideal dipanggil saat aplikasi dibuka atau sebelum cetak jika printer baru bangun dari sleep.
 */
export async function tryAutoReconnectBluetoothPrinter(): Promise<string | null> {
  if (!isBluetoothPrintSupported()) return null;

  if (cachedDevice?.gatt?.connected && cachedCharacteristic && cachedDeviceName) {
    return cachedDeviceName;
  }

  // 1. Jika objek cachedDevice sudah ada di memori (misal printer sempat sleep), reconnect langsung
  if (cachedDevice?.gatt) {
    try {
      currentStatus = "reconnecting";
      emitPrinterState();
      return await attachAndBindDevice(cachedDevice);
    } catch {
      currentStatus = "paired";
      emitPrinterState();
    }
  }

  // 2. Gunakan navigator.bluetooth.getDevices() jika didukung browser (Chrome 85+)
  const bt = (navigator as any).bluetooth;
  if (typeof bt?.getDevices !== "function") {
    return null;
  }

  try {
    const stored = readStoredPrinterMeta();
    const devices: any[] = await bt.getDevices();
    if (!devices || devices.length === 0) return null;

    const target =
      (stored?.id && devices.find((d) => d.id === stored.id)) ||
      (stored?.name && devices.find((d) => d.name === stored.name)) ||
      devices[0];

    if (!target) return null;

    currentStatus = "reconnecting";
    emitPrinterState();
    const name = await attachAndBindDevice(target);
    return name;
  } catch {
    currentStatus = readStoredPrinterMeta() ? "paired" : "disconnected";
    emitPrinterState();
    return null;
  }
}

export function initBluetoothAutoReconnectOnce(): void {
  if (autoReconnectAttempted || !isBluetoothPrintSupported()) return;
  autoReconnectAttempted = true;
  if (!readStoredPrinterMeta()) return;
  void tryAutoReconnectBluetoothPrinter();
}

/**
 * Membuka pemilih perangkat Bluetooth OS agar user bisa memilih / mengganti printer thermal.
 */
export async function connectBluetoothPrinter(): Promise<string> {
  if (!isBluetoothPrintSupported()) {
    throw new Error(
      "Browser ini belum mendukung Web Bluetooth. Gunakan Google Chrome di Android/Desktop atau tombol Cetak Struk."
    );
  }

  const bt = (navigator as any).bluetooth;
  currentStatus = "connecting";
  lastErrorMessage = null;
  emitPrinterState();

  try {
    const device = await bt.requestDevice({
      acceptAllDevices: true,
      optionalServices: KNOWN_PRINTER_SERVICES,
    });

    if (!device || !device.gatt) {
      throw new Error("Perangkat printer Bluetooth tidak ditemukan.");
    }

    return await attachAndBindDevice(device);
  } catch (err: any) {
    const isCancelledByUser =
      err?.name === "NotFoundError" ||
      String(err?.message || "").toLowerCase().includes("cancel");
    currentStatus = cachedDevice?.gatt?.connected
      ? "connected"
      : cachedDevice || readStoredPrinterMeta()
      ? "paired"
      : "disconnected";
    if (!isCancelledByUser) {
      lastErrorMessage = err?.message || "Gagal menyambungkan printer Bluetooth.";
    }
    emitPrinterState();
    if (isCancelledByUser) {
      throw new Error("Pemilihan printer Bluetooth dibatalkan.");
    }
    throw err;
  }
}

/**
 * Memastikan koneksi printer siap dipakai sebelum mengirim byte ESC/POS:
 * 1. Jika sudah terhubung -> langsung lanjut (0ms)
 * 2. Jika pernah terhubung -> coba reconnect otomatis diam-diam
 * 3. Jika belum ada / gagal -> buka dialog pilih printer Bluetooth
 */
export async function ensureBluetoothPrinterReady(): Promise<string> {
  if (cachedDevice?.gatt?.connected && cachedCharacteristic && cachedDeviceName) {
    return cachedDeviceName;
  }

  if (reconnectPromise) {
    return reconnectPromise;
  }

  reconnectPromise = (async () => {
    const silent = await tryAutoReconnectBluetoothPrinter();
    if (silent) return silent;
    return await connectBluetoothPrinter();
  })();

  try {
    return await reconnectPromise;
  } finally {
    reconnectPromise = null;
  }
}

export function disconnectBluetoothPrinter(): void {
  try {
    if (cachedDevice?.gatt?.connected) {
      cachedDevice.gatt.disconnect();
    }
  } catch {
    // ignore
  }
  cachedCharacteristic = null;
  currentStatus = cachedDevice || readStoredPrinterMeta() ? "paired" : "disconnected";
  emitPrinterState();
}

export function forgetBluetoothPrinter(): void {
  try {
    if (cachedDevice?.gatt?.connected) {
      cachedDevice.gatt.disconnect();
    }
  } catch {
    // ignore
  }
  cachedDevice = null;
  cachedCharacteristic = null;
  cachedDeviceName = null;
  lastErrorMessage = null;
  writeStoredPrinterMeta(null);
  currentStatus = "disconnected";
  emitPrinterState();
}

async function sendChunk(char: any, chunk: Uint8Array): Promise<void> {
  if (char.properties?.writeWithoutResponse) {
    await char.writeValueWithoutResponse(chunk);
  } else {
    await char.writeValue(chunk);
  }
}

async function writeEscPosBytes(bytes: Uint8Array): Promise<void> {
  await ensureBluetoothPrinterReady();

  if (!cachedCharacteristic) {
    throw new Error("Koneksi printer Bluetooth terputus. Silakan sambungkan ulang.");
  }

  currentStatus = "printing";
  emitPrinterState();

  try {
    let chunkSize = 64;
    let offset = 0;

    while (offset < bytes.length) {
      const chunk = bytes.slice(offset, offset + chunkSize);
      try {
        await sendChunk(cachedCharacteristic, chunk);
        offset += chunkSize;
        await new Promise((r) => setTimeout(r, 28));
      } catch (err: any) {
        // Jika gagal karena MTU kecil, turunkan chunk ke 20 byte & ulangi chunk yang sama
        if (chunkSize > 20) {
          chunkSize = 20;
          await new Promise((r) => setTimeout(r, 50));
          continue;
        }
        // Jika koneksi tiba-tiba drop di tengah, coba reconnect sekali
        if (!cachedDevice?.gatt?.connected && cachedDevice) {
          await attachAndBindDevice(cachedDevice);
          await sendChunk(cachedCharacteristic, chunk);
          offset += chunkSize;
          await new Promise((r) => setTimeout(r, 35));
          continue;
        }
        throw err;
      }
    }
  } finally {
    currentStatus = cachedDevice?.gatt?.connected ? "connected" : "paired";
    emitPrinterState();
  }
}

function wrapLines(text: string, width: number): string[] {
  const clean = text.replace(/[^\x20-\x7E]/g, " ").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= width) return [clean];

  const words = clean.split(" ");
  const out: string[] = [];
  let current = "";
  for (const w of words) {
    if (!current) {
      current = w.slice(0, width);
    } else if (current.length + 1 + w.length <= width) {
      current += " " + w;
    } else {
      out.push(current);
      current = w.slice(0, width);
    }
  }
  if (current) out.push(current);
  return out;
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

function buildEscPosPayload(
  lines: Array<{ text: string; align?: "left" | "center" | "right"; bold?: boolean }>
): Uint8Array {
  const encoder = new TextEncoder();
  const parts: number[] = [];

  // Initialize printer (ESC @)
  parts.push(0x1b, 0x40);

  for (const line of lines) {
    const alignCode = line.align === "center" ? 1 : line.align === "right" ? 2 : 0;
    parts.push(0x1b, 0x61, alignCode);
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

  const lines: Array<{ text: string; align?: "left" | "center" | "right"; bold?: boolean }> = [];

  if (transaction.status === "cancelled") {
    lines.push({ text: "*** VOID / DIBATALKAN ***", align: "center", bold: true });
    if (transaction.voidReason) {
      wrapLines(transaction.voidReason, width).forEach((l) =>
        lines.push({ text: l, align: "center" })
      );
    }
    lines.push({ text: divider });
  }

  wrapLines((shopProfile?.shopName || "POS UMKM").toUpperCase(), width).forEach((l) =>
    lines.push({ text: l, align: "center", bold: true })
  );

  if (cfg.receiptHeaderNote) {
    wrapLines(cfg.receiptHeaderNote, width).forEach((l) =>
      lines.push({ text: l, align: "center" })
    );
  }
  if (cfg.receiptShowAddress && shopProfile?.address) {
    wrapLines(shopProfile.address, width).forEach((l) =>
      lines.push({ text: l, align: "center" })
    );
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
    wrapLines(label, width).forEach((l) => lines.push({ text: l, bold: true }));
    if (item.modifiers && item.modifiers.length > 0) {
      wrapLines(`+ ${item.modifiers.map((m) => m.name).join(", ")}`, width - 2).forEach((l) =>
        lines.push({ text: `  ${l}` })
      );
    }
    lines.push({
      text: padRow(`${item.quantity} x ${rp(item.sellingPrice)}`, rp(item.subtotal), width),
    });
  }

  lines.push({ text: divider });
  lines.push({ text: padRow("Subtotal", rp(transaction.subtotal), width) });
  if (transaction.discount > 0) {
    lines.push({
      text: padRow(
        transaction.promoCode ? `Diskon (${transaction.promoCode})` : "Diskon",
        `-${rp(transaction.discount)}`,
        width
      ),
    });
  }
  if (transaction.taxAmount > 0) {
    lines.push({
      text: padRow(
        `Pajak (${transaction.taxRate}%${cfg.taxMode === "inclusive" ? " incl" : ""})`,
        rp(transaction.taxAmount),
        width
      ),
    });
  }
  lines.push({ text: padRow("TOTAL", rp(transaction.totalAmount), width), bold: true });
  lines.push({
    text: padRow(transaction.paymentMethod.toUpperCase(), rp(transaction.amountPaid), width),
  });
  lines.push({ text: padRow("Kembalian", rp(transaction.changeAmount), width) });
  lines.push({ text: divider });

  if (cfg.receiptWifiName) {
    wrapLines(
      `Wi-Fi: ${cfg.receiptWifiName}${cfg.receiptWifiPassword ? ` | Pass: ${cfg.receiptWifiPassword}` : ""}`,
      width
    ).forEach((l) => lines.push({ text: l, align: "center" }));
  }
  if (cfg.receiptShowSocial && (shopProfile?.instagram || shopProfile?.tiktok)) {
    const soc = [
      shopProfile.instagram ? `IG: ${shopProfile.instagram}` : "",
      shopProfile.tiktok ? `TikTok: ${shopProfile.tiktok}` : "",
    ]
      .filter(Boolean)
      .join(" | ");
    wrapLines(soc, width).forEach((l) => lines.push({ text: l, align: "center" }));
  }

  wrapLines(shopProfile?.receiptFooter || "Terima kasih atas kunjungan Anda!", width).forEach((l) =>
    lines.push({ text: l, align: "center" })
  );
  if (!shopProfile?.hideWatermark) {
    lines.push({ text: "Powered by POS UMKM Pro", align: "center" });
  }

  const payload = buildEscPosPayload(lines);
  for (let c = 0; c < cfg.receiptCopies; c++) {
    await writeEscPosBytes(payload);
    if (c + 1 < cfg.receiptCopies) {
      await new Promise((r) => setTimeout(r, 450));
    }
  }
}

export async function printTestReceiptBluetooth(shopProfile: ShopProfile | null): Promise<void> {
  const cfg = getEffectivePosConfig(shopProfile);
  const taxRate = shopProfile?.taxPercentage || 0;
  const taxAmount = Math.round((36000 * taxRate) / 100);
  const totalAmount = cfg.taxMode === "inclusive" ? 36000 : 36000 + taxAmount;

  const sampleTrx: Transaction = {
    id: "TEST",
    invoiceNumber: `${cfg.invoicePrefix}-TEST-001`,
    date: new Date().toISOString(),
    items: [
      {
        productId: "p1",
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
  if (shift.notes) {
    wrapLines(`Catatan: ${shift.notes}`, width).forEach((l) => lines.push({ text: l }));
  }

  const payload = buildEscPosPayload(lines);
  await writeEscPosBytes(payload);
}
