"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAuth } from "@/context/AuthContext";
import { getDashboardData, getTransactions, getProducts } from "@/services/firestore";
import { DashboardSummary, Transaction, Product } from "@/types";
import { formatRupiah } from "@/lib/utils";
import { getEffectivePosConfig } from "@/lib/posConfig";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  TrendingUp,
  ShoppingCart,
  AlertTriangle,
  Clock,
  Receipt,
  ChevronRight,
  Calculator,
  GraduationCap,
  BookOpen,
  SlidersHorizontal,
  CheckCircle2,
  BarChart3,
  Package,
} from "lucide-react";
import { toast } from "sonner";

export default function DashboardPage() {
  const {
    user,
    storeOwnerUid,
    shopProfile,
    isTrialActive,
    isTrialBlocked,
    trialBlockReason,
    trialBlockedHintEmail,
    trialDaysLeft,
    openUpgradeModal,
    signOut,
  } = useAuth();
  const activeUid = storeOwnerUid || user?.uid;
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [recentTransactions, setRecentTransactions] = useState<Transaction[]>([]);
  const [lowStockProducts, setLowStockProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboard = async () => {
      if (!activeUid) return;
      try {
        setLoading(true);
        const [dashData, trxs, prods] = await Promise.all([
          getDashboardData(activeUid),
          getTransactions(activeUid, 8),
          getProducts(activeUid),
        ]);
        setSummary(dashData);
        setRecentTransactions(trxs);
        const defaultMinStock = getEffectivePosConfig(shopProfile).defaultMinStockAlert;
        setLowStockProducts(
          prods
            .filter((p) => p.stock <= (p.minStockAlert ?? defaultMinStock))
            .slice(0, 6)
        );
      } catch (err) {
        console.error(err);
        toast.error("Gagal memuat ringkasan dashboard.");
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, [activeUid, shopProfile]);

  return (
    <DashboardLayout>
      <div className="space-y-5">
        {/* Archetype 2: Quiet Financial Ledger Header (Stripe / Tremor Style) */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-1 border-b border-slate-200/80">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-900 truncate">
              {shopProfile?.shopName || "POS UMKM"}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              Ringkasan operasional • {shopProfile?.ownerName || user?.displayName || "Pemilik"}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link href="/hpp" className="flex-1 sm:flex-none">
              <Button variant="outline" size="default" className="w-full sm:w-auto gap-1.5">
                <Calculator className="h-4 w-4 text-slate-500" />
                <span>Hitung HPP</span>
              </Button>
            </Link>
            <Link href="/pos" className="flex-1 sm:flex-none">
              <Button size="default" className="w-full sm:w-auto gap-1.5 font-semibold">
                <ShoppingCart className="h-4 w-4" />
                <span>Buka Kasir</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* Trial Blocked Alert — Clean Flat Surface */}
        {isTrialBlocked && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div className="text-xs text-slate-700 leading-relaxed">
                <h2 className="font-semibold text-slate-900 text-sm">
                  Kuota Trial 30 Hari Sudah Pernah Digunakan
                </h2>
                <p className="mt-0.5">
                  {trialBlockReason === "phone_already_used"
                    ? "Nomor WhatsApp ini sudah pernah digunakan untuk masa Trial sebelumnya."
                    : trialBlockReason === "email_alias_used"
                    ? "Alamat email ini sudah pernah menggunakan masa Trial sebelumnya."
                    : "Perangkat ini sudah pernah menjalankan masa Trial 30 Hari sebelumnya."}
                  {trialBlockedHintEmail ? (
                    <>
                      {" "}
                      Akun sebelumnya:{" "}
                      <strong className="text-slate-900">{trialBlockedHintEmail}</strong>.
                    </>
                  ) : null}{" "}
                  Masuk ke akun lama atau aktifkan paket berlangganan.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  await signOut();
                  window.location.href = "/login";
                }}
                className="flex-1 sm:flex-none"
              >
                Ganti Akun
              </Button>
              <Button
                size="sm"
                onClick={openUpgradeModal}
                className="flex-1 sm:flex-none"
              >
                Aktifkan PRO
              </Button>
            </div>
          </div>
        )}

        {/* Active Trial Strip — Calm Amber Surface */}
        {isTrialActive && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Clock className="h-4 w-4 text-amber-700 shrink-0" />
              <div className="text-xs text-slate-700">
                <span className="font-semibold text-slate-900">
                  Masa Trial Aktif ({trialDaysLeft} hari tersisa)
                </span>
                <span className="hidden sm:inline text-slate-500">
                  {" "}
                  — Seluruh fitur kasir dan kalkulator HPP terbuka penuh.
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
              <Link href="/onboarding?edit=true" className="flex-1 sm:flex-none">
                <Button size="sm" variant="outline" className="w-full bg-white gap-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
                  <span>Setup Usaha</span>
                </Button>
              </Link>
              <Button size="sm" onClick={openUpgradeModal} className="flex-1 sm:flex-none">
                Pilih Paket
              </Button>
            </div>
          </div>
        )}

        {/* Unified KPI Strip (Stripe / Tremor — 1 Container, Hairline Dividers, Tabular Nums) */}
        <section
          aria-label="Ringkasan Keuangan"
          className="kpi-strip grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-200"
        >
          {/* Omzet Hari Ini */}
          <div className="p-4 sm:p-5 flex flex-col justify-between">
            <span className="text-xs font-medium text-slate-500">Omzet Hari Ini</span>
            <div className="mt-2">
              {loading ? (
                <div className="h-7 w-28 skeleton" />
              ) : (
                <div className="text-lg sm:text-2xl font-bold text-slate-900 num-tabular tracking-tight">
                  {formatRupiah(summary?.todayRevenue || 0)}
                </div>
              )}
              <p className="text-xs text-slate-500 mt-1 num-tabular">
                {summary?.todayTransactions || 0} transaksi hari ini
              </p>
            </div>
          </div>

          {/* Laba Kotor Hari Ini */}
          <div className="p-4 sm:p-5 flex flex-col justify-between">
            <span className="text-xs font-medium text-slate-500">Laba Kotor Hari Ini</span>
            <div className="mt-2">
              {loading ? (
                <div className="h-7 w-28 skeleton" />
              ) : (
                <div className="text-lg sm:text-2xl font-bold text-emerald-700 num-tabular tracking-tight">
                  {formatRupiah(summary?.todayProfit || 0)}
                </div>
              )}
              <p className="text-xs text-slate-500 mt-1">Penjualan dikurangi HPP</p>
            </div>
          </div>

          {/* Laba Bersih Bulan Ini */}
          <div className="p-4 sm:p-5 flex flex-col justify-between">
            <span className="text-xs font-medium text-slate-500">Laba Bersih Bulan Ini</span>
            <div className="mt-2">
              {loading ? (
                <div className="h-7 w-28 skeleton" />
              ) : (
                <div
                  className={`text-lg sm:text-2xl font-bold num-tabular tracking-tight ${
                    (summary?.netProfit || 0) >= 0 ? "text-slate-900" : "text-rose-600"
                  }`}
                >
                  {formatRupiah(summary?.netProfit || 0)}
                </div>
              )}
              <p className="text-xs text-slate-500 mt-1">Akumulasi bulan berjalan</p>
            </div>
          </div>

          {/* Piutang / Kasbon */}
          <div className="p-4 sm:p-5 flex flex-col justify-between">
            <span className="text-xs font-medium text-slate-500">Piutang / Kasbon</span>
            <div className="mt-2">
              {loading ? (
                <div className="h-7 w-28 skeleton" />
              ) : (
                <div
                  className={`text-lg sm:text-2xl font-bold num-tabular tracking-tight ${
                    (summary?.totalReceivables || 0) > 0 ? "text-amber-700" : "text-slate-900"
                  }`}
                >
                  {formatRupiah(summary?.totalReceivables || 0)}
                </div>
              )}
              <Link
                href="/debts"
                className="text-xs text-emerald-700 font-medium hover:underline mt-1 inline-flex items-center gap-0.5"
              >
                <span>Kelola kasbon</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>

        {/* Quiet Neutral Quick Navigation Strip (Replaces Rainbow Shortcuts & Indigo Banner) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { href: "/reports", label: "Laporan Laba Rugi", sub: "Analitik & ekspor", icon: BarChart3 },
            { href: "/products", label: "Katalog Produk", sub: "Stok & harga jual", icon: Package },
            { href: "/academy", label: "Akademi Bisnis", sub: "Playbook & BEP", icon: GraduationCap },
            { href: "/docs", label: "Panduan Sistem", sub: "Manual & printer", icon: BookOpen },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-3 hover:border-slate-300 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 group-hover:bg-emerald-50 group-hover:text-emerald-700 transition-colors">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-slate-900 truncate">
                    {item.label}
                  </div>
                  <div className="text-xs text-slate-500 truncate">{item.sub}</div>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Lower Grid: Recent Transactions (2 cols) & Low Stock Alerts (1 col) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Recent Transactions */}
          <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200/80">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Transaksi Terkini
                </h2>
                <p className="text-xs text-slate-500">
                  8 transaksi terakhir yang tercatat
                </p>
              </div>
              <Link href="/reports">
                <Button variant="ghost" size="sm" className="text-xs text-emerald-700 font-semibold gap-1">
                  <span>Lihat Semua</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>

            {recentTransactions.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <Receipt className="h-7 w-7 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-700">Belum ada transaksi</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Penjualan dari mesin kasir akan tampil otomatis di sini.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentTransactions.map((trx) => (
                  <div
                    key={trx.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 shrink-0">
                        <Receipt className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[13px] text-slate-900 font-mono truncate">
                            {trx.invoiceNumber}
                          </span>
                          <Badge
                            variant={trx.paymentMethod === "debt" ? "warning" : "secondary"}
                            className="text-[11px] uppercase px-1.5 py-0 font-medium"
                          >
                            {trx.paymentMethod}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 truncate num-tabular">
                          {trx.itemCount} item •{" "}
                          {new Date(trx.date).toLocaleTimeString("id-ID", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                          {trx.customerName ? ` • ${trx.customerName}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 num-tabular">
                      <div className="font-semibold text-sm text-slate-900">
                        {formatRupiah(trx.totalAmount)}
                      </div>
                      <div className="text-xs font-medium text-emerald-700 flex items-center justify-end gap-0.5">
                        <TrendingUp className="h-3 w-3" />
                        <span>+{formatRupiah(trx.grossProfit)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Low Stock Alerts */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200/80">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Stok Menipis</h2>
                  <p className="text-xs text-slate-500">Perlu segera restock</p>
                </div>
              </div>
              <Link href="/products">
                <Button variant="ghost" size="sm" className="text-xs text-emerald-700 font-semibold">
                  Katalog
                </Button>
              </Link>
            </div>

            <div className="p-3.5 flex-1">
              {lowStockProducts.length === 0 ? (
                <div className="py-8 text-center">
                  <CheckCircle2 className="h-7 w-7 text-emerald-600 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-800">Stok Aman</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Semua produk di atas batas stok minimum.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {lowStockProducts.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2.5 py-2.5 first:pt-0.5 last:pb-0.5"
                    >
                      <div className="min-w-0">
                        <h3 className="font-medium text-[13px] text-slate-900 truncate">
                          {p.name}
                        </h3>
                        <p className="text-xs text-slate-500 num-tabular">
                          {formatRupiah(p.sellingPrice)}
                        </p>
                      </div>

                      <Badge
                        variant={p.stock <= 0 ? "destructive" : "warning"}
                        className="text-xs num-tabular shrink-0"
                      >
                        {p.stock <= 0 ? "Habis" : `Sisa ${p.stock}`}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
