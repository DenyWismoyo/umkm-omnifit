"use client";

import React, { useState, useEffect, useMemo } from "react";
import * as XLSX from "xlsx";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAuth } from "@/context/AuthContext";
import {
  getTransactions,
  getExpenses,
  getProducts,
  getShifts,
} from "@/services/firestore";
import { Transaction, Expense, Product, CashierShift } from "@/types";
import { formatRupiah } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/common/PageHeader";
import { FeatureGate } from "@/components/common/FeatureGate";
import { DataTable } from "@/components/shared/data-display/DataTable";
import { ColumnDef } from "@tanstack/react-table";
import {
  Download,
  FileSpreadsheet,
  Calendar,
  TrendingUp,
  Loader2,
  PieChart as PieIcon,
  Eye,
  Ban,
  Sparkles,
  Clock,
  Award,
  AlertTriangle,
  Wallet,
  CheckCircle2,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { ReceiptModal } from "@/components/pos/ReceiptModal";
import { VoidTransactionModal } from "@/components/reports/VoidTransactionModal";
import { toast } from "sonner";

interface AiInsightsResult {
  headline: string;
  healthScore: number;
  highlights: string[];
  warnings: string[];
  actionPlan: string[];
}

export default function ReportsPage() {
  const { user, storeOwnerUid, shopProfile, activeIndustry, activeCashier } = useAuth();
  const activeUid = storeOwnerUid || user?.uid;

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [shifts, setShifts] = useState<CashierShift[]>([]);
  const [loading, setLoading] = useState(true);

  // Tab view
  const [activeTab, setActiveTab] = useState<"overview" | "products" | "transactions" | "shifts">(
    "overview"
  );

  // Date Filter Preset
  const [presetFilter, setPresetFilter] = useState<string>("this_month");
  const [startDate, setStartDate] = useState<string>(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState<string>(new Date().toISOString().slice(0, 10));

  // Modals
  const [selectedTrx, setSelectedTrx] = useState<Transaction | null>(null);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [voidTargetTrx, setVoidTargetTrx] = useState<Transaction | null>(null);
  const [isVoidOpen, setIsVoidOpen] = useState(false);

  // AI Analis Bisnis
  const [aiInsights, setAiInsights] = useState<AiInsightsResult | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  const loadReportData = async () => {
    if (!activeUid) return;
    try {
      setLoading(true);
      const [trxList, expList, prodList, shiftList] = await Promise.all([
        getTransactions(activeUid, 1000),
        getExpenses(activeUid),
        getProducts(activeUid),
        getShifts(activeUid, 30),
      ]);
      setTransactions(trxList);
      setExpenses(expList);
      setProducts(prodList);
      setShifts(shiftList);
    } catch (err) {
      console.error(err);
      toast.error("Gagal memuat data laporan.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReportData();
  }, [activeUid]);

  const handlePresetChange = (preset: string) => {
    setPresetFilter(preset);
    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);

    if (preset === "today") {
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (preset === "7days") {
      const past7 = new Date();
      past7.setDate(past7.getDate() - 6);
      setStartDate(past7.toISOString().slice(0, 10));
      setEndDate(todayStr);
    } else if (preset === "this_month") {
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
      setStartDate(firstDay.toISOString().slice(0, 10));
      setEndDate(todayStr);
    }
  };

  // Semua transaksi dalam rentang tanggal (termasuk VOID untuk riwayat audit)
  const filteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      const d = t.date ? t.date.slice(0, 10) : "";
      return d >= startDate && d <= endDate;
    });
  }, [transactions, startDate, endDate]);

  // Transaksi valid (tidak termasuk VOID/cancelled) untuk kalkulasi omzet & laba akurat
  const validTransactions = useMemo(
    () => filteredTransactions.filter((t) => t.status !== "cancelled"),
    [filteredTransactions]
  );

  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      const d = e.date ? e.date.slice(0, 10) : "";
      return d >= startDate && d <= endDate;
    });
  }, [expenses, startDate, endDate]);

  const totalRevenue = useMemo(
    () => validTransactions.reduce((acc, t) => acc + (t.totalAmount || 0), 0),
    [validTransactions]
  );
  const totalCost = useMemo(
    () => validTransactions.reduce((acc, t) => acc + (t.totalCost || 0), 0),
    [validTransactions]
  );
  const totalGrossProfit = totalRevenue - totalCost;
  const totalExpense = useMemo(
    () => filteredExpenses.reduce((acc, e) => acc + (e.amount || 0), 0),
    [filteredExpenses]
  );
  const totalNetProfit = totalGrossProfit - totalExpense;

  // Grafik Tren Harian
  const chartData = useMemo(() => {
    const dailyMap: Record<string, { date: string; omzet: number; laba: number }> = {};
    validTransactions.forEach((t) => {
      const day = t.date ? t.date.slice(0, 10) : "N/A";
      if (!dailyMap[day]) dailyMap[day] = { date: day, omzet: 0, laba: 0 };
      dailyMap[day].omzet += t.totalAmount || 0;
      dailyMap[day].laba += t.grossProfit || 0;
    });
    return Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date));
  }, [validTransactions]);

  // Grafik Jam Ramai (Peak Hour)
  const peakHourData = useMemo(() => {
    const hours = Array.from({ length: 24 }, (_, h) => ({
      hour: `${String(h).padStart(2, "0")}:00`,
      transaksi: 0,
      omzet: 0,
    }));
    validTransactions.forEach((t) => {
      const h = new Date(t.date).getHours();
      if (hours[h]) {
        hours[h].transaksi += 1;
        hours[h].omzet += t.totalAmount || 0;
      }
    });
    return hours.filter((h) => h.transaksi > 0);
  }, [validTransactions]);

  // Porsi Metode Pembayaran
  const paymentMethodData = useMemo(() => {
    const map: Record<string, number> = { cash: 0, qris: 0, transfer: 0, debt: 0 };
    validTransactions.forEach((t) => {
      if (map[t.paymentMethod] !== undefined) {
        map[t.paymentMethod] += t.totalAmount || 0;
      }
    });
    return [
      { name: "Tunai", value: map.cash, color: "#10b981" },
      { name: "QRIS", value: map.qris, color: "#06b6d4" },
      { name: "Transfer", value: map.transfer, color: "#3b82f6" },
      { name: "Kasbon", value: map.debt, color: "#f59e0b" },
    ].filter((item) => item.value > 0);
  }, [validTransactions]);

  // Produk Terlaris & Dead Stock
  const { topProducts, deadStockProducts } = useMemo(() => {
    const map = new Map<
      string,
      { productId: string; name: string; qty: number; revenue: number; profit: number }
    >();
    const soldIds = new Set<string>();

    validTransactions.forEach((t) => {
      (t.items || []).forEach((it) => {
        if (it.productId) soldIds.add(it.productId);
        const key = it.productId || it.productName;
        const cur = map.get(key) || {
          productId: it.productId,
          name: it.productName,
          qty: 0,
          revenue: 0,
          profit: 0,
        };
        const itemCost = (it.costPrice || 0) * (it.quantity || 0);
        cur.qty += it.quantity || 0;
        cur.revenue += it.subtotal || 0;
        cur.profit += (it.subtotal || 0) - itemCost;
        map.set(key, cur);
      });
    });

    const sortedTop = Array.from(map.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 15);
    const dead = products.filter((p) => !soldIds.has(p.id) && p.stock > 0).slice(0, 20);

    return { topProducts: sortedTop, deadStockProducts: dead };
  }, [validTransactions, products]);

  // Export Excel Multi-Sheet (.xlsx)
  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    const summarySheet = XLSX.utils.json_to_sheet([
      { Metrik: "Nama Toko", Nilai: shopProfile?.shopName || "POS UMKM" },
      { Metrik: "Periode", Nilai: `${startDate} s/d ${endDate}` },
      { Metrik: "Total Transaksi Valid", Nilai: validTransactions.length },
      { Metrik: "Total Omzet (Rp)", Nilai: totalRevenue },
      { Metrik: "Total HPP / Modal (Rp)", Nilai: totalCost },
      { Metrik: "Laba Kotor (Rp)", Nilai: totalGrossProfit },
      { Metrik: "Total Pengeluaran Operasional (Rp)", Nilai: totalExpense },
      { Metrik: "Laba Bersih Akhir (Rp)", Nilai: totalNetProfit },
    ]);
    XLSX.utils.book_append_sheet(wb, summarySheet, "Ringkasan Laba Rugi");

    const trxSheet = XLSX.utils.json_to_sheet(
      filteredTransactions.map((t) => ({
        "No Faktur": t.invoiceNumber,
        Status: t.status === "cancelled" ? "VOID" : t.status.toUpperCase(),
        Tanggal: new Date(t.date).toLocaleString("id-ID"),
        Kasir: t.cashierName || shopProfile?.ownerName || "Admin",
        Pelanggan: t.customerName || "Umum",
        Metode: t.paymentMethod.toUpperCase(),
        Item: t.itemCount,
        Subtotal: t.subtotal,
        Diskon: t.discount,
        Pajak: t.taxAmount,
        "Total Omzet": t.totalAmount,
        "Modal (HPP)": t.totalCost,
        "Laba Kotor": t.grossProfit,
        "Alasan Void": t.voidReason || "",
      }))
    );
    XLSX.utils.book_append_sheet(wb, trxSheet, "Transaksi");

    const expSheet = XLSX.utils.json_to_sheet(
      filteredExpenses.map((e) => ({
        Tanggal: new Date(e.date).toLocaleDateString("id-ID"),
        Kategori: e.category,
        Keterangan: e.description,
        Nominal: e.amount,
        Metode: e.paymentMethod || "cash",
      }))
    );
    XLSX.utils.book_append_sheet(wb, expSheet, "Pengeluaran");

    const topSheet = XLSX.utils.json_to_sheet(
      topProducts.map((p, i) => ({
        Peringkat: i + 1,
        "Nama Produk": p.name,
        "Terjual (Unit)": p.qty,
        "Total Omzet": p.revenue,
        "Estimasi Laba": p.profit,
      }))
    );
    XLSX.utils.book_append_sheet(wb, topSheet, "Produk Terlaris");

    XLSX.writeFile(
      wb,
      `Laporan_Lengkap_${(shopProfile?.shopName || "POS_UMKM").replace(/\s+/g, "_")}_${startDate}_${endDate}.xlsx`
    );
    toast.success("Laporan Excel (.xlsx) multi-sheet berhasil diunduh!");
  };

  // Export CSV (Legacy quick export)
  const handleExportCSV = () => {
    if (filteredTransactions.length === 0) {
      toast.error("Tidak ada data transaksi untuk diekspor.");
      return;
    }
    const headers = [
      "No Faktur",
      "Status",
      "Tanggal",
      "Jumlah Item",
      "Metode",
      "Pelanggan",
      "Total Omzet",
      "HPP",
      "Laba Kotor",
    ];
    const rows = filteredTransactions.map((t) => [
      `"${t.invoiceNumber}"`,
      `"${t.status === "cancelled" ? "VOID" : "VALID"}"`,
      `"${new Date(t.date).toLocaleString("id-ID")}"`,
      t.itemCount,
      `"${t.paymentMethod.toUpperCase()}"`,
      `"${t.customerName || "Umum"}"`,
      t.totalAmount,
      t.totalCost,
      t.grossProfit,
    ]);
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `Laporan_POS_${startDate}_${endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("File CSV berhasil diunduh!");
  };

  // Panggil AI Analis Bisnis (Gemini 3.5 Flash Lite)
  const handleRunAiInsights = async () => {
    try {
      setLoadingAi(true);
      toast.loading("AI Analis Bisnis sedang membedah performa toko Anda...", {
        id: "ai-insights",
      });
      const res = await fetch("/api/ai/business-insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopName: shopProfile?.shopName || "Toko UMKM",
          industry: activeIndustry,
          period: `${startDate} s/d ${endDate}`,
          kpi: {
            totalTransactions: validTransactions.length,
            voidedTransactions: filteredTransactions.length - validTransactions.length,
            totalRevenue,
            totalCost,
            totalGrossProfit,
            grossMarginPct: totalRevenue > 0 ? Math.round((totalGrossProfit / totalRevenue) * 100) : 0,
            totalExpense,
            totalNetProfit,
          },
          topProducts: topProducts.slice(0, 8),
          deadStockSample: deadStockProducts.slice(0, 8).map((p) => ({
            name: p.name,
            stock: p.stock,
            sellingPrice: p.sellingPrice,
          })),
          peakHours: [...peakHourData].sort((a, b) => b.transaksi - a.transaksi).slice(0, 5),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Gagal menganalisa laporan.");
      setAiInsights(data.insights);
      toast.success("✨ Analisa Bisnis AI siap dibaca!", { id: "ai-insights" });
    } catch (err: any) {
      toast.error(err?.message || "Gagal memuat analisa AI.", { id: "ai-insights" });
    } finally {
      setLoadingAi(false);
    }
  };

  const columns: ColumnDef<Transaction>[] = [
    {
      accessorKey: "invoiceNumber",
      header: "No. Faktur",
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <span
            className={`font-bold font-mono ${
              row.original.status === "cancelled"
                ? "line-through text-slate-400"
                : "text-slate-900"
            }`}
          >
            {row.original.invoiceNumber}
          </span>
          {row.original.status === "cancelled" && (
            <Badge variant="destructive" className="text-[9px] px-1.5 py-0">
              VOID
            </Badge>
          )}
        </div>
      ),
    },
    {
      accessorKey: "date",
      header: "Waktu",
      cell: ({ row }) => (
        <span className="text-slate-600 text-xs">
          {new Date(row.original.date).toLocaleString("id-ID", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </span>
      ),
    },
    {
      accessorKey: "customerName",
      header: "Pelanggan",
      cell: ({ row }) => (
        <span className="text-slate-800 font-medium text-xs">
          {row.original.customerName || "-"}
        </span>
      ),
    },
    {
      accessorKey: "paymentMethod",
      header: "Metode",
      cell: ({ row }) => (
        <Badge
          variant={row.original.paymentMethod === "debt" ? "warning" : "default"}
          className="text-[9px] uppercase"
        >
          {row.original.paymentMethod}
        </Badge>
      ),
    },
    {
      accessorKey: "totalAmount",
      header: () => <div className="text-right">Omzet</div>,
      cell: ({ row }) => (
        <div
          className={`text-right font-bold ${
            row.original.status === "cancelled"
              ? "line-through text-slate-400"
              : "text-slate-900"
          }`}
        >
          {formatRupiah(row.original.totalAmount)}
        </div>
      ),
    },
    {
      accessorKey: "grossProfit",
      header: () => <div className="text-right">Laba Kotor</div>,
      cell: ({ row }) => (
        <div
          className={`text-right font-black ${
            row.original.status === "cancelled" ? "text-slate-400" : "text-emerald-700"
          }`}
        >
          {row.original.status === "cancelled"
            ? "Rp 0"
            : `+${formatRupiah(row.original.grossProfit)}`}
        </div>
      ),
    },
    {
      id: "actions",
      header: () => <div className="text-right">Aksi</div>,
      cell: ({ row }) => {
        const trx = row.original;
        return (
          <div className="flex justify-end gap-1">
            <Button
              variant="ghost"
              size="iconSm"
              onClick={() => {
                setSelectedTrx(trx);
                setIsReceiptOpen(true);
              }}
              title="Lihat / Cetak Struk"
              className="touch-press"
            >
              <Eye className="h-4 w-4 text-slate-500 hover:text-emerald-600" />
            </Button>
            {trx.status !== "cancelled" && (
              <Button
                variant="ghost"
                size="iconSm"
                onClick={() => {
                  setVoidTargetTrx(trx);
                  setIsVoidOpen(true);
                }}
                title="Batalkan / Void Transaksi"
                className="touch-press"
              >
                <Ban className="h-4 w-4 text-slate-400 hover:text-rose-600" />
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <DashboardLayout>
      <FeatureGate
        requiredTier="pro"
        featureName="Laporan Laba/Rugi & Analisis Finansial"
        description="Analisis performa omzet penjualan harian/bulanan, HPP, beban operasional, laba bersih, AI Analis Bisnis, dan ekspor Excel multi-sheet."
      >
        <div className="space-y-5">
          <PageHeader
            title="Laporan Keuangan & Analitik Bisnis"
            description="Laba rugi akurat, produk terlaris, dead stock, jam ramai, rekap shift, dan analisa AI."
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRunAiInsights}
                  disabled={loadingAi}
                  className="touch-press gap-1.5 h-9 text-xs font-bold border-emerald-200 bg-emerald-50/80 text-emerald-800 hover:bg-emerald-100"
                >
                  {loadingAi ? (
                    <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                  ) : (
                    <Sparkles className="h-4 w-4 text-emerald-600" />
                  )}
                  <span>Analisa AI</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExportExcel}
                  className="touch-press gap-1.5 h-9 text-xs font-bold border-slate-300 hover:bg-slate-50"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                  <span>Excel (.xlsx)</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleExportCSV}
                  className="touch-press gap-1 h-9 text-xs font-semibold text-slate-600"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">CSV</span>
                </Button>
              </div>
            }
          />

          {/* AI Business Insights Panel */}
          {aiInsights && (
            <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/60 p-4 sm:p-5 shadow-sm space-y-4 animate-in fade-in">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-black text-emerald-700 uppercase tracking-wider">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>AI Business Advisor · Gemini 3.5 Flash Lite</span>
                  </div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900">
                    {aiInsights.headline}
                  </h3>
                </div>
                <div className="rounded-2xl bg-emerald-600 text-white px-3.5 py-2 text-center shrink-0">
                  <span className="text-[10px] font-bold uppercase block opacity-80">
                    Skor Sehat
                  </span>
                  <span className="text-xl font-black">{aiInsights.healthScore}/100</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-white border border-emerald-100 p-3 space-y-1.5">
                  <p className="font-extrabold text-emerald-800 flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Kekuatan
                  </p>
                  <ul className="space-y-1 text-slate-700 list-disc pl-4">
                    {aiInsights.highlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl bg-white border border-amber-100 p-3 space-y-1.5">
                  <p className="font-extrabold text-amber-800 flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 text-amber-600" /> Perlu Diwaspadai
                  </p>
                  <ul className="space-y-1 text-slate-700 list-disc pl-4">
                    {aiInsights.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl bg-white border border-blue-100 p-3 space-y-1.5">
                  <p className="font-extrabold text-blue-800 flex items-center gap-1.5">
                    <TrendingUp className="h-4 w-4 text-blue-600" /> Rencana Aksi Minggu Ini
                  </p>
                  <ul className="space-y-1 text-slate-700 list-disc pl-4">
                    {aiInsights.actionPlan.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Filter Tanggal */}
          <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
              {[
                { id: "today", label: "Hari Ini" },
                { id: "7days", label: "7 Hari Terakhir" },
                { id: "this_month", label: "Bulan Ini" },
              ].map((p) => (
                <button
                  key={p.id}
                  onClick={() => handlePresetChange(p.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    presetFilter === p.id
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <Calendar className="h-4 w-4 text-slate-400 shrink-0 hidden sm:block" />
              <Input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPresetFilter("custom");
                }}
                className="h-9 text-xs flex-1 sm:w-36 min-w-[130px]"
              />
              <span className="text-xs text-slate-400 shrink-0">s/d</span>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPresetFilter("custom");
                }}
                className="h-9 text-xs flex-1 sm:w-36 min-w-[130px]"
              />
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Total Omzet
              </span>
              <p className="text-lg sm:text-xl font-black text-slate-900 mt-1">
                {formatRupiah(totalRevenue)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {validTransactions.length} transaksi valid
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Harga Pokok (HPP)
              </span>
              <p className="text-lg sm:text-xl font-black text-slate-600 mt-1">
                {formatRupiah(totalCost)}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">Modal beli produk</p>
            </div>
            <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-teal-800">
                Laba Kotor
              </span>
              <p className="text-lg sm:text-xl font-black text-teal-900 mt-1">
                {formatRupiah(totalGrossProfit)}
              </p>
              <p className="text-[11px] text-teal-700 mt-0.5">Omzet - HPP</p>
            </div>
            <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-800">
                Biaya Operasional
              </span>
              <p className="text-lg sm:text-xl font-black text-rose-900 mt-1">
                {formatRupiah(totalExpense)}
              </p>
              <p className="text-[11px] text-rose-700 mt-0.5">
                {filteredExpenses.length} pos pengeluaran
              </p>
            </div>
            <div
              className={`col-span-2 lg:col-span-1 rounded-2xl border p-4 shadow-sm ${
                totalNetProfit >= 0
                  ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                  : "border-rose-300 bg-rose-50 text-rose-950"
              }`}
            >
              <span className="text-[11px] font-bold uppercase tracking-wider">
                Laba Bersih Akhir
              </span>
              <p className="text-lg sm:text-xl font-black mt-1">
                {formatRupiah(totalNetProfit)}
              </p>
              <p className="text-[11px] opacity-80 mt-0.5">Laba Kotor - Biaya Toko</p>
            </div>
          </div>

          {/* Tab Selector */}
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-2xl border border-slate-200 overflow-x-auto no-scrollbar">
            {[
              { id: "overview", label: "Grafik & Jam Ramai", icon: TrendingUp },
              { id: "products", label: "Top Produk & Dead Stock", icon: Award },
              {
                id: "transactions",
                label: `Transaksi (${filteredTransactions.length})`,
                icon: Eye,
              },
              { id: "shifts", label: `Rekap Shift (${shifts.length})`, icon: Wallet },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id as any)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 transition-all ${
                    activeTab === t.id
                      ? "bg-white text-slate-950 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: GRAFIK & JAM RAMAI */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
                  <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-emerald-600" />
                    <span>Tren Penjualan & Laba Harian</span>
                  </h3>
                  {chartData.length === 0 ? (
                    <div className="h-64 flex items-center justify-center text-xs text-slate-400">
                      Belum ada data transaksi pada rentang tanggal ini.
                    </div>
                  ) : (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                          <XAxis
                            dataKey="date"
                            tick={{ fontSize: 10, fill: "#64748b" }}
                            tickFormatter={(val) => val.slice(5)}
                          />
                          <YAxis
                            tick={{ fontSize: 10, fill: "#64748b" }}
                            tickFormatter={(val) => `${val / 1000}k`}
                          />
                          <Tooltip
                            formatter={(value: any) => [formatRupiah(Number(value)), ""]}
                            labelFormatter={(label) => `Tanggal: ${label}`}
                            contentStyle={{ borderRadius: "12px", fontSize: "12px" }}
                          />
                          <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "10px" }} />
                          <Bar dataKey="omzet" name="Omzet" fill="#059669" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="laba" name="Laba Kotor" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
                  <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                    <PieIcon className="h-4 w-4 text-teal-600" />
                    <span>Porsi Metode Pembayaran</span>
                  </h3>
                  {paymentMethodData.length === 0 ? (
                    <div className="h-64 flex items-center justify-center text-xs text-slate-400">
                      Tidak ada data metode pembayaran.
                    </div>
                  ) : (
                    <div className="h-64 w-full flex flex-col items-center justify-center">
                      <ResponsiveContainer width="100%" height={180}>
                        <PieChart>
                          <Pie
                            data={paymentMethodData}
                            cx="50%"
                            cy="50%"
                            innerRadius={45}
                            outerRadius={75}
                            paddingAngle={4}
                            dataKey="value"
                          >
                            {paymentMethodData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(val: any) => formatRupiah(Number(val))}
                            contentStyle={{ borderRadius: "12px", fontSize: "12px" }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="flex flex-wrap justify-center gap-3 mt-2 text-[11px]">
                        {paymentMethodData.map((it) => (
                          <div key={it.name} className="flex items-center gap-1.5">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: it.color }}
                            />
                            <span className="text-slate-600">
                              {it.name}: <strong>{formatRupiah(it.value)}</strong>
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Grafik Jam Ramai (Peak Hour) */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3">
                <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-amber-600" />
                  <span>Analisis Jam Sibuk (Peak Hour Transaksi)</span>
                </h3>
                {peakHourData.length === 0 ? (
                  <p className="text-xs text-slate-400 py-8 text-center">
                    Belum ada data jam transaksi pada periode ini.
                  </p>
                ) : (
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={peakHourData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="hour" tick={{ fontSize: 10, fill: "#64748b" }} />
                        <YAxis tick={{ fontSize: 10, fill: "#64748b" }} allowDecimals={false} />
                        <Tooltip contentStyle={{ borderRadius: "12px", fontSize: "12px" }} />
                        <Bar
                          dataKey="transaksi"
                          name="Jumlah Transaksi"
                          fill="#f59e0b"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: PRODUK TERLARIS & DEAD STOCK */}
          {activeTab === "products" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                  <Award className="h-4 w-4 text-emerald-600" />
                  <span>Top 15 Produk Terlaris</span>
                </h3>
                {topProducts.length === 0 ? (
                  <p className="text-xs text-slate-400 py-8 text-center">
                    Belum ada penjualan produk pada periode ini.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {topProducts.map((p, idx) => (
                      <div key={idx} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="h-6 w-6 rounded-lg bg-emerald-100 text-emerald-800 font-black text-[11px] flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 truncate">{p.name}</p>
                            <p className="text-[11px] text-slate-500">
                              Omzet: {formatRupiah(p.revenue)} · Laba:{" "}
                              <strong className="text-emerald-700">
                                {formatRupiah(p.profit)}
                              </strong>
                            </p>
                          </div>
                        </div>
                        <Badge className="bg-slate-900 text-white shrink-0 font-bold">
                          {p.qty} terjual
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm space-y-3">
                <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <span>Dead Stock (0 Penjualan pada Periode Ini)</span>
                </h3>
                {deadStockProducts.length === 0 ? (
                  <p className="text-xs text-emerald-700 py-8 text-center font-semibold">
                    🎉 Luar biasa! Semua produk berstok aktif mencatat penjualan pada periode ini.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {deadStockProducts.map((p) => (
                      <div key={p.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">{p.name}</p>
                          <p className="text-[11px] text-slate-500">
                            Harga Jual: {formatRupiah(p.sellingPrice)} · Modal Tertahan:{" "}
                            {formatRupiah((p.costPrice || 0) * (p.stock || 0))}
                          </p>
                        </div>
                        <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-900 shrink-0">
                          Sisa {p.stock} {p.unit}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: RIWAYAT TRANSAKSI + VOID */}
          {activeTab === "transactions" && (
            <div className="bg-transparent sm:bg-white rounded-2xl sm:shadow-2xs sm:border sm:border-slate-200/80 sm:p-2">
              {loading ? (
                <div className="p-12 flex justify-center items-center gap-2 text-slate-400 text-sm">
                  <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
                  <span>Memuat data laporan...</span>
                </div>
              ) : filteredTransactions.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200/80">
                  Tidak ada transaksi ditemukan pada rentang tanggal ini.
                </div>
              ) : (
                <DataTable
                  columns={columns}
                  data={filteredTransactions}
                  searchKey="invoiceNumber"
                  searchPlaceholder="Cari no. faktur..."
                  renderMobileCard={(trx) => {
                    const isVoid = trx.status === "cancelled";
                    return (
                      <div
                        className={`rounded-2xl border p-3.5 shadow-2xs space-y-2 ${
                          isVoid
                            ? "border-rose-200 bg-rose-50/40"
                            : "border-slate-200/80 bg-white"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-extrabold text-xs text-slate-900">
                                {trx.invoiceNumber}
                              </span>
                              {isVoid && (
                                <Badge variant="destructive" className="text-[9px] px-1.5 py-0">
                                  VOID
                                </Badge>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500">
                              {new Date(trx.date).toLocaleString("id-ID", {
                                day: "numeric",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}{" "}
                              • {trx.itemCount} item
                              {trx.customerName ? ` • ${trx.customerName}` : ""}
                            </p>
                          </div>
                          <span
                            className={`font-black text-sm shrink-0 ${
                              isVoid ? "text-rose-500 line-through" : "text-slate-900"
                            }`}
                          >
                            {formatRupiah(trx.totalAmount)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                          <div className="flex items-center gap-1.5">
                            <Badge
                              variant="outline"
                              className="text-[9.5px] uppercase font-bold text-slate-600 bg-slate-50"
                            >
                              {trx.paymentMethod}
                            </Badge>
                            {trx.cashierName && (
                              <span className="text-[10.5px] text-slate-400 truncate max-w-[110px]">
                                {trx.cashierName}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSelectedTrx(trx);
                                setIsReceiptOpen(true);
                              }}
                              className="touch-press h-8 px-2.5 text-[11px] font-bold border-emerald-200 bg-emerald-50/60 text-emerald-800 rounded-xl gap-1"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Struk</span>
                            </Button>
                            {!isVoid && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setVoidTargetTrx(trx);
                                  setIsVoidOpen(true);
                                }}
                                className="touch-press h-8 px-2 text-[11px] font-bold text-rose-600 hover:bg-rose-50 rounded-xl gap-1"
                              >
                                <Ban className="h-3.5 w-3.5" />
                                <span>Void</span>
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  }}
                />
              )}
            </div>
          )}

          {/* TAB 4: REKAP SHIFT KASIR */}
          {activeTab === "shifts" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <Wallet className="h-4 w-4 text-emerald-600" />
                <span>Riwayat Buka / Tutup Laci Shift Kasir</span>
              </h3>
              {shifts.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  Belum ada catatan shift kasir. Buka Laci Shift di halaman Kasir POS.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="p-2.5 text-left">Kasir</th>
                        <th className="p-2.5 text-left">Waktu Buka</th>
                        <th className="p-2.5 text-center">Status</th>
                        <th className="p-2.5 text-right">Modal Awal</th>
                        <th className="p-2.5 text-right">Jual Tunai</th>
                        <th className="p-2.5 text-right">Ekspektasi Laci</th>
                        <th className="p-2.5 text-right">Fisik</th>
                        <th className="p-2.5 text-right">Selisih</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {shifts.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50/70">
                          <td className="p-2.5 font-bold text-slate-900">{s.cashierName}</td>
                          <td className="p-2.5 text-slate-600">
                            {new Date(s.openedAt).toLocaleString("id-ID")}
                          </td>
                          <td className="p-2.5 text-center">
                            <Badge variant={s.status === "open" ? "default" : "secondary"} className="text-[10px]">
                              {s.status === "open" ? "Aktif" : "Tutup"}
                            </Badge>
                          </td>
                          <td className="p-2.5 text-right">{formatRupiah(s.openingCash)}</td>
                          <td className="p-2.5 text-right text-emerald-700 font-semibold">
                            {formatRupiah(s.cashSalesTotal)}
                          </td>
                          <td className="p-2.5 text-right font-bold">
                            {formatRupiah(s.expectedCash)}
                          </td>
                          <td className="p-2.5 text-right">
                            {s.actualCash !== undefined ? formatRupiah(s.actualCash) : "-"}
                          </td>
                          <td
                            className={`p-2.5 text-right font-black ${
                              (s.discrepancy || 0) < 0
                                ? "text-rose-600"
                                : (s.discrepancy || 0) > 0
                                ? "text-blue-600"
                                : "text-emerald-700"
                            }`}
                          >
                            {s.status === "closed"
                              ? `${(s.discrepancy || 0) >= 0 ? "+" : ""}${formatRupiah(s.discrepancy || 0)}`
                              : "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        <ReceiptModal
          isOpen={isReceiptOpen}
          onClose={() => setIsReceiptOpen(false)}
          transaction={selectedTrx}
          shopProfile={shopProfile}
        />

        {activeUid && (
          <VoidTransactionModal
            open={isVoidOpen}
            onOpenChange={setIsVoidOpen}
            activeUid={activeUid}
            transaction={voidTargetTrx}
            ownerPin={shopProfile?.ownerPin}
            actorName={activeCashier?.name || shopProfile?.ownerName || "Owner"}
            onVoided={loadReportData}
          />
        )}
      </FeatureGate>
    </DashboardLayout>
  );
}
