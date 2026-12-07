"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShopPosConfig } from "@/types";
import {
  DEFAULT_WA_DEBT_TEMPLATE,
  DEFAULT_WA_LAUNDRY_TEMPLATE,
  DEFAULT_WA_RECEIPT_TEMPLATE,
} from "@/lib/posConfig";
import {
  getCategories,
  getCustomers,
  getExpenses,
  getProducts,
  getTransactions,
} from "@/services/firestore";
import {
  Database,
  Download,
  FileSpreadsheet,
  MessageSquare,
  RotateCcw,
  Type,
  SlidersHorizontal,
  Loader2,
  ArrowRight,
} from "lucide-react";
import * as XLSX from "xlsx";
import { toast } from "sonner";

interface DataPreferencesTabProps {
  activeUid: string;
  shopName: string;
  formData: any;
  setFormData: React.Dispatch<React.SetStateAction<any>>;
}

export function DataPreferencesTab({
  activeUid,
  shopName,
  formData,
  setFormData,
}: DataPreferencesTabProps) {
  const [exportingType, setExportingType] = useState<"json" | "xlsx" | null>(null);
  const posConfig: Required<ShopPosConfig> = formData.posConfig;

  const updatePosConfig = (patch: Partial<ShopPosConfig>) => {
    setFormData((prev: any) => ({
      ...prev,
      posConfig: {
        ...prev.posConfig,
        ...patch,
      },
    }));
  };

  const handleFontScaleChange = (scale: "compact" | "normal" | "comfortable") => {
    updatePosConfig({ uiFontScale: scale });
    if (typeof document !== "undefined") {
      if (scale === "normal") {
        document.documentElement.removeAttribute("data-font-scale");
      } else {
        document.documentElement.setAttribute("data-font-scale", scale);
      }
    }
  };

  const handleExportBackup = async (format: "json" | "xlsx") => {
    if (!activeUid) return;
    try {
      setExportingType(format);
      toast.loading("Mengumpulkan seluruh data toko...", { id: "backup-export" });
      const [products, categories, customers, expenses, transactions] = await Promise.all([
        getProducts(activeUid),
        getCategories(activeUid),
        getCustomers(activeUid),
        getExpenses(activeUid),
        getTransactions(activeUid, 500),
      ]);

      const safeShop = (shopName || "pos-umkm").toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const dateStr = new Date().toISOString().slice(0, 10);

      if (format === "json") {
        const payload = {
          exportedAt: new Date().toISOString(),
          shopName,
          counts: {
            products: products.length,
            categories: categories.length,
            customers: customers.length,
            expenses: expenses.length,
            transactions: transactions.length,
          },
          products,
          categories,
          customers,
          expenses,
          transactions,
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `backup-${safeShop}-${dateStr}.json`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(
          wb,
          XLSX.utils.json_to_sheet(
            products.map((p) => ({
              Nama: p.name,
              SKU: p.sku || "",
              Kategori: p.categoryName || "",
              HargaModal: p.costPrice,
              HargaJual: p.sellingPrice,
              Stok: p.stock,
              Satuan: p.unit,
            }))
          ),
          "Produk"
        );
        XLSX.utils.book_append_sheet(
          wb,
          XLSX.utils.json_to_sheet(
            transactions.map((t) => ({
              Faktur: t.invoiceNumber,
              Tanggal: t.date,
              Kasir: t.cashierName || "",
              Pelanggan: t.customerName || "",
              Metode: t.paymentMethod,
              Total: t.totalAmount,
              LabaKotor: t.grossProfit,
              Status: t.status,
            }))
          ),
          "Transaksi"
        );
        XLSX.utils.book_append_sheet(
          wb,
          XLSX.utils.json_to_sheet(
            customers.map((c) => ({
              Nama: c.name,
              WhatsApp: c.phone || "",
              Alamat: c.address || "",
              TotalBelanja: c.totalSpent,
              SisaKasbon: c.totalDebt,
            }))
          ),
          "Pelanggan"
        );
        XLSX.utils.book_append_sheet(
          wb,
          XLSX.utils.json_to_sheet(
            expenses.map((ex) => ({
              Tanggal: ex.date,
              Kategori: ex.category,
              Nominal: ex.amount,
              Keterangan: ex.description,
            }))
          ),
          "Pengeluaran"
        );
        XLSX.writeFile(wb, `backup-${safeShop}-${dateStr}.xlsx`);
      }

      toast.success(
        `Backup ${format.toUpperCase()} selesai (${products.length} produk, ${transactions.length} transaksi)!`,
        { id: "backup-export" }
      );
    } catch (err: any) {
      toast.error("Gagal export backup: " + (err?.message || "Coba lagi"), {
        id: "backup-export",
      });
    } finally {
      setExportingType(null);
    }
  };

  return (
    <div className="animate-in fade-in duration-200 space-y-5">
      {/* 1. Preferensi Ukuran Font Tampilan */}
      <Card>
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="text-sm sm:text-base flex items-center gap-2">
            <Type className="h-4 w-4 text-indigo-600" />
            <span>Ukuran Teks &amp; Kepadatan Antarmuka (UI Scale)</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Sesuaikan ukuran font aplikasi dengan kenyamanan mata Anda di HP, Tablet, atau Monitor Kasir.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid grid-cols-3 gap-2.5 text-xs">
            {(
              [
                { id: "compact", title: "Kompak", desc: "Lebih padat, muat banyak data" },
                { id: "normal", title: "Normal (Rekomendasi)", desc: "Proporsional HP & Tablet" },
                { id: "comfortable", title: "Nyaman / Besar", desc: "Teks lebih jelas dibaca" },
              ] as const
            ).map((opt) => {
              const active = posConfig.uiFontScale === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleFontScaleChange(opt.id)}
                  className={`touch-press rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                    active
                      ? "border-emerald-500 bg-emerald-50 ring-1 ring-emerald-500/20"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <span className={`font-black block ${active ? "text-emerald-800" : "text-slate-900"}`}>
                    {opt.title}
                  </span>
                  <span className="text-[10.5px] text-slate-500 block mt-0.5">{opt.desc}</span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* 2. Template Pesan WhatsApp Kustom */}
      <Card>
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="text-sm sm:text-base flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-emerald-600" />
            <span>Template Pesan WhatsApp Kustom</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Gunakan placeholder <code className="bg-slate-100 px-1 rounded">{"{nama_toko}"}</code>,{" "}
            <code className="bg-slate-100 px-1 rounded">{"{nama_pelanggan}"}</code>,{" "}
            <code className="bg-slate-100 px-1 rounded">{"{total}"}</code>,{" "}
            <code className="bg-slate-100 px-1 rounded">{"{faktur}"}</code>,{" "}
            <code className="bg-slate-100 px-1 rounded">{"{daftar_item}"}</code>. Kosongkan untuk memakai bawaan sistem.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4 space-y-4 text-xs">
          {/* Template Struk WA */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-700">Template Kirim Struk WhatsApp</label>
              <button
                type="button"
                onClick={() => updatePosConfig({ waReceiptTemplate: DEFAULT_WA_RECEIPT_TEMPLATE })}
                className="text-[10.5px] font-bold text-emerald-700 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" /> Isi Bawaan
              </button>
            </div>
            <textarea
              rows={4}
              value={posConfig.waReceiptTemplate}
              onChange={(e) => updatePosConfig({ waReceiptTemplate: e.target.value })}
              placeholder={DEFAULT_WA_RECEIPT_TEMPLATE}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-2.5 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
            />
          </div>

          {/* Template Tagihan Kasbon WA */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-700">Template Pengingat Kasbon / Piutang</label>
              <button
                type="button"
                onClick={() => updatePosConfig({ waDebtTemplate: DEFAULT_WA_DEBT_TEMPLATE })}
                className="text-[10.5px] font-bold text-emerald-700 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" /> Isi Bawaan
              </button>
            </div>
            <textarea
              rows={3}
              value={posConfig.waDebtTemplate}
              onChange={(e) => updatePosConfig({ waDebtTemplate: e.target.value })}
              placeholder={DEFAULT_WA_DEBT_TEMPLATE}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
            />
          </div>

          {/* Template Laundry Selesai */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-700">Template Notifikasi Order / Cucian Selesai</label>
              <button
                type="button"
                onClick={() => updatePosConfig({ waLaundryTemplate: DEFAULT_WA_LAUNDRY_TEMPLATE })}
                className="text-[10.5px] font-bold text-emerald-700 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" /> Isi Bawaan
              </button>
            </div>
            <textarea
              rows={3}
              value={posConfig.waLaundryTemplate}
              onChange={(e) => updatePosConfig({ waLaundryTemplate: e.target.value })}
              placeholder={DEFAULT_WA_LAUNDRY_TEMPLATE}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
            />
          </div>
        </CardContent>
      </Card>

      {/* 3. Export Backup Data Toko & Pintasan Setup Wizard */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="border-blue-200/80 bg-blue-50/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-extrabold flex items-center gap-2 text-slate-900">
              <Database className="h-4 w-4 text-blue-600" />
              <span>Export Cadangan (Backup) Data Toko</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Unduh seluruh daftar Produk, Transaksi, Pelanggan &amp; Pengeluaran Anda kapan saja dalam 1 klik.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={exportingType !== null}
              onClick={() => handleExportBackup("xlsx")}
              className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs gap-1.5"
            >
              {exportingType === "xlsx" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-3.5 w-3.5" />
              )}
              <span>Backup Excel (.xlsx)</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={exportingType !== null}
              onClick={() => handleExportBackup("json")}
              className="flex-1 bg-white font-bold text-xs gap-1.5"
            >
              {exportingType === "json" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>Backup JSON</span>
            </Button>
          </CardContent>
        </Card>

        <Card className="border-emerald-200/80 bg-emerald-50/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-extrabold flex items-center gap-2 text-slate-900">
              <SlidersHorizontal className="h-4 w-4 text-emerald-600" />
              <span>Jalankan Ulang Setup Awal / Ganti Industri</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Ingin beralih modul usaha (mis. Kuliner ke Coffee Shop/Retail) atau tambah kasir batch?
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/onboarding?edit=true" className="block">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="w-full bg-white border-emerald-300 text-emerald-900 hover:bg-emerald-50 font-bold text-xs gap-1.5"
              >
                <span>Buka Wizard Setup Awal Usaha</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
