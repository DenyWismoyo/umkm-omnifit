"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAuth } from "@/context/AuthContext";
import { useConfirm } from "@/context/ConfirmContext";
import {
  IncomingOrder,
  RestaurantTable,
  TableAccentColor,
  TableShape,
  TableStatus,
} from "@/types";
import { PageHeader } from "@/components/common/PageHeader";
import { FeatureGate } from "@/components/common/FeatureGate";
import { AppModal, AppFormModal } from "@/components/shared/modal/AppModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/shared/forms/CurrencyInput";
import { TableQrStudioTab } from "@/components/tables/TableQrStudioTab";
import { TableMenuManagerTab } from "@/components/tables/TableMenuManagerTab";
import {
  buildTableMenuUrl,
  DEFAULT_TABLE_QR_PRINT_OPTIONS,
  printTableQrCards,
} from "@/lib/tableQrPrinter";
import {
  subscribeTables,
  subscribeIncomingOrders,
  addTable,
  batchAddTables,
  updateTableStatus,
  deleteTable,
} from "@/services/firestore";
import { cn, formatRupiah } from "@/lib/utils";
import {
  Plus,
  LayoutGrid,
  Users,
  Loader2,
  QrCode,
  UtensilsCrossed,
  Clock,
  Copy,
  Printer,
  Edit2,
  Trash2,
  ShoppingCart,
  Sparkles,
  MessageCircle,
  BellRing,
  CheckCircle2,
  CalendarClock,
  Brush,
  Layers,
  Search,
} from "lucide-react";
import { toast } from "sonner";

const DEFAULT_ZONES = ["Indoor", "Outdoor", "VIP", "Lantai 2", "Bar", "Smoking"];

const STATUS_META: Record<
  TableStatus,
  {
    label: string;
    cardClass: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  available: {
    label: "Kosong",
    cardClass: "bg-white border-emerald-200/90 hover:border-emerald-400",
    badgeClass: "bg-emerald-100 text-emerald-800",
    dotClass: "bg-emerald-500",
  },
  occupied: {
    label: "Terisi",
    cardClass: "bg-rose-50/50 border-rose-300 hover:border-rose-400",
    badgeClass: "bg-rose-100 text-rose-800",
    dotClass: "bg-rose-500 animate-pulse",
  },
  reserved: {
    label: "Reservasi",
    cardClass: "bg-amber-50/60 border-amber-300 hover:border-amber-400",
    badgeClass: "bg-amber-100 text-amber-900",
    dotClass: "bg-amber-500",
  },
  cleaning: {
    label: "Dibersihkan",
    cardClass: "bg-sky-50/50 border-sky-300 hover:border-sky-400",
    badgeClass: "bg-sky-100 text-sky-800",
    dotClass: "bg-sky-500",
  },
};

function formatDurationMinutes(isoStart?: string): string {
  if (!isoStart) return "";
  const diffMin = Math.max(1, Math.floor((Date.now() - new Date(isoStart).getTime()) / 60000));
  if (diffMin < 60) return `${diffMin} mnt`;
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return m > 0 ? `${h}j ${m}m` : `${h} jam`;
}

export default function TableManagementPage() {
  const router = useRouter();
  const confirmAction = useConfirm();
  const { user, storeOwnerUid, shopProfile } = useAuth();
  const activeUid = storeOwnerUid || user?.uid || "";

  const [activeTab, setActiveTab] = useState<"floor" | "qr_studio" | "menu_manager">("floor");
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [incomingOrders, setIncomingOrders] = useState<IncomingOrder[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [selectedZone, setSelectedZone] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<TableStatus | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Selected Table Detail Control Modal
  const [detailTable, setDetailTable] = useState<RestaurantTable | null>(null);
  const [guestNameInput, setGuestNameInput] = useState("");
  const [guestPhoneInput, setGuestPhoneInput] = useState("");
  const [reservedTimeInput, setReservedTimeInput] = useState("");
  const [tableNotesInput, setTableNotesInput] = useState("");
  const [isUpdatingDetail, setIsUpdatingDetail] = useState(false);

  // Add / Edit Table Modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<RestaurantTable | null>(null);
  const [formNumber, setFormNumber] = useState("");
  const [formZone, setFormZone] = useState("Indoor");
  const [formCapacity, setFormCapacity] = useState("4");
  const [formShape, setFormShape] = useState<TableShape>("square");
  const [formAccent, setFormAccent] = useState<TableAccentColor>("emerald");
  const [formMinSpend, setFormMinSpend] = useState<number>(0);
  const [formNotes, setFormNotes] = useState("");
  const [formQrHeadline, setFormQrHeadline] = useState("");
  const [formQrSubtext, setFormQrSubtext] = useState("");
  const [isSavingForm, setIsSavingForm] = useState(false);

  // Bulk Table Generator Modal
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [bulkPrefix, setBulkPrefix] = useState("Meja ");
  const [bulkStart, setBulkStart] = useState("1");
  const [bulkCount, setBulkCount] = useState("6");
  const [bulkZone, setBulkZone] = useState("Indoor");
  const [bulkCapacity, setBulkCapacity] = useState("4");
  const [bulkShape, setBulkShape] = useState<TableShape>("square");
  const [isGeneratingBulk, setIsGeneratingBulk] = useState(false);

  useEffect(() => {
    if (!activeUid) return;
    const unsubTables = subscribeTables(activeUid, (data) => {
      setTables(data as RestaurantTable[]);
      setLoading(false);
    });
    const unsubOrders = subscribeIncomingOrders(activeUid, (orders) => {
      setIncomingOrders(orders as IncomingOrder[]);
    });
    return () => {
      unsubTables();
      unsubOrders();
    };
  }, [activeUid]);

  // Keep detail modal synced when real-time snapshot updates
  useEffect(() => {
    if (!detailTable) return;
    const fresh = tables.find((t) => t.id === detailTable.id);
    if (fresh) {
      setDetailTable(fresh);
    }
  }, [tables, detailTable?.id]);

  const zones = useMemo(() => {
    const unique = new Set<string>();
    tables.forEach((t) => unique.add(t.zone?.trim() || "Indoor"));
    return Array.from(unique);
  }, [tables]);

  const activeOrdersByTable = useMemo(() => {
    const map = new Map<string, IncomingOrder[]>();
    incomingOrders
      .filter((o) => o.status === "PENDING" || o.status === "COOKING")
      .forEach((o) => {
        const key = (o.tableNumber || "").trim().toLowerCase();
        if (!key) return;
        const arr = map.get(key) || [];
        arr.push(o);
        map.set(key, arr);
      });
    return map;
  }, [incomingOrders]);

  const filteredTables = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tables.filter((t) => {
      const zoneVal = t.zone?.trim() || "Indoor";
      const matchZone = selectedZone === "all" || zoneVal === selectedZone;
      const matchStatus = selectedStatus === "all" || t.status === selectedStatus;
      const matchSearch =
        !q ||
        t.tableNumber.toLowerCase().includes(q) ||
        zoneVal.toLowerCase().includes(q) ||
        (t.customerName || "").toLowerCase().includes(q);
      return matchZone && matchStatus && matchSearch;
    });
  }, [tables, selectedZone, selectedStatus, searchQuery]);

  const stats = useMemo(() => {
    const total = tables.length;
    const available = tables.filter((t) => t.status === "available").length;
    const occupied = tables.filter((t) => t.status === "occupied").length;
    const reserved = tables.filter((t) => t.status === "reserved").length;
    const occupancyPct = total > 0 ? Math.round((occupied / total) * 100) : 0;
    return { total, available, occupied, reserved, occupancyPct };
  }, [tables]);

  const openCreateModal = () => {
    setEditingTable(null);
    const nextNum = String(tables.length + 1).padStart(2, "0");
    setFormNumber(`Meja ${nextNum}`);
    setFormZone(selectedZone !== "all" ? selectedZone : "Indoor");
    setFormCapacity("4");
    setFormShape("square");
    setFormAccent("emerald");
    setFormMinSpend(0);
    setFormNotes("");
    setFormQrHeadline("");
    setFormQrSubtext("");
    setIsFormOpen(true);
  };

  const openEditModal = (t: RestaurantTable) => {
    setEditingTable(t);
    setFormNumber(t.tableNumber);
    setFormZone(t.zone || "Indoor");
    setFormCapacity(String(t.capacity || 4));
    setFormShape(t.shape || "square");
    setFormAccent(t.colorAccent || "emerald");
    setFormMinSpend(t.minimumSpend || 0);
    setFormNotes(t.notes || "");
    setFormQrHeadline(t.qrHeadline || "");
    setFormQrSubtext(t.qrSubtext || "");
    setDetailTable(null);
    setIsFormOpen(true);
  };

  const openDetailModal = (t: RestaurantTable) => {
    setDetailTable(t);
    setGuestNameInput(t.customerName || "");
    setGuestPhoneInput(t.customerPhone || "");
    setReservedTimeInput(t.reservedTime || "");
    setTableNotesInput(t.notes || "");
  };

  const handleSaveTableForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUid) return;
    if (!formNumber.trim()) {
      toast.error("Nomor / nama meja wajib diisi.");
      return;
    }

    const payload = {
      tableNumber: formNumber.trim(),
      zone: formZone.trim() || "Indoor",
      capacity: Math.max(1, Number(formCapacity) || 4),
      shape: formShape,
      colorAccent: formAccent,
      minimumSpend: Math.max(0, Number(formMinSpend) || 0),
      notes: formNotes.trim(),
      qrHeadline: formQrHeadline.trim(),
      qrSubtext: formQrSubtext.trim(),
    };

    try {
      setIsSavingForm(true);
      if (editingTable) {
        await updateTableStatus(activeUid, editingTable.id, payload);
        toast.success(`Meja "${payload.tableNumber}" diperbarui!`);
      } else {
        await addTable(activeUid, {
          ...payload,
          status: "available" as TableStatus,
        });
        toast.success(`Meja "${payload.tableNumber}" ditambahkan!`);
      }
      setIsFormOpen(false);
    } catch (err: any) {
      toast.error("Gagal menyimpan meja: " + (err?.message || "Error"));
    } finally {
      setIsSavingForm(false);
    }
  };

  const handleGenerateBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUid) return;
    const count = Math.max(1, Math.min(40, Number(bulkCount) || 6));
    const start = Math.max(1, Number(bulkStart) || 1);
    const existingNames = new Set(tables.map((t) => t.tableNumber.trim().toLowerCase()));

    const batchItems: any[] = [];
    for (let i = 0; i < count; i++) {
      const idx = start + i;
      const padded = idx < 10 ? `0${idx}` : String(idx);
      const name = `${bulkPrefix}${padded}`.trim();
      if (existingNames.has(name.toLowerCase())) continue;
      batchItems.push({
        tableNumber: name,
        zone: bulkZone.trim() || "Indoor",
        capacity: Math.max(1, Number(bulkCapacity) || 4),
        shape: bulkShape,
        colorAccent: "emerald",
        status: "available" as TableStatus,
      });
    }

    if (batchItems.length === 0) {
      toast.info("Semua nomor meja pada rentang tersebut sudah ada.");
      return;
    }

    try {
      setIsGeneratingBulk(true);
      const created = await batchAddTables(activeUid, batchItems);
      toast.success(`${created} meja baru berhasil dibuat sekaligus!`);
      setIsBulkOpen(false);
    } catch (err: any) {
      toast.error("Gagal membuat meja massal: " + (err?.message || "Error"));
    } finally {
      setIsGeneratingBulk(false);
    }
  };

  const handleChangeStatus = async (table: RestaurantTable, nextStatus: TableStatus) => {
    if (!activeUid) return;
    try {
      setIsUpdatingDetail(true);
      const updates: Record<string, any> = {
        status: nextStatus,
        customerName: nextStatus === "available" ? "" : guestNameInput.trim(),
        customerPhone: nextStatus === "available" ? "" : guestPhoneInput.trim(),
        reservedTime: nextStatus === "reserved" ? reservedTimeInput.trim() : "",
        notes: tableNotesInput.trim(),
        occupiedSince:
          nextStatus === "occupied"
            ? table.occupiedSince || new Date().toISOString()
            : "",
      };
      await updateTableStatus(activeUid, table.id, updates);
      toast.success(`${table.tableNumber} → ${STATUS_META[nextStatus].label}`);
    } catch {
      toast.error("Gagal memperbarui status meja.");
    } finally {
      setIsUpdatingDetail(false);
    }
  };

  const handleSaveGuestDetails = async () => {
    if (!activeUid || !detailTable) return;
    try {
      setIsUpdatingDetail(true);
      await updateTableStatus(activeUid, detailTable.id, {
        customerName: guestNameInput.trim(),
        customerPhone: guestPhoneInput.trim(),
        reservedTime: reservedTimeInput.trim(),
        notes: tableNotesInput.trim(),
      });
      toast.success(`Detail tamu ${detailTable.tableNumber} tersimpan.`);
    } catch {
      toast.error("Gagal menyimpan detail tamu.");
    } finally {
      setIsUpdatingDetail(false);
    }
  };

  const handleDeleteTable = async (t: RestaurantTable) => {
    if (!activeUid) return;
    const ok = await confirmAction({
      title: `Hapus "${t.tableNumber}"?`,
      description: "Meja ini akan dihapus dari denah. QR lama yang tercetak tetap mengarah ke menu toko.",
      confirmText: "Ya, Hapus",
      variant: "danger",
    });
    if (!ok) return;
    try {
      await deleteTable(activeUid, t.id);
      setDetailTable(null);
      toast.success(`"${t.tableNumber}" berhasil dihapus.`);
    } catch {
      toast.error("Gagal menghapus meja.");
    }
  };

  const handleQuickPrintTableQr = async (t: RestaurantTable) => {
    try {
      await printTableQrCards([t], shopProfile, {
        ...DEFAULT_TABLE_QR_PRINT_OPTIONS,
        layout: "a6_tent",
      });
    } catch {
      toast.error("Gagal mencetak QR meja.");
    }
  };

  return (
    <DashboardLayout>
      <FeatureGate
        requiredTier="pro"
        requiredIndustry={["fnb", "coffeeshop", "universal"]}
        featureName="Manajemen Meja, QR Stand & Menu Digital"
        description="Kelola denah meja per area/zona, reservasi tamu, cetak stiker QR/barcode massal, dan kontrol ketersediaan menu self-order real-time."
      >
        <div className="space-y-4 sm:space-y-5 max-w-6xl mx-auto pb-12">
          <PageHeader
            title="Manajemen Meja & QR Menu"
            description="Atur denah meja per area, cetak stand/stiker QR massal, salin pintasan link, dan kontrol menu self-order."
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setIsBulkOpen(true)}
                  className="touch-press h-9 text-xs font-bold gap-1.5 rounded-xl border-indigo-200 bg-indigo-50/50 text-indigo-800 hover:bg-indigo-100"
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>Buat Massal</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={openCreateModal}
                  className="touch-press h-9 bg-emerald-600 hover:bg-emerald-700 font-bold text-white shadow-xs rounded-xl text-xs gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  <span>Tambah Meja</span>
                </Button>
              </div>
            }
          />

          {/* 3-Tab Hub Navigation */}
          <div className="flex items-center p-1.5 bg-slate-100/90 border border-slate-200/90 rounded-2xl gap-1 overflow-x-auto no-scrollbar">
            {[
              { id: "floor" as const, label: "Denah & Status Meja", short: "Denah Meja", icon: LayoutGrid, badge: tables.length },
              { id: "qr_studio" as const, label: "Cetak QR, Barcode & Pintasan", short: "Cetak QR", icon: QrCode },
              { id: "menu_manager" as const, label: "Menu Meja (Self-Order)", short: "Menu Meja", icon: UtensilsCrossed },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`touch-press flex-1 sm:flex-none flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                    active
                      ? "bg-white text-slate-950 shadow-xs border border-slate-200/80 font-black"
                      : "text-slate-500 hover:text-slate-800 hover:bg-white/50"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${active ? "text-emerald-600" : "text-slate-400"}`} />
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.short}</span>
                  {typeof tab.badge === "number" && (
                    <span className="text-[10px] font-black bg-slate-200 text-slate-700 px-1.5 rounded-full">
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* ==============================================================
           * TAB 1: DENAH & STATUS MEJA INTERAKTIF
           * ============================================================== */}
          {activeTab === "floor" && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* Compact KPI Strip */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3">
                <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Total Meja
                  </span>
                  <p className="text-xl font-black text-slate-900 mt-0.5">{stats.total}</p>
                  <span className="text-[10.5px] text-slate-500">
                    Okupansi {stats.occupancyPct}%
                  </span>
                </div>
                <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 shadow-2xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    Kosong / Siap
                  </span>
                  <p className="text-xl font-black text-emerald-900 mt-0.5">{stats.available}</p>
                  <span className="text-[10.5px] text-emerald-700/80">Siap menerima tamu</span>
                </div>
                <div className="rounded-2xl border border-rose-200/80 bg-rose-50/40 p-3.5 shadow-2xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
                    Sedang Terisi
                  </span>
                  <p className="text-xl font-black text-rose-900 mt-0.5">{stats.occupied}</p>
                  <span className="text-[10.5px] text-rose-700/80">Tamu dine-in aktif</span>
                </div>
                <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-3.5 shadow-2xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                    Reservasi
                  </span>
                  <p className="text-xl font-black text-amber-950 mt-0.5">{stats.reserved}</p>
                  <span className="text-[10.5px] text-amber-800/80">Sudah dipesan tamu</span>
                </div>
              </div>

              {/* Filter Bar: Search + Area/Zone + Status */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-3 space-y-2.5 shadow-2xs">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari nomor meja, area, atau nama tamu..."
                      className="pl-9 h-9 text-xs rounded-xl bg-slate-50 focus:bg-white"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {(["all", "available", "occupied", "reserved", "cleaning"] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setSelectedStatus(st)}
                        className={`touch-press h-9 px-2.5 rounded-xl text-[11px] font-bold border whitespace-nowrap cursor-pointer ${
                          selectedStatus === st
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {st === "all" ? "Semua Status" : STATUS_META[st].label}
                      </button>
                    ))}
                  </div>
                </div>

                {zones.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    <button
                      type="button"
                      onClick={() => setSelectedZone("all")}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap cursor-pointer ${
                        selectedZone === "all"
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      Semua Area ({tables.length})
                    </button>
                    {zones.map((z) => {
                      const count = tables.filter((t) => (t.zone?.trim() || "Indoor") === z).length;
                      return (
                        <button
                          key={z}
                          type="button"
                          onClick={() => setSelectedZone(z)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap cursor-pointer ${
                            selectedZone === z
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          {z} ({count})
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Floor Plan Cards Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {loading ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="h-36 bg-slate-100 animate-pulse rounded-2xl" />
                  ))
                ) : filteredTables.length === 0 ? (
                  <div className="col-span-full py-12 text-center border-2 border-dashed border-slate-200 bg-white rounded-3xl space-y-3">
                    <LayoutGrid className="w-10 h-10 text-slate-300 mx-auto" />
                    <div>
                      <h3 className="font-extrabold text-slate-800 text-sm">
                        {tables.length === 0 ? "Belum Ada Meja Terdaftar" : "Tidak Ada Meja yang Cocok"}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {tables.length === 0
                          ? "Buat 1 meja atau generate 10+ meja sekaligus dalam 1 klik."
                          : "Coba ubah filter area atau status meja."}
                      </p>
                    </div>
                    {tables.length === 0 && (
                      <div className="flex justify-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => setIsBulkOpen(true)}
                          className="rounded-xl font-bold bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5 text-xs"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          Buat 6 Meja Otomatis
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={openCreateModal}
                          className="rounded-xl font-bold text-xs"
                        >
                          Tambah 1 Meja
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  filteredTables.map((table) => {
                    const meta = STATUS_META[table.status] || STATUS_META.available;
                    const liveOrders =
                      activeOrdersByTable.get(table.tableNumber.trim().toLowerCase()) || [];
                    const tableUrl = buildTableMenuUrl(shopProfile, table.tableNumber);

                    return (
                      <div
                        key={table.id}
                        onClick={() => openDetailModal(table)}
                        className={cn(
                          "touch-press group relative flex flex-col justify-between p-3.5 rounded-2xl border-2 transition-all cursor-pointer shadow-2xs hover:shadow-md",
                          meta.cardClass
                        )}
                      >
                        {/* Top row: Status pill + Quick QR/Link icons */}
                        <div className="flex items-start justify-between gap-1.5">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                              meta.badgeClass
                            )}
                          >
                            <span className={cn("h-1.5 w-1.5 rounded-full", meta.dotClass)} />
                            <span>{meta.label}</span>
                          </span>

                          <div
                            className="flex items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(tableUrl);
                                toast.success(`Link ${table.tableNumber} disalin!`);
                              }}
                              title="Salin Link QR Meja"
                              className="h-7 w-7 rounded-lg bg-white/90 border border-slate-200/80 text-slate-500 hover:text-emerald-700 flex items-center justify-center cursor-pointer"
                            >
                              <Copy className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuickPrintTableQr(table)}
                              title="Cetak Stand QR Meja Ini"
                              className="h-7 w-7 rounded-lg bg-white/90 border border-slate-200/80 text-slate-500 hover:text-slate-900 flex items-center justify-center cursor-pointer"
                            >
                              <QrCode className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Middle: Shape Visual + Table Number */}
                        <div className="my-3 flex items-center gap-2.5">
                          <div
                            className={cn(
                              "flex h-10 w-10 shrink-0 items-center justify-center border font-black text-xs bg-white/90 text-slate-800 border-slate-200/80 shadow-2xs",
                              table.shape === "round"
                                ? "rounded-full"
                                : table.shape === "booth"
                                ? "rounded-2xl"
                                : "rounded-xl"
                            )}
                          >
                            <Users className="h-4 w-4 text-slate-500" />
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-black text-base sm:text-lg text-slate-900 truncate leading-tight">
                              {table.tableNumber}
                            </h3>
                            <p className="text-[10.5px] font-semibold text-slate-500 truncate">
                              {table.zone || "Indoor"} • {table.capacity || 4} Kursi
                            </p>
                          </div>
                        </div>

                        {/* Bottom: Live Info (Orders / Timer / Guest / Min Spend) */}
                        <div className="pt-2 border-t border-slate-200/70 space-y-1 text-[10.5px]">
                          {liveOrders.length > 0 && (
                            <div className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 text-white px-2 py-0.5 font-extrabold text-[10px]">
                              <BellRing className="h-3 w-3 animate-bounce" />
                              <span>{liveOrders.length} Pesanan QR Aktif</span>
                            </div>
                          )}

                          {table.status === "occupied" && table.occupiedSince && (
                            <div className="flex items-center justify-between text-rose-700 font-bold">
                              <span className="truncate">{table.customerName || "Tamu Dine-In"}</span>
                              <span className="inline-flex items-center gap-0.5 shrink-0">
                                <Clock className="h-3 w-3" />
                                {formatDurationMinutes(table.occupiedSince)}
                              </span>
                            </div>
                          )}

                          {table.status === "reserved" && (
                            <div className="flex items-center justify-between text-amber-900 font-bold">
                              <span className="truncate">{table.customerName || "Reservasi"}</span>
                              {table.reservedTime && (
                                <span className="shrink-0 font-mono">{table.reservedTime}</span>
                              )}
                            </div>
                          )}

                          {table.status === "available" && (
                            <div className="flex items-center justify-between text-slate-400">
                              <span>Ketuk untuk kontrol</span>
                              {table.minimumSpend && table.minimumSpend > 0 ? (
                                <span className="font-bold text-indigo-700">
                                  Min {formatRupiah(table.minimumSpend)}
                                </span>
                              ) : null}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* ==============================================================
           * TAB 2: STUDIO CETAK QR, BARCODE & LINK PINTASAN
           * ============================================================== */}
          {activeTab === "qr_studio" && (
            <TableQrStudioTab tables={tables} shopProfile={shopProfile} />
          )}

          {/* ==============================================================
           * TAB 3: MENU MEJA & KONTROL SELF-ORDER
           * ============================================================== */}
          {activeTab === "menu_manager" && activeUid && (
            <TableMenuManagerTab activeUid={activeUid} />
          )}
        </div>

        {/* ================================================================
         * MODAL DETAIL & KONTROL CEPAT MEJA
         * ================================================================ */}
        <AppModal
          open={Boolean(detailTable)}
          onOpenChange={(open) => {
            if (!open) setDetailTable(null);
          }}
          size="sm"
          title={detailTable ? `Kontrol ${detailTable.tableNumber}` : "Detail Meja"}
          description={
            detailTable
              ? `${detailTable.zone || "Indoor"} • Kapasitas ${detailTable.capacity || 4} Kursi${
                  detailTable.minimumSpend ? ` • Min. Order ${formatRupiah(detailTable.minimumSpend)}` : ""
                }`
              : undefined
          }
          bodyClassName="space-y-4 p-4 sm:p-5 text-xs"
          footer={
            detailTable && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => openEditModal(detailTable)}
                    className="h-9 text-xs font-bold gap-1 rounded-xl"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDeleteTable(detailTable)}
                    className="h-9 w-9 p-0 text-rose-600 hover:bg-rose-50 rounded-xl"
                    title="Hapus Meja"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    const num = detailTable.tableNumber;
                    setDetailTable(null);
                    router.push(`/pos?table=${encodeURIComponent(num)}`);
                  }}
                  className="h-9 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold gap-1.5 rounded-xl"
                >
                  <ShoppingCart className="h-3.5 w-3.5" />
                  <span>Buka Kasir POS</span>
                </Button>
              </div>
            )
          }
        >
          {detailTable && (
            <>
              {/* 1-Tap Status Switcher */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block">Ubah Status Meja (1-Klik):</label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: "available" as const, label: "Kosong / Siap", icon: CheckCircle2 },
                      { id: "occupied" as const, label: "Terisi (Dine-In)", icon: Users },
                      { id: "reserved" as const, label: "Reservasi", icon: CalendarClock },
                      { id: "cleaning" as const, label: "Dibersihkan", icon: Brush },
                    ] as const
                  ).map((st) => {
                    const Icon = st.icon;
                    const active = detailTable.status === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        disabled={isUpdatingDetail}
                        onClick={() => handleChangeStatus(detailTable, st.id)}
                        className={`touch-press h-10 rounded-xl border px-3 text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                          active
                            ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span>{st.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Info Tamu & Reservasi */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                <span className="font-extrabold text-slate-800 block">
                  Detail Tamu / Reservasi (Opsional)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Input
                    value={guestNameInput}
                    onChange={(e) => setGuestNameInput(e.target.value)}
                    placeholder="Nama tamu (mis. Pak Andi)"
                    className="h-9 bg-white text-xs"
                  />
                  <Input
                    value={guestPhoneInput}
                    onChange={(e) => setGuestPhoneInput(e.target.value)}
                    placeholder="No. WA tamu (0812...)"
                    className="h-9 bg-white text-xs font-mono"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Input
                    type="time"
                    value={reservedTimeInput}
                    onChange={(e) => setReservedTimeInput(e.target.value)}
                    className="h-9 bg-white text-xs"
                  />
                  <Input
                    value={tableNotesInput}
                    onChange={(e) => setTableNotesInput(e.target.value)}
                    placeholder="Catatan (mis. kursi bayi)"
                    className="h-9 bg-white text-xs"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  {guestPhoneInput.trim() ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        let p = guestPhoneInput.replace(/\D/g, "");
                        if (p.startsWith("0")) p = `62${p.slice(1)}`;
                        const tableUrl = buildTableMenuUrl(shopProfile, detailTable.tableNumber);
                        const msg = `Halo Kak ${guestNameInput || ""}, reservasi *${detailTable.tableNumber}* di *${shopProfile?.shopName || "Toko Kami"}*${reservedTimeInput ? ` pukul *${reservedTimeInput}*` : ""} sudah kami siapkan! Lihat menu lebih awal di:\n${tableUrl}`;
                        window.open(
                          `https://api.whatsapp.com/send?phone=${p}&text=${encodeURIComponent(msg)}`,
                          "_blank"
                        );
                      }}
                      className="h-8 text-[11px] font-bold border-emerald-300 text-emerald-700 bg-white gap-1 rounded-xl"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>Konfirmasi WA</span>
                    </Button>
                  ) : (
                    <span />
                  )}
                  <Button
                    type="button"
                    size="sm"
                    disabled={isUpdatingDetail}
                    onClick={handleSaveGuestDetails}
                    className="h-8 px-3 bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold rounded-xl"
                  >
                    Simpan Detail
                  </Button>
                </div>
              </div>

              {/* Aksi QR & Link Pintasan Meja Ini */}
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const url = buildTableMenuUrl(shopProfile, detailTable.tableNumber);
                    navigator.clipboard.writeText(url);
                    toast.success(`Link ${detailTable.tableNumber} disalin!`);
                  }}
                  className="h-9 text-xs font-bold gap-1.5 rounded-xl"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin Link QR</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleQuickPrintTableQr(detailTable)}
                  className="h-9 text-xs font-bold gap-1.5 rounded-xl border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Cetak Stand QR</span>
                </Button>
              </div>
            </>
          )}
        </AppModal>

        {/* ================================================================
         * MODAL TAMBAH / EDIT MEJA (KUSTOMISASI PENUH)
         * ================================================================ */}
        <AppFormModal
          open={isFormOpen}
          onOpenChange={setIsFormOpen}
          onSubmit={handleSaveTableForm}
          size="md"
          title={editingTable ? `Edit ${editingTable.tableNumber}` : "Tambah Meja Baru"}
          description="Kustomisasi nama meja, area/zona, bentuk, kapasitas, minimal order VIP, hingga teks QR khusus."
          bodyClassName="space-y-3.5 p-4 sm:p-5 text-xs"
          footer={
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsFormOpen(false)}>
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSavingForm}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5"
              >
                {isSavingForm && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{editingTable ? "Simpan Perubahan" : "Tambah Meja"}</span>
              </Button>
            </div>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Nomor / Nama Meja *</label>
              <Input
                value={formNumber}
                onChange={(e) => setFormNumber(e.target.value)}
                placeholder="Contoh: Meja 01, VIP-A, Bar 02"
                required
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Kapasitas (Kursi)</label>
              <Input
                type="number"
                min="1"
                value={formCapacity}
                onChange={(e) => setFormCapacity(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-bold text-slate-700 block">Area / Zona Meja</label>
            <Input
              value={formZone}
              onChange={(e) => setFormZone(e.target.value)}
              placeholder="Ketik bebas: Indoor, Outdoor, VIP, Lantai 2, Rooftop..."
              className="h-9 text-xs"
            />
            <div className="flex flex-wrap gap-1.5">
              {DEFAULT_ZONES.map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setFormZone(z)}
                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border cursor-pointer ${
                    formZone === z
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {z}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Bentuk Meja</label>
              <select
                value={formShape}
                onChange={(e) => setFormShape(e.target.value as TableShape)}
                className="w-full h-9.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
              >
                <option value="square">Kotak (Standar)</option>
                <option value="round">Bundar (Kafe)</option>
                <option value="rect">Persegi Panjang (Grup)</option>
                <option value="booth">Sofa / Booth / VIP</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Minimal Order VIP (Opsional)</label>
              <CurrencyInput
                value={formMinSpend}
                onChange={setFormMinSpend}
                placeholder="Rp 0 (Tanpa minimal)"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-bold text-slate-700">Catatan Meja (Opsional)</label>
            <Input
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="Misal: Dekat stopkontak, view jendela, smoking area"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
            <span className="font-bold text-slate-700 block">
              Kustomisasi Teks QR Khusus Meja Ini (Opsional)
            </span>
            <Input
              value={formQrHeadline}
              onChange={(e) => setFormQrHeadline(e.target.value)}
              placeholder="Judul QR khusus (kosongkan = ikut default studio)"
              className="h-9 bg-white text-xs"
            />
            <Input
              value={formQrSubtext}
              onChange={(e) => setFormQrSubtext(e.target.value)}
              placeholder="Instruksi QR khusus (mis. Panggil waiter untuk menu VIP)"
              className="h-9 bg-white text-xs"
            />
          </div>
        </AppFormModal>

        {/* ================================================================
         * MODAL BUAT BANYAK MEJA SEKALIGUS (BULK GENERATOR)
         * ================================================================ */}
        <AppFormModal
          open={isBulkOpen}
          onOpenChange={setIsBulkOpen}
          onSubmit={handleGenerateBulk}
          size="sm"
          title="Buat Banyak Meja Sekaligus"
          description="Generate puluhan meja sekaligus per zona/area dalam 1 klik."
          bodyClassName="space-y-3.5 p-4 sm:p-5 text-xs"
          footer={
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsBulkOpen(false)}>
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isGeneratingBulk}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold gap-1.5"
              >
                {isGeneratingBulk && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Generate {bulkCount || 0} Meja</span>
              </Button>
            </div>
          }
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Awalan Nama</label>
              <Input
                value={bulkPrefix}
                onChange={(e) => setBulkPrefix(e.target.value)}
                placeholder="Meja / VIP / Bar "
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Area / Zona</label>
              <Input
                value={bulkZone}
                onChange={(e) => setBulkZone(e.target.value)}
                placeholder="Indoor / Outdoor / VIP"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Mulai No.</label>
              <Input
                type="number"
                min="1"
                value={bulkStart}
                onChange={(e) => setBulkStart(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Jumlah</label>
              <Input
                type="number"
                min="1"
                max="40"
                value={bulkCount}
                onChange={(e) => setBulkCount(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Kursi/Meja</label>
              <Input
                type="number"
                min="1"
                value={bulkCapacity}
                onChange={(e) => setBulkCapacity(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-bold text-slate-700">Bentuk Meja</label>
            <select
              value={bulkShape}
              onChange={(e) => setBulkShape(e.target.value as TableShape)}
              className="w-full h-9.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
            >
              <option value="square">Kotak</option>
              <option value="round">Bundar</option>
              <option value="rect">Persegi Panjang</option>
              <option value="booth">Sofa / Booth</option>
            </select>
          </div>

          <div className="rounded-xl bg-indigo-50/70 border border-indigo-200 p-2.5 text-[11px] text-indigo-900">
            Preview hasil:{" "}
            <strong>
              {`${bulkPrefix}${String(Math.max(1, Number(bulkStart) || 1)).padStart(2, "0")}`}
            </strong>{" "}
            s/d{" "}
            <strong>
              {`${bulkPrefix}${String(
                Math.max(1, Number(bulkStart) || 1) + Math.max(1, Number(bulkCount) || 1) - 1
              ).padStart(2, "0")}`}
            </strong>{" "}
            ({bulkZone || "Indoor"}).
          </div>
        </AppFormModal>
      </FeatureGate>
    </DashboardLayout>
  );
}
