"use client";

import React, { useState, useRef, useMemo } from "react";
import * as XLSX from "xlsx";
import { Category, Product } from "@/types";
import { createProductsBatch } from "@/services/firestore";
import { formatRupiah } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Sparkles,
  Upload,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Loader2,
  Trash2,
  Plus,
  AlertTriangle,
  CheckCircle2,
  Download,
  RefreshCw,
  ClipboardPaste,
  X,
} from "lucide-react";
import { toast } from "sonner";

export interface ExtractedProductRow {
  rowId: string;
  selected: boolean;
  name: string;
  sku: string;
  barcode: string;
  categoryId: string;
  categoryName: string;
  costPrice: number;
  sellingPrice: number;
  stock: number;
  minStockAlert: number;
  unit: string;
  description: string;
}

interface BatchImportProductsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeUid?: string;
  categories: Category[];
  onSaved: () => Promise<void> | void;
}

const ACCEPTED_FILE_TYPES =
  "image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf,.xlsx,.xls,.csv,.txt,.tsv";

const SAMPLE_WA_TEXT = `Daftar Menu Kedai:
1. Es Kopi Susu Gula Aren - 18rb (Cup)
2. Americano Iced - 15rb (Cup)
3. Matcha Latte - 22rb (Cup)
4. Roti Bakar Coklat Keju - 16rb (Porsi)
5. Kentang Goreng - 14rb (Porsi)`;

export function BatchImportProductsDialog({
  open,
  onOpenChange,
  activeUid,
  categories,
  onSaved,
}: BatchImportProductsDialogProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [inputTab, setInputTab] = useState<"file" | "text">("file");
  const [docMode, setDocMode] = useState<"menu" | "supplier">("menu");
  const [marginPct, setMarginPct] = useState<number>(30);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [rawText, setRawText] = useState<string>("");
  const [isDragging, setIsDragging] = useState(false);

  const [isExtracting, setIsExtracting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [aiSummary, setAiSummary] = useState<string>("");
  const [rows, setRows] = useState<ExtractedProductRow[]>([]);

  const selectedRows = useMemo(
    () => rows.filter((r) => r.selected && r.name.trim().length > 0),
    [rows]
  );

  const lossCount = useMemo(
    () =>
      selectedRows.filter(
        (r) => r.costPrice > 0 && r.sellingPrice > 0 && r.sellingPrice < r.costPrice
      ).length,
    [selectedRows]
  );

  const allSelected = rows.length > 0 && rows.every((r) => r.selected);

  const resetForm = () => {
    setSelectedFile(null);
    setRawText("");
    setAiSummary("");
    setRows([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen && !isExtracting && !isSaving) {
      resetForm();
    }
    onOpenChange(nextOpen);
  };

  const handleFilePick = (file: File | null | undefined) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      toast.error("Ukuran file maksimal 8 MB.");
      return;
    }
    setSelectedFile(file);
  };

  const handleDownloadTemplate = () => {
    const sampleData = [
      {
        "Nama Produk": "Es Kopi Susu Gula Aren",
        Kategori: categories[0]?.name || "Minuman",
        "Harga Modal": 9000,
        "Harga Jual": 18000,
        Stok: 25,
        Satuan: "Cup",
        SKU: "KP-001",
        Barcode: "",
        Keterangan: "Best seller",
      },
      {
        "Nama Produk": "Roti Bakar Coklat Keju",
        Kategori: categories[1]?.name || "Makanan",
        "Harga Modal": 8000,
        "Harga Jual": 16000,
        Stok: 15,
        Satuan: "Porsi",
        SKU: "RT-001",
        Barcode: "",
        Keterangan: "",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template Produk");
    XLSX.writeFile(wb, "Template_Import_Produk_POS_UMKM.xlsx");
    toast.success("Template Excel berhasil diunduh.");
  };

  const handleExtract = async () => {
    if (inputTab === "file" && !selectedFile) {
      toast.error("Pilih atau seret file terlebih dahulu.");
      return;
    }
    if (inputTab === "text" && !rawText.trim()) {
      toast.error("Tempel teks daftar produk atau menu terlebih dahulu.");
      return;
    }

    try {
      setIsExtracting(true);
      toast.loading("AI sedang membaca dan mengekstrak daftar produk...", {
        id: "ai-extract-products",
      });

      const formData = new FormData();
      if (inputTab === "file" && selectedFile) {
        formData.append("file", selectedFile);
      }
      if (rawText.trim()) {
        formData.append("rawText", rawText.trim());
      }
      formData.append("docMode", docMode);
      formData.append("marginPct", String(marginPct));
      formData.append(
        "categories",
        JSON.stringify(categories.map((c) => ({ id: c.id, name: c.name })))
      );

      const response = await fetch("/api/ai/extract-products", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Gagal mengekstrak produk dari sumber ini.");
      }

      const extracted: ExtractedProductRow[] = (data.items || []).map(
        (item: Record<string, unknown>, idx: number) => ({
          rowId: `ai_${Date.now()}_${idx}`,
          selected: true,
          name: String(item.name || ""),
          sku: String(item.sku || ""),
          barcode: String(item.barcode || ""),
          categoryId: String(item.categoryId || ""),
          categoryName: String(item.categoryName || ""),
          costPrice: Number(item.costPrice) || 0,
          sellingPrice: Number(item.sellingPrice) || 0,
          stock: Number(item.stock) || 0,
          minStockAlert: Number(item.minStockAlert) || 5,
          unit: String(item.unit || "Pcs"),
          description: String(item.description || ""),
        })
      );

      if (extracted.length === 0) {
        toast.warning("AI tidak menemukan item produk pada file/teks tersebut.", {
          id: "ai-extract-products",
        });
        return;
      }

      setRows(extracted);
      setAiSummary(data.summary || `Berhasil membaca ${extracted.length} produk.`);
      toast.success(`✨ ${extracted.length} produk berhasil dibaca! Silakan tinjau sebelum disimpan.`, {
        id: "ai-extract-products",
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan saat membaca dokumen.";
      toast.error(msg, { id: "ai-extract-products" });
    } finally {
      setIsExtracting(false);
    }
  };

  const updateRow = <K extends keyof ExtractedProductRow>(
    rowId: string,
    field: K,
    value: ExtractedProductRow[K]
  ) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.rowId !== rowId) return row;
        if (field === "categoryId") {
          const matched = categories.find((c) => c.id === value);
          return {
            ...row,
            categoryId: String(value),
            categoryName: matched?.name || "",
          };
        }
        return { ...row, [field]: value };
      })
    );
  };

  const removeRow = (rowId: string) => {
    setRows((prev) => prev.filter((r) => r.rowId !== rowId));
  };

  const addEmptyRow = () => {
    setRows((prev) => [
      ...prev,
      {
        rowId: `manual_${Date.now()}`,
        selected: true,
        name: "",
        sku: "",
        barcode: "",
        categoryId: categories[0]?.id || "",
        categoryName: categories[0]?.name || "",
        costPrice: 0,
        sellingPrice: 0,
        stock: 10,
        minStockAlert: 5,
        unit: "Pcs",
        description: "",
      },
    ]);
  };

  const toggleSelectAll = () => {
    const next = !allSelected;
    setRows((prev) => prev.map((r) => ({ ...r, selected: next })));
  };

  const handleSaveBatch = async () => {
    if (!activeUid) {
      toast.error("Sesi toko tidak ditemukan. Silakan muat ulang halaman.");
      return;
    }
    if (selectedRows.length === 0) {
      toast.error("Pilih minimal 1 produk yang memiliki nama untuk disimpan.");
      return;
    }

    try {
      setIsSaving(true);
      toast.loading(`Menyimpan ${selectedRows.length} produk ke katalog...`, {
        id: "ai-save-batch",
      });

      const payload: Array<Omit<Product, "id">> = selectedRows.map((row) => {
        const matchedCategory = categories.find((c) => c.id === row.categoryId);
        return {
          name: row.name.trim(),
          costPrice: Math.max(0, Number(row.costPrice) || 0),
          sellingPrice: Math.max(0, Number(row.sellingPrice) || 0),
          stock: Math.max(0, Number(row.stock) || 0),
          minStockAlert: Math.max(0, Number(row.minStockAlert) || 5),
          unit: row.unit.trim() || "Pcs",
          isAvailable: true,
          ...(row.sku.trim() ? { sku: row.sku.trim() } : {}),
          ...(row.barcode.trim() ? { barcode: row.barcode.trim() } : {}),
          ...(matchedCategory
            ? { categoryId: matchedCategory.id, categoryName: matchedCategory.name }
            : {}),
          ...(row.description.trim() ? { description: row.description.trim() } : {}),
        };
      });

      const savedCount = await createProductsBatch(activeUid, payload);
      toast.success(`✅ ${savedCount} produk berhasil ditambahkan ke katalog!`, {
        id: "ai-save-batch",
      });

      resetForm();
      onOpenChange(false);
      await onSaved();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal menyimpan batch produk.";
      toast.error(msg, { id: "ai-save-batch" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-5xl w-[calc(100vw-1rem)] sm:w-[95vw] max-h-[calc(100dvh-1.25rem)] sm:max-h-[90dvh] flex flex-col gap-0 p-0 overflow-hidden">
        <DialogHeader className="px-4 sm:px-5 pt-4 sm:pt-5 pb-3 border-b border-slate-100 bg-gradient-to-r from-emerald-50/70 via-white to-teal-50/50 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <div>
              <DialogTitle className="flex items-center gap-2 text-base sm:text-lg font-extrabold text-slate-900">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                  <Sparkles className="h-4 w-4" />
                </span>
                Import Batch Produk dengan AI
              </DialogTitle>
              <p className="text-xs text-slate-500 mt-1">
                Baca cepat dari Foto Menu/Nota, PDF, Excel, CSV, atau daftar teks WhatsApp dalam hitungan detik.
              </p>
            </div>
            <Badge
              variant="outline"
              className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px] font-semibold"
            >
              Gemini 3.5 Flash Lite
            </Badge>
          </div>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-5 py-4 space-y-4">
          {/* LANGKAH 1: INPUT SUMBER (Tampil penuh jika belum ada hasil, atau ringkas jika sudah diekstrak) */}
          {rows.length === 0 ? (
            <div className="space-y-4">
              {/* Pilihan Mode Dokumen */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setDocMode("menu")}
                  className={`text-left rounded-xl border p-3.5 transition-all ${
                    docMode === "menu"
                      ? "border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/20"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">
                      📋 Daftar Menu / Katalog Harga Jual
                    </span>
                    {docMode === "menu" && (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Cocok untuk foto daftar menu, file Excel katalog, atau list harga jual.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setDocMode("supplier")}
                  className={`text-left rounded-xl border p-3.5 transition-all ${
                    docMode === "supplier"
                      ? "border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/20"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">
                      🧾 Nota Kulakan / Harga Supplier
                    </span>
                    {docMode === "supplier" && (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Harga dianggap Harga Modal (HPP) & harga jual otomatis disarankan sesuai margin.
                  </p>
                </button>
              </div>

              {docMode === "supplier" && (
                <div className="flex flex-wrap items-center gap-3 rounded-xl bg-amber-50/80 border border-amber-200 px-3.5 py-2.5">
                  <span className="text-xs font-semibold text-amber-900">
                    Target Margin Harga Jual Otomatis:
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="number"
                      min={0}
                      max={500}
                      value={marginPct}
                      onChange={(e) => setMarginPct(Math.max(0, Number(e.target.value) || 0))}
                      className="w-20 h-8 text-xs font-bold bg-white"
                    />
                    <span className="text-xs font-bold text-amber-900">%</span>
                  </div>
                  <span className="text-[11px] text-amber-700">
                    (Dibulatkan wajar ke kelipatan Rp 500)
                  </span>
                </div>
              )}

              {/* Tab Sumber: Upload File vs Tempel Teks */}
              <div className="flex items-center justify-between flex-wrap gap-2 border-b border-slate-200 pb-2">
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={inputTab === "file" ? "default" : "outline"}
                    onClick={() => setInputTab("file")}
                    className="h-8 text-xs gap-1.5"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Upload File
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={inputTab === "text" ? "default" : "outline"}
                    onClick={() => setInputTab("text")}
                    className="h-8 text-xs gap-1.5"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" />
                    Tempel Teks / WA
                  </Button>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={handleDownloadTemplate}
                  className="h-8 text-xs text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  Template Excel (.xlsx)
                </Button>
              </div>

              {inputTab === "file" ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    handleFilePick(e.dataTransfer.files?.[0]);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-all ${
                    isDragging
                      ? "border-emerald-500 bg-emerald-50"
                      : selectedFile
                      ? "border-emerald-400 bg-emerald-50/40"
                      : "border-slate-300 bg-slate-50/60 hover:border-emerald-400 hover:bg-emerald-50/30"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={ACCEPTED_FILE_TYPES}
                    onChange={(e) => handleFilePick(e.target.files?.[0])}
                    className="hidden"
                  />

                  {selectedFile ? (
                    <div className="flex flex-col items-center gap-2">
                      <div className="h-12 w-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                        <FileSpreadsheet className="h-6 w-6" />
                      </div>
                      <p className="text-sm font-bold text-slate-900 break-all">
                        {selectedFile.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {(selectedFile.size / 1024).toFixed(1)} KB • Klik untuk ganti file
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = "";
                        }}
                        className="h-7 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 mt-1"
                      >
                        <X className="h-3.5 w-3.5 mr-1" />
                        Hapus File
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2.5">
                      <div className="flex items-center gap-2 text-emerald-600">
                        <div className="h-10 w-10 rounded-xl bg-emerald-100 flex items-center justify-center">
                          <ImageIcon className="h-5 w-5" />
                        </div>
                        <div className="h-10 w-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
                          <FileSpreadsheet className="h-5 w-5" />
                        </div>
                        <div className="h-10 w-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
                          <FileText className="h-5 w-5" />
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-800">
                          Klik atau seret file ke area ini
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          Mendukung <strong>Foto Menu / Nota</strong> (JPG, PNG, WebP),{" "}
                          <strong>PDF</strong>, <strong>Excel</strong> (.xlsx, .xls),{" "}
                          <strong>CSV</strong>, dan <strong>TXT</strong> (maks. 8 MB)
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">
                      Tempel Daftar Produk / Pesan WhatsApp / Tabel Teks
                    </label>
                    <button
                      type="button"
                      onClick={() => setRawText(SAMPLE_WA_TEXT)}
                      className="text-[11px] font-semibold text-emerald-600 hover:underline"
                    >
                      Isi Contoh Daftar
                    </button>
                  </div>
                  <textarea
                    rows={7}
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    placeholder={`Contoh:\nEs Kopi Susu - 18.000\nNasi Goreng Spesial - 25rb (Porsi)\nTeh Manis Dingin - 6k`}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              )}

              <div className="flex justify-end pt-1">
                <Button
                  type="button"
                  onClick={handleExtract}
                  disabled={
                    isExtracting ||
                    (inputTab === "file" && !selectedFile) ||
                    (inputTab === "text" && !rawText.trim())
                  }
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-10 px-5 gap-2 shadow-sm"
                >
                  {isExtracting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Membaca dengan AI...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Scan & Ekstrak Produk
                    </>
                  )}
                </Button>
              </div>
            </div>
          ) : (
            /* LANGKAH 2: PREVIEW & EDIT BATCH TABLE */
            <div className="space-y-3">
              {/* Info Banner & Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-emerald-900">
                    ✨ {aiSummary}
                  </p>
                  <p className="text-[11px] text-emerald-700">
                    Periksa nama, kategori, harga modal, harga jual, dan stok. Anda bisa edit langsung sebelum disimpan.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={addEmptyRow}
                    className="h-8 text-xs bg-white gap-1"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Baris
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setRows([]);
                      setAiSummary("");
                    }}
                    className="h-8 text-xs bg-white gap-1"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Scan Ulang
                  </Button>
                </div>
              </div>

              {lossCount > 0 && (
                <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                  <span>
                    Ada <strong>{lossCount} produk</strong> dengan Harga Jual lebih kecil dari Harga Modal. Pastikan harga sudah sesuai agar tidak rugi.
                  </span>
                </div>
              )}

              {/* Tabel Desktop */}
              <div className="hidden md:block rounded-xl border border-slate-200 overflow-x-auto bg-white">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="p-2.5 text-center w-9">
                        <input
                          type="checkbox"
                          checked={allSelected}
                          onChange={toggleSelectAll}
                          className="h-4 w-4 rounded accent-emerald-600 cursor-pointer"
                        />
                      </th>
                      <th className="p-2.5 text-left font-bold min-w-[180px]">Nama Produk</th>
                      <th className="p-2.5 text-left font-bold min-w-[130px]">Kategori</th>
                      <th className="p-2.5 text-right font-bold w-28">Modal (Rp)</th>
                      <th className="p-2.5 text-right font-bold w-28">Jual (Rp)</th>
                      <th className="p-2.5 text-right font-bold w-20">Stok</th>
                      <th className="p-2.5 text-left font-bold w-24">Satuan</th>
                      <th className="p-2.5 text-left font-bold w-24">SKU</th>
                      <th className="p-2.5 text-center w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((row) => {
                      const isLoss =
                        row.costPrice > 0 &&
                        row.sellingPrice > 0 &&
                        row.sellingPrice < row.costPrice;
                      return (
                        <tr
                          key={row.rowId}
                          className={`${
                            !row.selected
                              ? "opacity-50 bg-slate-50/50"
                              : isLoss
                              ? "bg-amber-50/40"
                              : "hover:bg-slate-50/60"
                          }`}
                        >
                          <td className="p-2 text-center">
                            <input
                              type="checkbox"
                              checked={row.selected}
                              onChange={(e) =>
                                updateRow(row.rowId, "selected", e.target.checked)
                              }
                              className="h-4 w-4 rounded accent-emerald-600 cursor-pointer"
                            />
                          </td>
                          <td className="p-1.5">
                            <Input
                              value={row.name}
                              onChange={(e) => updateRow(row.rowId, "name", e.target.value)}
                              placeholder="Nama produk..."
                              className="h-8 text-xs font-semibold"
                            />
                          </td>
                          <td className="p-1.5">
                            <select
                              value={row.categoryId}
                              onChange={(e) =>
                                updateRow(row.rowId, "categoryId", e.target.value)
                              }
                              className="w-full h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-emerald-500 focus:outline-none"
                            >
                              <option value="">Umum</option>
                              {categories.map((cat) => (
                                <option key={cat.id} value={cat.id}>
                                  {cat.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-1.5">
                            <Input
                              type="number"
                              min={0}
                              value={row.costPrice || ""}
                              onChange={(e) =>
                                updateRow(
                                  row.rowId,
                                  "costPrice",
                                  Math.max(0, Number(e.target.value) || 0)
                                )
                              }
                              className="h-8 text-xs text-right"
                            />
                          </td>
                          <td className="p-1.5">
                            <Input
                              type="number"
                              min={0}
                              value={row.sellingPrice || ""}
                              onChange={(e) =>
                                updateRow(
                                  row.rowId,
                                  "sellingPrice",
                                  Math.max(0, Number(e.target.value) || 0)
                                )
                              }
                              className={`h-8 text-xs text-right font-bold ${
                                isLoss ? "border-amber-400 text-amber-800" : "text-emerald-700"
                              }`}
                            />
                          </td>
                          <td className="p-1.5">
                            <Input
                              type="number"
                              min={0}
                              value={row.stock}
                              onChange={(e) =>
                                updateRow(
                                  row.rowId,
                                  "stock",
                                  Math.max(0, Number(e.target.value) || 0)
                                )
                              }
                              className="h-8 text-xs text-right"
                            />
                          </td>
                          <td className="p-1.5">
                            <Input
                              value={row.unit}
                              onChange={(e) => updateRow(row.rowId, "unit", e.target.value)}
                              className="h-8 text-xs"
                            />
                          </td>
                          <td className="p-1.5">
                            <Input
                              value={row.sku}
                              onChange={(e) => updateRow(row.rowId, "sku", e.target.value)}
                              placeholder="-"
                              className="h-8 text-xs"
                            />
                          </td>
                          <td className="p-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => removeRow(row.rowId)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md hover:bg-rose-50"
                              title="Hapus baris"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Kartu Mobile */}
              <div className="md:hidden space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded accent-emerald-600"
                    />
                    Pilih Semua ({selectedRows.length}/{rows.length})
                  </label>
                </div>
                {rows.map((row) => {
                  const isLoss =
                    row.costPrice > 0 &&
                    row.sellingPrice > 0 &&
                    row.sellingPrice < row.costPrice;
                  return (
                    <div
                      key={row.rowId}
                      className={`rounded-xl border p-3 space-y-2.5 bg-white ${
                        !row.selected
                          ? "opacity-55 border-slate-200"
                          : isLoss
                          ? "border-amber-300 bg-amber-50/30"
                          : "border-slate-200"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={row.selected}
                          onChange={(e) =>
                            updateRow(row.rowId, "selected", e.target.checked)
                          }
                          className="h-4 w-4 rounded accent-emerald-600 shrink-0"
                        />
                        <Input
                          value={row.name}
                          onChange={(e) => updateRow(row.rowId, "name", e.target.value)}
                          placeholder="Nama produk..."
                          className="h-8 text-xs font-bold flex-1"
                        />
                        <button
                          type="button"
                          onClick={() => removeRow(row.rowId)}
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="text-[10px] font-semibold text-slate-500">
                            Harga Modal
                          </span>
                          <Input
                            type="number"
                            min={0}
                            value={row.costPrice || ""}
                            onChange={(e) =>
                              updateRow(
                                row.rowId,
                                "costPrice",
                                Math.max(0, Number(e.target.value) || 0)
                              )
                            }
                            className="h-8 text-xs"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] font-semibold text-slate-500">
                            Harga Jual
                          </span>
                          <Input
                            type="number"
                            min={0}
                            value={row.sellingPrice || ""}
                            onChange={(e) =>
                              updateRow(
                                row.rowId,
                                "sellingPrice",
                                Math.max(0, Number(e.target.value) || 0)
                              )
                            }
                            className="h-8 text-xs font-bold text-emerald-700"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <span className="text-[10px] font-semibold text-slate-500">
                            Kategori
                          </span>
                          <select
                            value={row.categoryId}
                            onChange={(e) =>
                              updateRow(row.rowId, "categoryId", e.target.value)
                            }
                            className="w-full h-8 rounded-md border border-slate-200 bg-white px-1.5 text-[11px]"
                          >
                            <option value="">Umum</option>
                            {categories.map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <span className="text-[10px] font-semibold text-slate-500">Stok</span>
                          <Input
                            type="number"
                            min={0}
                            value={row.stock}
                            onChange={(e) =>
                              updateRow(
                                row.rowId,
                                "stock",
                                Math.max(0, Number(e.target.value) || 0)
                              )
                            }
                            className="h-8 text-xs"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] font-semibold text-slate-500">
                            Satuan
                          </span>
                          <Input
                            value={row.unit}
                            onChange={(e) => updateRow(row.rowId, "unit", e.target.value)}
                            className="h-8 text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <DialogFooter className="px-4 sm:px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-slate-100 bg-slate-50/70 flex flex-row items-center justify-between gap-2 shrink-0">
          <div className="text-xs text-slate-500 hidden sm:block">
            {rows.length > 0 ? (
              <span>
                Terpilih:{" "}
                <strong className="text-slate-900">{selectedRows.length} produk</strong> • Total
                nilai jual:{" "}
                <strong className="text-emerald-700">
                  {formatRupiah(
                    selectedRows.reduce((acc, r) => acc + r.sellingPrice * Math.max(1, r.stock), 0)
                  )}
                </strong>
              </span>
            ) : (
              <span>Data tidak langsung tersimpan — Anda bisa meninjau & mengedit dulu.</span>
            )}
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleClose(false)}
              disabled={isExtracting || isSaving}
            >
              Tutup
            </Button>
            {rows.length > 0 && (
              <Button
                type="button"
                size="sm"
                onClick={handleSaveBatch}
                disabled={isSaving || selectedRows.length === 0}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5 shadow-sm"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Simpan {selectedRows.length} Produk
                  </>
                )}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
