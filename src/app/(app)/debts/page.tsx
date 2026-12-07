"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAuth } from "@/context/AuthContext";
import { useConfirm } from "@/context/ConfirmContext";
import {
  getCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  settleCustomerDebt,
  getDebtPayments,
} from "@/services/firestore";
import { Customer, DebtPayment } from "@/types";
import { formatRupiah } from "@/lib/utils";
import {
  DEFAULT_WA_DEBT_TEMPLATE,
  getEffectivePosConfig,
  renderWaTemplate,
} from "@/lib/posConfig";
import {
  getEffectiveCustomerConfig,
  getTierBadgeClasses,
  resolveCustomerTier,
} from "@/lib/customerConfig";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/common/PageHeader";
import { FeatureGate } from "@/components/common/FeatureGate";
import { DataTable } from "@/components/shared/data-display/DataTable";
import {
  Users,
  Plus,
  Banknote,
  MessageCircle,
  Loader2,
  DollarSign,
  Edit2,
  Trash2,
  Sparkles,
  Settings,
} from "lucide-react";
import { toast } from "sonner";
import { ColumnDef } from "@tanstack/react-table";
import {
  AddCustomerModal,
  AddCustomerFormValues,
  SettleDebtModal,
  SettleDebtFormValues,
} from "@/components/debts/DebtModals";

export default function DebtsPage() {
  const { user, storeOwnerUid, shopProfile } = useAuth();
  const confirmAction = useConfirm();
  const activeUid = storeOwnerUid || user?.uid;
  const posConfig = useMemo(() => getEffectivePosConfig(shopProfile), [shopProfile]);
  const customerConfig = useMemo(() => getEffectiveCustomerConfig(shopProfile), [shopProfile]);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [payments, setPayments] = useState<DebtPayment[]>([]);
  const [loading, setLoading] = useState(true);

  // Tabs & Tier Filter
  const [activeTab, setActiveTab] = useState<"all" | "has_debt" | "history">("all");
  const [selectedTierFilter, setSelectedTierFilter] = useState<string>("all");

  // Modals
  const [isAddCustModalOpen, setIsAddCustModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [isSettleModalOpen, setIsSettleModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const loadData = async () => {
    if (!activeUid) return;
    try {
      setLoading(true);
      const [custList, payList] = await Promise.all([
        getCustomers(activeUid),
        getDebtPayments(activeUid),
      ]);
      setCustomers(custList);
      setPayments(payList);
    } catch (err) {
      console.error(err);
      toast.error("Gagal memuat data pelanggan dan kasbon.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeUid]);

  const handleSaveCustomer = async (data: AddCustomerFormValues) => {
    if (!activeUid) {
      throw new Error("Sesi toko tidak valid.");
    }
    try {
      const payload = {
        name: data.name.trim(),
        phone: data.phone?.trim() || "",
        address: data.address?.trim() || "",
        tierId: data.tierId || customerConfig.tiers[0]?.id || "regular",
        preferences: data.preferences?.trim() || "",
        birthDate: data.birthDate?.trim() || "",
        loyaltyPoints: Number(data.loyaltyPoints) || 0,
        creditLimit: Number(data.creditLimit) || 0,
      };

      if (editingCustomer) {
        await updateCustomer(activeUid, editingCustomer.id, payload);
        toast.success(`Data pelanggan "${payload.name}" berhasil diperbarui!`);
      } else {
        await createCustomer(activeUid, {
          ...payload,
          visitCount: 0,
          totalDebt: 0,
          totalSpent: 0,
        });
        toast.success(`Pelanggan "${payload.name}" berhasil didaftarkan!`);
      }
      setEditingCustomer(null);
      await loadData();
    } catch (err: any) {
      toast.error("Gagal menyimpan pelanggan: " + (err?.message || "Error"));
      throw err;
    }
  };

  const handleDeleteCustomer = async (cust: Customer) => {
    if (!activeUid) return;
    if (cust.totalDebt > 0) {
      toast.error("Pelanggan masih memiliki sisa piutang/kasbon. Lunasi terlebih dahulu sebelum menghapus.");
      return;
    }
    const ok = await confirmAction({
      title: `Hapus Pelanggan "${cust.name}"?`,
      description: "Data profil, poin loyalty, dan catatan preferensi pelanggan ini akan dihapus permanen.",
      confirmText: "Ya, Hapus",
      variant: "danger",
    });
    if (!ok) return;
    try {
      await deleteCustomer(activeUid, cust.id);
      toast.success(`Pelanggan "${cust.name}" berhasil dihapus.`);
      await loadData();
    } catch (err: any) {
      toast.error("Gagal menghapus pelanggan: " + (err?.message || "Error"));
    }
  };

  const handleProcessSettle = async (data: SettleDebtFormValues) => {
    if (!activeUid || !selectedCustomer) return;
    if (data.amount > selectedCustomer.totalDebt) {
      toast.warning("Jumlah pembayaran melebihi sisa hutang!");
    }
    try {
      await settleCustomerDebt(
        activeUid,
        selectedCustomer.id,
        selectedCustomer.name,
        data.amount,
        data.method,
        data.notes
      );
      toast.success(
        `Pembayaran ${formatRupiah(data.amount)} dari ${selectedCustomer.name} berhasil dicatat!`
      );
      await loadData();
    } catch (err: any) {
      toast.error("Gagal mencatat pelunasan: " + err.message);
      throw err;
    }
  };

  const handleSendReminder = (cust: Customer) => {
    if (!cust.phone) {
      toast.error("Nomor WhatsApp pelanggan belum terdaftar.");
      return;
    }
    let phone = cust.phone.replace(/[^0-9]/g, "");
    if (phone.startsWith("0")) phone = "62" + phone.slice(1);
    const template = posConfig.waDebtTemplate?.trim() || DEFAULT_WA_DEBT_TEMPLATE;
    const message = renderWaTemplate(template, {
      nama_pelanggan: cust.name,
      nama_toko: shopProfile?.shopName || "Toko Kami",
      total: formatRupiah(cust.totalDebt),
      faktur: "-",
    });
    const url = `https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(message)}`;
    window.open(url, "_blank");
  };

  const totalReceivables = useMemo(
    () => customers.reduce((acc, c) => acc + (c.totalDebt > 0 ? c.totalDebt : 0), 0),
    [customers]
  );

  const totalCustomersWithDebt = useMemo(
    () => customers.filter((c) => c.totalDebt > 0).length,
    [customers]
  );

  const totalActivePoints = useMemo(
    () => customers.reduce((acc, c) => acc + (c.loyaltyPoints || 0), 0),
    [customers]
  );

  const filteredCustomers = useMemo(() => {
    let list = customers;
    if (activeTab === "has_debt") {
      list = list.filter((c) => c.totalDebt > 0);
    }
    if (selectedTierFilter !== "all") {
      list = list.filter((c) => (c.tierId || "regular") === selectedTierFilter);
    }
    return list;
  }, [customers, activeTab, selectedTierFilter]);

  const customerColumns: ColumnDef<Customer>[] = [
    {
      accessorKey: "name",
      header: "Pelanggan & Tier",
      cell: ({ row }) => {
        const c = row.original;
        const tier = resolveCustomerTier(c, customerConfig);
        return (
          <div className="space-y-0.5 max-w-[260px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-slate-900 text-sm">{c.name}</span>
              {tier && (
                <span
                  className={`inline-flex items-center rounded-full border px-1.5 py-0.2 text-[9.5px] font-extrabold ${getTierBadgeClasses(
                    tier.color
                  )}`}
                >
                  {tier.name}
                  {tier.discountPct > 0 ? ` -${tier.discountPct}%` : ""}
                </span>
              )}
            </div>
            {c.preferences && (
              <p className="text-[10.5px] text-amber-800 bg-amber-50/80 border border-amber-200/70 rounded px-1.5 py-0.5 line-clamp-1">
                {c.preferences}
              </p>
            )}
            {c.address && <p className="text-[10px] text-slate-400 truncate">{c.address}</p>}
          </div>
        );
      },
    },
    {
      accessorKey: "phone",
      header: "WhatsApp",
      cell: ({ row }) => (
        <span className="text-slate-600 font-mono text-xs">{row.original.phone || "-"}</span>
      ),
    },
    {
      accessorKey: "loyaltyPoints",
      header: () => <div className="text-right">Poin &amp; Kunjungan</div>,
      cell: ({ row }) => (
        <div className="text-right space-y-0.5">
          <div className="text-xs font-extrabold text-purple-700">
            ✨ {row.original.loyaltyPoints || 0} Poin
          </div>
          <div className="text-[10px] text-slate-400">{row.original.visitCount || 0}x transaksi</div>
        </div>
      ),
    },
    {
      accessorKey: "totalSpent",
      header: () => <div className="text-right">Total Belanja</div>,
      cell: ({ row }) => (
        <div className="text-right font-semibold text-slate-700 text-xs">
          {formatRupiah(row.original.totalSpent)}
        </div>
      ),
    },
    {
      accessorKey: "totalDebt",
      header: () => <div className="text-right">Kasbon</div>,
      cell: ({ row }) => (
        <div className="text-right">
          {row.original.totalDebt > 0 ? (
            <span className="font-black text-amber-700 text-xs">
              {formatRupiah(row.original.totalDebt)}
            </span>
          ) : (
            <Badge variant="default" className="text-[9px] bg-emerald-100 text-emerald-800">
              Lunas
            </Badge>
          )}
        </div>
      ),
    },
    {
      id: "actions",
      header: () => <div className="text-right">Aksi</div>,
      cell: ({ row }) => {
        const c = row.original;
        return (
          <div className="flex justify-end gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingCustomer(c);
                setIsAddCustModalOpen(true);
              }}
              title="Edit Profil & Tier Member"
              className="touch-press h-8 w-8 p-0 text-slate-600 border-slate-200 hover:bg-slate-100 rounded-xl"
            >
              <Edit2 className="h-3.5 w-3.5" />
            </Button>
            {c.totalDebt > 0 && c.phone && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleSendReminder(c)}
                className="touch-press h-8 px-2 text-[11px] font-bold text-emerald-700 border-emerald-300 hover:bg-emerald-50 gap-1 rounded-xl"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>WA</span>
              </Button>
            )}
            {c.totalDebt > 0 && (
              <Button
                variant="default"
                size="sm"
                onClick={() => {
                  setSelectedCustomer(c);
                  setIsSettleModalOpen(true);
                }}
                className="touch-press h-8 px-2.5 text-[11px] font-bold bg-amber-600 hover:bg-amber-700 text-white gap-1 rounded-xl"
              >
                <Banknote className="h-3.5 w-3.5" />
                <span>Lunas</span>
              </Button>
            )}
            {c.totalDebt <= 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleDeleteCustomer(c)}
                title="Hapus Pelanggan"
                className="touch-press h-8 w-8 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  const paymentColumns: ColumnDef<DebtPayment>[] = [
    {
      accessorKey: "createdAt",
      header: "Waktu Pembayaran",
      cell: ({ row }) => (
        <div className="text-xs font-semibold text-slate-800">
          {new Date(row.original.date).toLocaleString("id-ID", {
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </div>
      ),
    },
    {
      accessorKey: "customerName",
      header: "Nama Pelanggan",
      cell: ({ row }) => (
        <span className="font-bold text-sm text-slate-900">{row.original.customerName}</span>
      ),
    },
    {
      accessorKey: "paymentMethod",
      header: "Metode",
      cell: ({ row }) => (
        <Badge variant="outline" className="text-[9px] uppercase font-bold text-slate-600">
          {row.original.paymentMethod}
        </Badge>
      ),
    },
    {
      accessorKey: "notes",
      header: "Catatan",
      cell: ({ row }) => (
        <span className="text-xs text-slate-500">{row.original.notes || "-"}</span>
      ),
    },
    {
      accessorKey: "amountPaid",
      header: () => <div className="text-right">Nominal</div>,
      cell: ({ row }) => (
        <div className="text-right font-black text-emerald-600 text-sm">
          +{formatRupiah(row.original.amount)}
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <FeatureGate
        requiredTier="pro"
        featureName="Pelanggan, Member Loyalty & Kasbon"
        description="Kelola database member, tier diskon otomatis, poin belanja, preferensi pelanggan, dan catatan kasbon dengan pengingat WA 1-klik."
      >
        <div className="space-y-5">
          <PageHeader
            title="Pelanggan, Member & Kasbon"
            description="Kelola profil member, tier diskon otomatis, saldo poin loyalty, catatan preferensi, serta buku piutang kasbon."
            actions={
              <div className="flex items-center gap-2">
                <Link href="/settings?tab=customers_crm">
                  <Button
                    variant="outline"
                    size="sm"
                    className="touch-press gap-1.5 h-9 text-xs font-bold rounded-xl border-slate-200"
                  >
                    <Settings className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Atur Tier &amp; Poin</span>
                  </Button>
                </Link>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => {
                    setEditingCustomer(null);
                    setIsAddCustModalOpen(true);
                  }}
                  className="touch-press gap-1.5 h-9 text-xs font-bold shadow-xs rounded-xl"
                >
                  <Plus className="h-4 w-4" />
                  <span>Tambah Pelanggan</span>
                </Button>
              </div>
            }
          />

          {/* Stats Card */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 flex items-center justify-between shadow-sm">
              <div>
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Total Pelanggan / Member
                </span>
                <p className="text-2xl font-black text-slate-900 mt-1">{customers.length} Orang</p>
                <p className="text-xs text-slate-500 mt-0.5">Basis data CRM toko Anda</p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <Users className="h-5 w-5" />
              </div>
            </div>

            <div className="rounded-2xl border border-purple-200 bg-gradient-to-br from-purple-50 to-indigo-50/40 p-4 sm:p-5 flex items-center justify-between shadow-sm">
              <div>
                <span className="text-[11px] font-bold text-purple-800 uppercase tracking-wider">
                  Total Poin Loyalty Aktif
                </span>
                <p className="text-2xl font-black text-purple-950 mt-1">
                  {totalActivePoints.toLocaleString("id-ID")} Poin
                </p>
                <p className="text-xs text-purple-700 mt-0.5">
                  Setara {formatRupiah(totalActivePoints * customerConfig.pointRedeemValue)}
                </p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-purple-500/15 text-purple-700">
                <Sparkles className="h-5 w-5" />
              </div>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50/50 p-4 sm:p-5 flex items-center justify-between shadow-sm">
              <div>
                <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider">
                  Total Piutang Kasbon
                </span>
                <p className="text-2xl font-black text-amber-950 mt-1">
                  {formatRupiah(totalReceivables)}
                </p>
                <p className="text-xs text-amber-700 mt-0.5">
                  {totalCustomersWithDebt} pelanggan belum lunas
                </p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-700">
                <DollarSign className="h-5 w-5" />
              </div>
            </div>
          </div>

          {/* Main Tabs + Tier Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 bg-white border border-slate-200 p-1.5 rounded-xl shadow-2xs overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setActiveTab("all")}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  activeTab === "all"
                    ? "bg-emerald-100 text-emerald-900 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Semua Pelanggan ({customers.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("has_debt")}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  activeTab === "has_debt"
                    ? "bg-amber-100 text-amber-900 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Kasbon Belum Lunas ({totalCustomersWithDebt})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("history")}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  activeTab === "history"
                    ? "bg-slate-100 text-slate-900 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Riwayat Cicilan ({payments.length})
              </button>
            </div>

            {activeTab !== "history" && customerConfig.enableMemberTiers && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setSelectedTierFilter("all")}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                    selectedTierFilter === "all"
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  Semua Tier
                </button>
                {customerConfig.tiers.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTierFilter(t.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                      selectedTierFilter === t.id
                        ? `${getTierBadgeClasses(t.color)} ring-1 ring-slate-900/20`
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="bg-transparent sm:bg-white rounded-2xl sm:shadow-2xs sm:border sm:border-slate-200/80 sm:p-2">
            {loading ? (
              <div className="p-12 flex justify-center items-center gap-2 text-slate-400 text-sm">
                <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
                <span>Memuat data...</span>
              </div>
            ) : activeTab === "history" ? (
              <DataTable
                columns={paymentColumns}
                data={payments}
                searchKey="customerName"
                searchPlaceholder="Cari nama pelanggan..."
                renderMobileCard={(p) => (
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 text-sm truncate">{p.customerName}</p>
                        <p className="text-[11px] text-slate-400">
                          {new Date(p.date).toLocaleString("id-ID", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                      <span className="font-black text-emerald-600 text-sm shrink-0">
                        +{formatRupiah(p.amount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100 text-[11px]">
                      <Badge variant="outline" className="text-[9.5px] uppercase font-bold text-slate-600">
                        {p.paymentMethod}
                      </Badge>
                      <span className="text-slate-500 truncate">{p.notes || "Pelunasan"}</span>
                    </div>
                  </div>
                )}
              />
            ) : (
              <DataTable
                columns={customerColumns}
                data={filteredCustomers}
                searchKey="name"
                searchPlaceholder="Cari nama pelanggan..."
                renderMobileCard={(c) => {
                  const tier = resolveCustomerTier(c, customerConfig);
                  return (
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-extrabold text-slate-900 text-sm">{c.name}</span>
                            {tier && (
                              <span
                                className={`inline-flex items-center rounded-full border px-1.5 py-0.2 text-[9.5px] font-extrabold ${getTierBadgeClasses(
                                  tier.color
                                )}`}
                              >
                                {tier.name}
                                {tier.discountPct > 0 ? ` -${tier.discountPct}%` : ""}
                              </span>
                            )}
                          </div>
                          {c.phone && (
                            <p className="text-[11px] font-mono text-slate-500">{c.phone}</p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          {c.totalDebt > 0 ? (
                            <span className="font-black text-amber-700 text-xs block">
                              Kasbon {formatRupiah(c.totalDebt)}
                            </span>
                          ) : (
                            <Badge className="text-[9.5px] bg-emerald-100 text-emerald-800">
                              Lunas
                            </Badge>
                          )}
                          <span className="text-[10.5px] font-bold text-purple-700 block mt-0.5">
                            ✨ {c.loyaltyPoints || 0} Poin
                          </span>
                        </div>
                      </div>

                      {c.preferences && (
                        <p className="text-[11px] text-amber-800 bg-amber-50/80 border border-amber-200/70 rounded-lg px-2 py-1">
                          {c.preferences}
                        </p>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <span className="text-[11px] text-slate-500">
                          Belanja <strong className="text-slate-800">{formatRupiah(c.totalSpent)}</strong> • {c.visitCount || 0}x
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditingCustomer(c);
                              setIsAddCustModalOpen(true);
                            }}
                            className="touch-press h-8 px-2.5 text-[11px] font-bold border-slate-200 rounded-xl gap-1"
                          >
                            <Edit2 className="h-3 w-3" />
                            <span>Edit</span>
                          </Button>
                          {c.totalDebt > 0 && c.phone && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleSendReminder(c)}
                              className="touch-press h-8 px-2.5 text-[11px] font-bold text-emerald-700 border-emerald-300 rounded-xl gap-1"
                            >
                              <MessageCircle className="h-3 w-3" />
                              <span>WA</span>
                            </Button>
                          )}
                          {c.totalDebt > 0 && (
                            <Button
                              variant="default"
                              size="sm"
                              onClick={() => {
                                setSelectedCustomer(c);
                                setIsSettleModalOpen(true);
                              }}
                              className="touch-press h-8 px-2.5 text-[11px] font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-xl"
                            >
                              Lunas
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
        </div>

        <AddCustomerModal
          isOpen={isAddCustModalOpen}
          onClose={() => {
            setIsAddCustModalOpen(false);
            setEditingCustomer(null);
          }}
          customerToEdit={editingCustomer}
          shopProfile={shopProfile}
          onSave={handleSaveCustomer}
        />

        <SettleDebtModal
          isOpen={isSettleModalOpen}
          onClose={() => {
            setIsSettleModalOpen(false);
            setSelectedCustomer(null);
          }}
          customer={selectedCustomer}
          onSave={handleProcessSettle}
        />
      </FeatureGate>
    </DashboardLayout>
  );
}
