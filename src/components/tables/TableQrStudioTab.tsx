"use client";

import React, { useMemo, useState } from "react";
import { RestaurantTable, ShopProfile } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  buildDisplayQueueUrl,
  buildQrImageUrl,
  buildTableMenuUrl,
  DEFAULT_TABLE_QR_PRINT_OPTIONS,
  printTableQrCards,
  QrCardTheme,
  QrPrintLayout,
  TableQrPrintOptions,
} from "@/lib/tableQrPrinter";
import { getEffectivePosConfig } from "@/lib/posConfig";
import {
  QrCode,
  Printer,
  Copy,
  ExternalLink,
  Tv,
  CheckSquare,
  Square,
  Share2,
  Sparkles,
  Loader2,
  Link2,
} from "lucide-react";
import { toast } from "sonner";

interface TableQrStudioTabProps {
  tables: RestaurantTable[];
  shopProfile: ShopProfile | null;
}

export function TableQrStudioTab({ tables, shopProfile }: TableQrStudioTabProps) {
  const [options, setOptions] = useState<TableQrPrintOptions>(DEFAULT_TABLE_QR_PRINT_OPTIONS);
  const [selectedIds, setSelectedIds] = useState<string[]>(() => tables.map((t) => t.id));
  const [previewTableId, setPreviewTableId] = useState<string>(tables[0]?.id || "");
  const [isPrinting, setIsPrinting] = useState(false);

  const posConfig = useMemo(() => getEffectivePosConfig(shopProfile), [shopProfile]);
  const mainMenuUrl = buildTableMenuUrl(shopProfile);
  const displayUrl = buildDisplayQueueUrl(shopProfile);

  // Sync preview table fallback
  const previewTable = useMemo(() => {
    return (
      tables.find((t) => t.id === previewTableId) ||
      tables[0] || {
        id: "demo",
        tableNumber: "Meja 01",
        zone: "Indoor",
        capacity: 4,
        status: "available" as const,
      }
    );
  }, [tables, previewTableId]);

  const previewUrl = buildTableMenuUrl(shopProfile, previewTable.tableNumber);
  const previewQrSrc = buildQrImageUrl(previewUrl, 280);

  const effectiveSelectedTables = useMemo(() => {
    const valid = tables.filter((t) => selectedIds.includes(t.id));
    return valid.length > 0 ? valid : tables;
  }, [tables, selectedIds]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAll = () => setSelectedIds(tables.map((t) => t.id));
  const clearSelection = () => setSelectedIds([]);

  const copyLink = (url: string, label: string) => {
    navigator.clipboard.writeText(url);
    toast.success(`${label} berhasil disalin!`);
  };

  const handlePrintSelected = async () => {
    const list =
      selectedIds.length > 0
        ? tables.filter((t) => selectedIds.includes(t.id))
        : tables;
    if (list.length === 0) {
      toast.error("Tambahkan minimal 1 meja terlebih dahulu untuk mencetak QR.");
      return;
    }
    try {
      setIsPrinting(true);
      await printTableQrCards(list, shopProfile, options);
    } catch {
      toast.error("Gagal menyiapkan cetak QR Meja.");
    } finally {
      setIsPrinting(false);
    }
  };

  const handlePrintSingle = async (table: RestaurantTable) => {
    try {
      setIsPrinting(true);
      await printTableQrCards([table], shopProfile, options);
    } catch {
      toast.error("Gagal mencetak QR meja.");
    } finally {
      setIsPrinting(false);
    }
  };

  const primaryColor = shopProfile?.brandColorPrimary || "#059669";
  const secondaryColor = shopProfile?.brandColorSecondary || "#0f766e";

  const previewCardStyle: React.CSSProperties =
    options.theme === "brand"
      ? { background: `linear-gradient(155deg, ${primaryColor}, ${secondaryColor})` }
      : {};

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* 1. PINTASAN LINK PUBLIK CEPAT */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/70 to-white p-4 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <Link2 className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-xs font-extrabold text-slate-900">Link Menu Digital Utama</h4>
                <p className="text-[10.5px] text-slate-500">Untuk bio Instagram, WhatsApp &amp; takeaway</p>
              </div>
            </div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-[11px] font-mono text-slate-700 truncate">
            {mainMenuUrl}
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => copyLink(mainMenuUrl, "Link Menu Utama")}
              className="flex-1 h-8.5 text-xs font-bold gap-1.5 rounded-xl bg-white"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Salin Link</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => window.open(mainMenuUrl, "_blank")}
              className="flex-1 h-8.5 text-xs font-bold gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Buka Menu</span>
            </Button>
          </div>
        </div>

        <div className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 to-white p-4 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                <Tv className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-xs font-extrabold text-slate-900">Layar Display Antrean TV</h4>
                <p className="text-[10.5px] text-slate-500">Tampilkan status pesanan di TV / Tablet kasir</p>
              </div>
            </div>
          </div>
          <div className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-[11px] font-mono text-slate-700 truncate">
            {displayUrl}
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => copyLink(displayUrl, "Link Display TV")}
              className="flex-1 h-8.5 text-xs font-bold gap-1.5 rounded-xl bg-white"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Salin Link</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => window.open(displayUrl, "_blank")}
              className="flex-1 h-8.5 text-xs font-bold gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Buka Display</span>
            </Button>
          </div>
        </div>
      </div>

      {/* 2. STUDIO DESAIN STAND QR & CETAK MASSAL */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
              <QrCode className="h-4 w-4 text-emerald-600" />
              <span>Studio Desain Stand QR &amp; Cetak Stiker Meja</span>
            </h3>
            <p className="text-xs text-slate-500">
              Kustomisasi desain kartu QR meja, ukuran kertas (A6 Tent Card, Lembar A4 Massal, atau Thermal 58/80mm) lalu cetak sekaligus.
            </p>
          </div>
          <Button
            type="button"
            disabled={isPrinting || tables.length === 0}
            onClick={handlePrintSelected}
            className="touch-press h-9.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black gap-1.5 rounded-xl shadow-sm"
          >
            {isPrinting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
            <span>
              Cetak {selectedIds.length > 0 ? `${effectiveSelectedTables.length} Meja Terpilih` : `Semua (${tables.length})`}
            </span>
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Form Kustomisasi */}
          <div className="lg:col-span-7 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Format &amp; Ukuran Cetak</label>
                <select
                  value={options.layout}
                  onChange={(e) =>
                    setOptions((prev) => ({ ...prev, layout: e.target.value as QrPrintLayout }))
                  }
                  className="w-full h-9.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="a4_grid_6">Lembar A4 — 6 Meja / Halaman (Siap Potong)</option>
                  <option value="a4_grid_9">Lembar A4 — 9 Stiker Mini / Halaman</option>
                  <option value="a6_tent">Stand Meja A6 (1 Meja Besar / Halaman)</option>
                  <option value="thermal_58">Printer Thermal 58mm (Struk QR)</option>
                  <option value="thermal_80">Printer Thermal 80mm (Struk QR)</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Gaya Tema Kartu</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "dark", label: "Dark Elegan" },
                      { id: "minimal", label: "Putih Clean" },
                      { id: "brand", label: "Warna Brand" },
                    ] as Array<{ id: QrCardTheme; label: string }>
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setOptions((prev) => ({ ...prev, theme: t.id }))}
                      className={`touch-press h-9.5 rounded-xl border text-[11px] font-bold transition-all cursor-pointer ${
                        options.theme === t.id
                          ? "border-emerald-600 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-500/20"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Judul Badge QR</label>
                <Input
                  value={options.headline}
                  onChange={(e) => setOptions((prev) => ({ ...prev, headline: e.target.value }))}
                  placeholder="SCAN UNTUK PESAN"
                  className="h-9 text-xs"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Instruksi Singkat</label>
                <Input
                  value={options.subtext}
                  onChange={(e) => setOptions((prev) => ({ ...prev, subtext: e.target.value }))}
                  placeholder="Arahkan kamera HP ke QR • Tanpa antre"
                  className="h-9 text-xs"
                />
              </div>
            </div>

            {/* Checklist Elemen Kartu */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { key: "showLogo" as const, label: "Logo Toko" },
                { key: "showZone" as const, label: "Area / Zona" },
                { key: "showCapacity" as const, label: "Kapasitas Kursi" },
                { key: "showWifi" as const, label: "Info Wi-Fi" },
                { key: "showUrl" as const, label: "Teks Link URL" },
                { key: "showCutLines" as const, label: "Garis Potong A4" },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/60 px-2.5 py-2 cursor-pointer hover:bg-slate-100/70"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(options[item.key])}
                    onChange={(e) =>
                      setOptions((prev) => ({ ...prev, [item.key]: e.target.checked }))
                    }
                    className="h-3.5 w-3.5 rounded accent-emerald-600 cursor-pointer"
                  />
                  <span className="text-[11px] font-semibold text-slate-700">{item.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Live Stand QR Preview */}
          <div className="lg:col-span-5 flex flex-col items-center space-y-2.5">
            <div className="w-full flex items-center justify-between text-[11px] text-slate-500 px-1">
              <span className="font-bold flex items-center gap-1 text-slate-700">
                <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                Live Preview Stand QR
              </span>
              {tables.length > 1 && (
                <select
                  value={previewTable.id}
                  onChange={(e) => setPreviewTableId(e.target.value)}
                  className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-bold text-slate-800"
                >
                  {tables.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.tableNumber}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div
              style={previewCardStyle}
              className={`w-full max-w-[270px] rounded-2xl p-5 text-center space-y-2.5 shadow-lg border transition-all ${
                options.theme === "dark"
                  ? "bg-gradient-to-b from-slate-900 via-slate-900 to-emerald-950 text-white border-slate-700"
                  : options.theme === "minimal"
                  ? "bg-white text-slate-900 border-slate-200"
                  : "text-white border-transparent"
              }`}
            >
              {options.showLogo && shopProfile?.logoUrl && (
                <img
                  src={shopProfile.logoUrl}
                  alt="Logo"
                  className="h-10 w-10 object-contain mx-auto rounded-lg bg-white p-1"
                />
              )}
              <div className="text-xs font-extrabold uppercase tracking-wider">
                {shopProfile?.shopName || "TOKO UMKM"}
              </div>
              <div
                className={`inline-block rounded-full px-2.5 py-0.5 text-[9.5px] font-black uppercase tracking-wider ${
                  options.theme === "minimal"
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "bg-white/15 text-emerald-200 border border-white/20"
                }`}
              >
                {previewTable.qrHeadline || options.headline}
              </div>

              <div className="text-2xl font-black leading-tight pt-0.5">
                {previewTable.tableNumber}
              </div>

              {(options.showZone || options.showCapacity) && (
                <div className="text-[10.5px] opacity-80 font-semibold">
                  {[
                    options.showZone && previewTable.zone ? previewTable.zone : "",
                    options.showCapacity && previewTable.capacity
                      ? `${previewTable.capacity} Kursi`
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" • ")}
                </div>
              )}

              <div className="inline-flex p-2 bg-white rounded-xl border border-slate-200 shadow-xs">
                <img
                  src={previewQrSrc}
                  alt="Preview QR"
                  className="h-36 w-36 object-contain"
                />
              </div>

              {(previewTable.qrSubtext || options.subtext) && (
                <p className="text-[10px] opacity-80 leading-snug">
                  {previewTable.qrSubtext || options.subtext}
                </p>
              )}

              {options.showWifi && posConfig.receiptWifiName && (
                <p className="text-[10px] font-semibold">
                  Wi-Fi: {posConfig.receiptWifiName}
                  {posConfig.receiptWifiPassword ? ` • ${posConfig.receiptWifiPassword}` : ""}
                </p>
              )}

              {options.showUrl && (
                <p className="text-[8.5px] font-mono opacity-65 truncate">
                  {previewUrl.replace(/^https?:\/\//, "")}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. DAFTAR PINTASAN & PILIH MEJA UNTUK CETAK MASSAL */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs sm:text-sm font-extrabold text-slate-900">
              Pilih Meja &amp; Pintasan Link Per Meja ({tables.length})
            </h4>
            <p className="text-[11px] text-slate-500">
              Centang meja yang ingin dicetak sekaligus, atau salin / bagikan link langsung tiap meja.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={selectAll}
              className="h-7.5 px-2.5 text-[11px] font-bold rounded-lg"
            >
              Pilih Semua
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={clearSelection}
              className="h-7.5 px-2.5 text-[11px] font-bold rounded-lg text-slate-500"
            >
              Reset
            </Button>
          </div>
        </div>

        {tables.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">
            Belum ada meja terdaftar. Buat meja terlebih dahulu di tab Denah &amp; Meja.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {tables.map((t) => {
              const checked = selectedIds.includes(t.id);
              const tableUrl = buildTableMenuUrl(shopProfile, t.tableNumber);
              return (
                <div
                  key={t.id}
                  className={`rounded-xl border p-3 transition-all space-y-2 ${
                    checked
                      ? "border-emerald-300 bg-emerald-50/40"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleSelect(t.id)}
                      className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                    >
                      {checked ? (
                        <CheckSquare className="h-4 w-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Square className="h-4 w-4 text-slate-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <span className="font-extrabold text-xs text-slate-900 block truncate">
                          {t.tableNumber}
                        </span>
                        <span className="text-[10px] text-slate-500 block">
                          {t.zone || "Utama"} • {t.capacity} Kursi
                        </span>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyLink(tableUrl, `Link ${t.tableNumber}`)}
                        title="Salin Link Meja"
                        className="touch-press h-7.5 w-7.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 flex items-center justify-center cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const msg = `Halo! Silakan lihat menu & pesan langsung dari *${t.tableNumber}* (${shopProfile?.shopName || "Toko Kami"}):\n${tableUrl}`;
                          window.open(
                            `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`,
                            "_blank"
                          );
                        }}
                        title="Bagikan Link via WhatsApp"
                        className="touch-press h-7.5 w-7.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 flex items-center justify-center cursor-pointer"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePrintSingle(t)}
                        title="Cetak Stand QR Meja Ini"
                        className="touch-press h-7.5 px-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800 text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Printer className="h-3 w-3" />
                        <span>QR</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
