"use client";

import React, { useState, useEffect, useMemo } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAuth } from "@/context/AuthContext";
import { subscribeStylists, createStylist, getStylistCommissions } from "@/services/firestore";
import { Stylist, StylistCommission } from "@/types";
import { formatRupiah } from "@/lib/utils";
import { PageHeader } from "@/components/common/PageHeader";
import { FeatureGate } from "@/components/common/FeatureGate";
import { StylistCard } from "@/components/salon/StylistCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Plus, Search, Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function StylistsPage() {
  const { user, storeOwnerUid } = useAuth();
  const activeUid = storeOwnerUid || user?.uid;

  const [stylists, setStylists] = useState<Stylist[]>([]);
  const [commissions, setCommissions] = useState<StylistCommission[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [commissionRate, setCommissionRate] = useState("30");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!activeUid) return;
    const unsub = subscribeStylists(activeUid, (list) => {
      setStylists(list as Stylist[]);
      setLoading(false);
    });
    getStylistCommissions(activeUid, 200)
      .then(setCommissions)
      .catch(() => {});
    return () => unsub();
  }, [activeUid]);

  const commissionByStylist = useMemo(() => {
    const map: Record<string, { count: number; total: number }> = {};
    commissions.forEach((c) => {
      if (!map[c.stylistId]) map[c.stylistId] = { count: 0, total: 0 };
      map[c.stylistId].count += 1;
      map[c.stylistId].total += c.commissionAmount || 0;
    });
    return map;
  }, [commissions]);

  const handleAddStylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUid) return;
    if (!name.trim()) {
      toast.error("Nama kapster wajib diisi.");
      return;
    }
    try {
      setIsSubmitting(true);
      await createStylist(activeUid, {
        name: name.trim(),
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        commissionRate: Number(commissionRate) || 0,
        isActive: true,
      });
      toast.success(`Kapster "${name.trim()}" berhasil ditambahkan!`);
      setName("");
      setPhone("");
      setCommissionRate("30");
      setIsAddOpen(false);
    } catch (err: any) {
      toast.error("Gagal menambah kapster: " + (err?.message || "Error"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const filtered = stylists.filter((s) =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <DashboardLayout>
      <FeatureGate
        requiredTier="pro"
        requiredIndustry={["salon"]}
        featureName="Manajemen Kapster & Komisi"
        description="Kelola jadwal dan otomatisasi komisi (bagi hasil) untuk kapster/stylist."
      >
        <div className="space-y-4 sm:space-y-6 max-w-7xl mx-auto pb-12">
          <PageHeader
            title="Daftar Kapster (Stylist)"
            description="Manajemen staf salon, jadwal kerja, dan persentase komisi layanan."
            actions={
              <Button
                type="button"
                onClick={() => setIsAddOpen(true)}
                className="bg-rose-600 hover:bg-rose-700 text-white"
              >
                <Plus className="mr-2 h-4 w-4" /> Kapster Baru
              </Button>
            }
          />

          <div className="flex bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama kapster..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9.5 pr-4 h-9 rounded-xl border border-slate-200 bg-slate-50/80 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filtered.map((s) => (
              <div key={s.id} className="space-y-1.5">
                <StylistCard stylist={s} />
                {commissionByStylist[s.id] && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 flex items-center justify-between text-xs">
                    <span className="text-emerald-800 font-semibold">
                      Komisi ({commissionByStylist[s.id].count} layanan)
                    </span>
                    <span className="font-black text-emerald-700">
                      {formatRupiah(commissionByStylist[s.id].total)}
                    </span>
                  </div>
                )}
              </div>
            ))}
            {!loading && filtered.length === 0 && (
              <div className="col-span-full py-12 text-center text-slate-500">
                Belum ada data kapster.
              </div>
            )}
          </div>

          {commissions.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3 shadow-2xs">
              <h3 className="font-extrabold text-sm text-slate-900">
                Riwayat Komisi Otomatis dari Kasir POS ({commissions.length})
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="p-2 text-left">Tanggal</th>
                      <th className="p-2 text-left">Faktur</th>
                      <th className="p-2 text-left">Kapster</th>
                      <th className="p-2 text-right">Nilai Transaksi</th>
                      <th className="p-2 text-right">Rate</th>
                      <th className="p-2 text-right">Komisi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {commissions.slice(0, 25).map((c) => (
                      <tr key={c.id}>
                        <td className="p-2 text-slate-600">
                          {new Date(c.date).toLocaleDateString("id-ID")}
                        </td>
                        <td className="p-2 font-mono font-bold text-slate-800">{c.invoiceNumber}</td>
                        <td className="p-2 font-bold text-slate-900">{c.stylistName}</td>
                        <td className="p-2 text-right">{formatRupiah(c.serviceTotal)}</td>
                        <td className="p-2 text-right text-slate-500">{c.commissionRate}%</td>
                        <td className="p-2 text-right font-black text-emerald-700">
                          {formatRupiah(c.commissionAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogContent className="sm:max-w-md bg-white">
            <DialogHeader>
              <DialogTitle>Tambah Kapster / Stylist Baru</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddStylist} className="space-y-4 py-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Nama Kapster *</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Raka Pratama" required />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">No. HP / WhatsApp (Opsional)</label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0812xxxxxxxx" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Persentase Komisi (%)</label>
                <Input type="number" min="0" max="100" value={commissionRate} onChange={(e) => setCommissionRate(e.target.value)} />
              </div>
              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>Batal</Button>
                <Button type="submit" disabled={isSubmitting} className="bg-rose-600 hover:bg-rose-700 text-white font-bold">
                  {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                  Simpan Kapster
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </FeatureGate>
    </DashboardLayout>
  );
}
