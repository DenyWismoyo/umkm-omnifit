"use client";

import React, { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAuth } from "@/context/AuthContext";
import {
  subscribeLaundryOrders,
  updateLaundryStatus,
  createLaundryOrder,
  syncPublicLaundryTracking,
} from "@/services/firestore";
import { LaundryOrder, LaundryServiceType } from "@/types";
import { PageHeader } from "@/components/common/PageHeader";
import { FeatureGate } from "@/components/common/FeatureGate";
import { LaundryKanbanColumn } from "@/components/laundry/LaundryKanbanColumn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/shared/forms/CurrencyInput";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Search, Plus, Loader2 } from "lucide-react";

export default function LaundryQueuePage() {
  const { user, storeOwnerUid, shopProfile } = useAuth();
  const activeUid = storeOwnerUid || user?.uid;

  const [orders, setOrders] = useState<LaundryOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [serviceType, setServiceType] = useState<LaundryServiceType>("kiloan");
  const [weightKg, setWeightKg] = useState("2");
  const [totalAmount, setTotalAmount] = useState(12000);
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!activeUid) return;
    const unsub = subscribeLaundryOrders(activeUid, (orderList) => {
      setOrders(orderList as LaundryOrder[]);
      setLoading(false);
    });
    return () => unsub();
  }, [activeUid]);

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUid) return;
    if (!customerName.trim()) {
      toast.error("Nama pelanggan wajib diisi.");
      return;
    }

    try {
      setIsSubmitting(true);
      const orderNumber = `LDR-${Date.now().toString().slice(-5)}`;
      const weight = Number(weightKg) || 1;
      const orderData = {
        orderNumber,
        customerName: customerName.trim(),
        ...(customerPhone.trim() ? { customerPhone: customerPhone.trim() } : {}),
        serviceType,
        weightKg: serviceType === "kiloan" ? weight : undefined,
        totalItems: serviceType !== "kiloan" ? weight : undefined,
        pricePerKgOrItem: Math.round((Number(totalAmount) || 0) / Math.max(1, weight)),
        totalAmount: Number(totalAmount) || 0,
        status: "pending" as const,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      };
      await createLaundryOrder(activeUid, orderData);
      if (shopProfile?.storeCode) {
        syncPublicLaundryTracking({
          ownerUid: activeUid,
          storeCode: shopProfile.storeCode,
          storeName: shopProfile.shopName || "Laundry UMKM",
          order: orderData,
        }).catch(() => {});
      }
      toast.success(`Nota laundry ${orderNumber} berhasil ditambahkan ke antrean!`);
      setCustomerName("");
      setCustomerPhone("");
      setNotes("");
      setIsAddOpen(false);
    } catch (err: any) {
      toast.error("Gagal membuat antrean laundry: " + (err?.message || "Error"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateStatus = async (orderId: string, status: string) => {
    if (!activeUid) return;
    try {
      await updateLaundryStatus(activeUid, orderId, status);
      const targetOrder = orders.find((o) => o.id === orderId);
      if (targetOrder && shopProfile?.storeCode) {
        syncPublicLaundryTracking({
          ownerUid: activeUid,
          storeCode: shopProfile.storeCode,
          storeName: shopProfile.shopName || "Laundry UMKM",
          order: { ...targetOrder, status: status as any },
        }).catch(() => {});
      }
      toast.success("Status laundry diperbarui & link tracking pelanggan disinkronkan.");
    } catch {
      toast.error("Gagal mengubah status.");
    }
  };

  const filteredOrders = orders.filter(
    (o) =>
      o.orderNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      o.customerName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const pendingOrders = filteredOrders.filter((o) => o.status === "pending");
  const washingOrders = filteredOrders.filter((o) => o.status === "washing");
  const ironingOrders = filteredOrders.filter((o) => o.status === "ironing");
  const readyOrders = filteredOrders.filter((o) => o.status === "ready");

  return (
    <DashboardLayout>
      <FeatureGate
        requiredTier="pro"
        requiredIndustry={["laundry"]}
        featureName="Sistem Manajemen Laundry"
        description="Kelola alur kerja laundry dari antrean, mesin cuci, setrika, hingga siap diambil."
      >
        <div className="space-y-4 sm:space-y-6 max-w-7xl mx-auto pb-12">
          <PageHeader
            title="Antrean Laundry (Kiloan & Satuan)"
            description="Lacak proses pakaian pelanggan secara real-time."
            actions={
              <Button
                type="button"
                onClick={() => setIsAddOpen(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
              >
                <Plus className="mr-2 h-4 w-4" /> Order Laundry Baru
              </Button>
            }
          />

          <div className="flex bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nomor nota atau nama pelanggan..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9.5 pr-4 h-9 rounded-xl border border-slate-200 bg-slate-50/80 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
            <LaundryKanbanColumn
              variant="pending"
              title="Menunggu"
              count={pendingOrders.length}
              subtitle="Antrean Masuk"
              orders={pendingOrders}
              emptyMessage="Tidak ada antrean baru."
              onUpdateStatus={handleUpdateStatus}
              storeCode={shopProfile?.storeCode}
              shopName={shopProfile?.shopName}
            />
            <LaundryKanbanColumn
              variant="washing"
              title="Proses Cuci"
              count={washingOrders.length}
              subtitle="Di Mesin / Basah"
              orders={washingOrders}
              emptyMessage="Mesin cuci sedang kosong."
              onUpdateStatus={handleUpdateStatus}
              storeCode={shopProfile?.storeCode}
              shopName={shopProfile?.shopName}
            />
            <LaundryKanbanColumn
              variant="ironing"
              title="Setrika & Lipat"
              count={ironingOrders.length}
              subtitle="Proses Akhir"
              orders={ironingOrders}
              emptyMessage="Tidak ada yang disetrika."
              onUpdateStatus={handleUpdateStatus}
              storeCode={shopProfile?.storeCode}
              shopName={shopProfile?.shopName}
            />
            <LaundryKanbanColumn
              variant="ready"
              title="Selesai & Rak"
              count={readyOrders.length}
              subtitle="Siap Diambil"
              orders={readyOrders}
              emptyMessage="Semua laundry sudah diambil."
              onUpdateStatus={handleUpdateStatus}
              storeCode={shopProfile?.storeCode}
              shopName={shopProfile?.shopName}
            />
          </div>
        </div>

        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogContent className="sm:max-w-md bg-white">
            <DialogHeader>
              <DialogTitle>Buat Order Laundry Baru</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreateOrder} className="space-y-4 py-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Nama Pelanggan *</label>
                <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Contoh: Ibu Dewi" required />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">No. WhatsApp</label>
                <Input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="0812xxxxxxxx" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Jenis Layanan</label>
                  <select
                    value={serviceType}
                    onChange={(e) => setServiceType(e.target.value as LaundryServiceType)}
                    className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="kiloan">Kiloan</option>
                    <option value="satuan">Satuan</option>
                    <option value="sepatu">Cuci Sepatu</option>
                    <option value="karpet">Cuci Karpet</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    {serviceType === "kiloan" ? "Berat (Kg)" : "Jumlah Item"}
                  </label>
                  <Input type="number" step="0.1" min="0.1" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Total Tagihan *</label>
                <CurrencyInput value={totalAmount} onChange={setTotalAmount} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Catatan (Parfum / Noda)</label>
                <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Contoh: Parfum Lavender, pisahkan baju putih" />
              </div>
              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>Batal</Button>
                <Button type="submit" disabled={isSubmitting} className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                  {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                  Simpan Order
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </FeatureGate>
    </DashboardLayout>
  );
}
