"use client";

import React, { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAuth } from "@/context/AuthContext";
import {
  subscribePurchaseOrders,
  receivePurchaseOrder,
  createPurchaseOrder,
  getProducts,
} from "@/services/firestore";
import { PurchaseOrder, Product, POItem } from "@/types";
import { PageHeader } from "@/components/common/PageHeader";
import { FeatureGate } from "@/components/common/FeatureGate";
import { POCard } from "@/components/retail/POCard";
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
import { Plus, Search, Trash2, Loader2 } from "lucide-react";
import { formatRupiah } from "@/lib/utils";
import { toast } from "sonner";

export default function PurchaseOrdersPage() {
  const { user, storeOwnerUid } = useAuth();
  const activeUid = storeOwnerUid || user?.uid;

  const [pos, setPos] = useState<PurchaseOrder[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Modal Buat PO Baru
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [supplierName, setSupplierName] = useState("");
  const [selectedProdId, setSelectedProdId] = useState("");
  const [itemQty, setItemQty] = useState("10");
  const [itemBuyPrice, setItemBuyPrice] = useState(0);
  const [poItems, setPoItems] = useState<POItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!activeUid) return;
    const unsub = subscribePurchaseOrders(activeUid, (list) => {
      setPos(list as PurchaseOrder[]);
      setLoading(false);
    });
    getProducts(activeUid).then(setProducts).catch(() => {});
    return () => unsub();
  }, [activeUid]);

  const handleAddPoItem = () => {
    const prod = products.find((p) => p.id === selectedProdId);
    const qty = Number(itemQty) || 0;
    if (!prod || qty <= 0) {
      toast.error("Pilih produk dan masukkan jumlah minimal 1.");
      return;
    }
    const buyPrice = itemBuyPrice > 0 ? itemBuyPrice : prod.costPrice || 0;
    setPoItems((prev) => [
      ...prev,
      {
        productId: prod.id,
        productName: prod.name,
        qty,
        buyPrice,
        totalCost: qty * buyPrice,
      },
    ]);
    setSelectedProdId("");
    setItemQty("10");
    setItemBuyPrice(0);
  };

  const handleCreatePO = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUid) return;
    if (!supplierName.trim()) {
      toast.error("Nama supplier wajib diisi.");
      return;
    }
    if (poItems.length === 0) {
      toast.error("Tambahkan minimal 1 item barang ke daftar PO.");
      return;
    }

    try {
      setIsSubmitting(true);
      const totalCost = poItems.reduce((acc, it) => acc + it.totalCost, 0);
      const poNumber = `PO-${Date.now().toString().slice(-6)}`;
      await createPurchaseOrder(activeUid, {
        poNumber,
        supplierName: supplierName.trim(),
        items: poItems,
        status: "ordered",
        totalCost,
        orderedAt: new Date().toISOString(),
      });
      toast.success(`Purchase Order ${poNumber} berhasil dibuat!`);
      setSupplierName("");
      setPoItems([]);
      setIsCreateOpen(false);
    } catch (err: any) {
      toast.error("Gagal membuat PO: " + (err?.message || "Error"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReceive = async (po: PurchaseOrder) => {
    if (!activeUid) return;
    try {
      await receivePurchaseOrder(activeUid, po.id, po.items);
      toast.success("Barang diterima! Stok dan HPP telah diupdate otomatis.");
    } catch (e: any) {
      toast.error(e.message || "Gagal mengupdate stok.");
    }
  };

  const filtered = pos.filter(
    (p) =>
      p.supplierName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.poNumber.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <DashboardLayout>
      <FeatureGate
        requiredTier="pro"
        requiredIndustry={["retail"]}
        featureName="Purchase Orders (PO) ke Supplier"
        description="Kelola belanja stok grosir, tracking HPP (Harga Pokok Penjualan) dinamis, dan auto-update stok."
      >
        <div className="space-y-4 sm:space-y-6 max-w-7xl mx-auto pb-12">
          <PageHeader
            title="Pembelian Stok (PO)"
            description="Lacak pemesanan barang ke supplier dan update inventaris otomatis."
            actions={
              <Button
                type="button"
                onClick={() => setIsCreateOpen(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Plus className="mr-2 h-4 w-4" /> Buat PO Baru
              </Button>
            }
          />

          <div className="flex bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nomor PO atau nama supplier..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9.5 pr-4 h-9 rounded-xl border border-slate-200 bg-slate-50/80 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filtered.map((po) => (
              <POCard key={po.id} po={po} onReceive={handleReceive} />
            ))}
            {!loading && filtered.length === 0 && (
              <div className="col-span-full py-12 text-center text-slate-500">
                Belum ada histori Purchase Order.
              </div>
            )}
          </div>
        </div>

        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogContent className="sm:max-w-lg bg-white max-h-[calc(100dvh-1.25rem)] sm:max-h-[88dvh] overflow-y-auto overscroll-contain">
            <DialogHeader>
              <DialogTitle>Buat Purchase Order (PO) Baru</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreatePO} className="space-y-4 py-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Nama Supplier / Distributor *</label>
                <Input
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="Contoh: PT Indomarco / Agen Sembako Jaya"
                  required
                />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-3">
                <span className="text-xs font-bold text-slate-700 block">Tambah Item Barang</span>
                <select
                  value={selectedProdId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedProdId(id);
                    const found = products.find((p) => p.id === id);
                    if (found) setItemBuyPrice(found.costPrice || 0);
                  }}
                  className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="">-- Pilih Produk --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Stok: {p.stock})
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Jumlah Order</label>
                    <Input type="number" min="1" value={itemQty} onChange={(e) => setItemQty(e.target.value)} />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">Harga Beli/Unit</label>
                    <CurrencyInput value={itemBuyPrice} onChange={setItemBuyPrice} />
                  </div>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={handleAddPoItem} className="w-full font-bold">
                  <Plus className="h-3.5 w-3.5 mr-1" /> Tambah ke Daftar PO
                </Button>
              </div>

              {poItems.length > 0 && (
                <div className="space-y-1.5">
                  {poItems.map((it, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs bg-white border border-slate-200 rounded-xl px-3 py-2">
                      <div>
                        <p className="font-bold text-slate-800">{it.productName}</p>
                        <p className="text-[11px] text-slate-500">
                          {it.qty} × {formatRupiah(it.buyPrice)} = {formatRupiah(it.totalCost)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPoItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-rose-600 p-1"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                  <div className="flex justify-between items-center text-sm font-black text-slate-900 pt-2 border-t border-slate-100">
                    <span>Total Estimasi PO:</span>
                    <span className="text-slate-700">
                      {formatRupiah(poItems.reduce((a, b) => a + b.totalCost, 0))}
                    </span>
                  </div>
                </div>
              )}

              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>Batal</Button>
                <Button type="submit" disabled={isSubmitting} className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                  {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                  Simpan Purchase Order
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </FeatureGate>
    </DashboardLayout>
  );
}
