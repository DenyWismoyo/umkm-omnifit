"use client";

import React, { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAuth } from "@/context/AuthContext";
import { SalonService } from "@/types";
import { subscribeSalonServices, createSalonService } from "@/services/firestore";
import { PageHeader } from "@/components/common/PageHeader";
import { FeatureGate } from "@/components/common/FeatureGate";
import { ServiceCard } from "@/components/salon/ServiceCard";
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
import { Plus, Search, Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function ServicesPage() {
  const { user, storeOwnerUid } = useAuth();
  const activeUid = storeOwnerUid || user?.uid;

  const [services, setServices] = useState<SalonService[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<SalonService["category"]>("Hair");
  const [price, setPrice] = useState(50000);
  const [durationMinutes, setDurationMinutes] = useState("45");
  const [commissionValue, setCommissionValue] = useState("20");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!activeUid) return;
    const unsub = subscribeSalonServices(activeUid, (list) => {
      setServices(list);
      setLoading(false);
    });
    return () => unsub();
  }, [activeUid]);

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUid) return;
    if (!name.trim()) {
      toast.error("Nama layanan wajib diisi.");
      return;
    }
    try {
      setIsSubmitting(true);
      await createSalonService(activeUid, {
        name: name.trim(),
        category,
        price: Number(price) || 0,
        durationMinutes: Math.max(5, Number(durationMinutes) || 30),
        commissionType: "percentage",
        commissionValue: Number(commissionValue) || 0,
        isActive: true,
      });
      toast.success(`Layanan "${name.trim()}" berhasil ditambahkan!`);
      setName("");
      setPrice(50000);
      setDurationMinutes("45");
      setIsAddOpen(false);
    } catch (err: any) {
      toast.error("Gagal menambah layanan: " + (err?.message || "Error"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const filtered = services.filter((s) =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <DashboardLayout>
      <FeatureGate
        requiredTier="basic"
        requiredIndustry={["salon"]}
        featureName="Katalog Layanan & Treatment"
        description="Kelola daftar layanan salon (Haircut, Creambath, Spa) beserta durasi & harga."
      >
        <div className="space-y-4 sm:space-y-6 max-w-7xl mx-auto pb-12">
          <PageHeader
            title="Layanan & Treatment"
            description="Daftar layanan yang ditawarkan beserta estimasi waktu pengerjaan."
            actions={
              <Button
                type="button"
                onClick={() => setIsAddOpen(true)}
                className="bg-rose-600 hover:bg-rose-700 text-white"
              >
                <Plus className="mr-2 h-4 w-4" /> Layanan Baru
              </Button>
            }
          />

          <div className="flex bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Cari layanan (misal: Haircut)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9.5 pr-4 h-9 rounded-xl border border-slate-200 bg-slate-50/80 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filtered.map((s) => (
              <ServiceCard key={s.id} service={s} />
            ))}
            {!loading && filtered.length === 0 && (
              <div className="col-span-full py-12 text-center text-slate-500">
                Belum ada data layanan salon.
              </div>
            )}
          </div>
        </div>

        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogContent className="sm:max-w-md bg-white">
            <DialogHeader>
              <DialogTitle>Tambah Layanan Salon Baru</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddService} className="space-y-4 py-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Nama Layanan *</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Potong Rambut + Cuci" required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Kategori</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as SalonService["category"])}
                    className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="Hair">Hair</option>
                    <option value="Beauty">Beauty</option>
                    <option value="Nail">Nail</option>
                    <option value="Body">Body</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Durasi (Menit)</label>
                  <Input type="number" min="5" value={durationMinutes} onChange={(e) => setDurationMinutes(e.target.value)} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Harga Layanan *</label>
                  <CurrencyInput value={price} onChange={setPrice} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Komisi Kapster (%)</label>
                  <Input type="number" min="0" max="100" value={commissionValue} onChange={(e) => setCommissionValue(e.target.value)} />
                </div>
              </div>
              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>Batal</Button>
                <Button type="submit" disabled={isSubmitting} className="bg-rose-600 hover:bg-rose-700 text-white font-bold">
                  {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                  Simpan Layanan
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </FeatureGate>
    </DashboardLayout>
  );
}
