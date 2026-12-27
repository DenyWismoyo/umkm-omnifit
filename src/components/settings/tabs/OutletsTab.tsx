"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  createOutlet,
  createStockTransfer,
  deleteOutlet,
  getProducts,
  getStockTransfers,
  updateOutlet,
} from "@/services/firestore";
import { Outlet, Product, StockTransfer } from "@/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Building2, Plus, ArrowLeftRight, Trash2, Power, Loader2 } from "lucide-react";
import { toast } from "sonner";

export function OutletsTab() {
  const { user, storeOwnerUid, shopProfile, outlets, refreshOutlets } = useAuth();
  const activeUid = storeOwnerUid || user?.uid || "";

  const [newName, setNewName] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newAddress, setNewAddress] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // Transfer stok state
  const [products, setProducts] = useState<Product[]>([]);
  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [fromOutletId, setFromOutletId] = useState("");
  const [toOutletId, setToOutletId] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [transferQty, setTransferQty] = useState("1");
  const [transferNotes, setTransferNotes] = useState("");
  const [isTransferring, setIsTransferring] = useState(false);

  const loadAuxData = async () => {
    if (!activeUid) return;
    try {
      const [prods, history] = await Promise.all([
        getProducts(activeUid),
        getStockTransfers(activeUid, 20),
      ]);
      setProducts(prods);
      setTransfers(history);
    } catch {
      // non-blocking
    }
  };

  useEffect(() => {
    void loadAuxData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeUid]);

  const handleAddOutlet = async () => {
    if (!activeUid) return;
    if (!newName.trim() || !newCode.trim()) {
      toast.error("Nama cabang dan kode cabang wajib diisi.");
      return;
    }
    try {
      setIsCreating(true);
      await createOutlet(activeUid, {
        name: newName.trim(),
        code: newCode.trim().toUpperCase(),
        address: newAddress.trim(),
        isDefault: outlets.length === 0,
        isActive: true,
      });
      setNewName("");
      setNewCode("");
      setNewAddress("");
      await refreshOutlets();
      toast.success(`Cabang "${newName.trim()}" berhasil ditambahkan!`);
    } catch (err: any) {
      toast.error(err?.message || "Gagal menambah cabang.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleToggleOutlet = async (outlet: Outlet) => {
    if (!activeUid) return;
    try {
      await updateOutlet(activeUid, outlet.id, { isActive: !outlet.isActive });
      await refreshOutlets();
      toast.success(outlet.isActive ? "Cabang dinonaktifkan." : "Cabang diaktifkan.");
    } catch (err: any) {
      toast.error(err?.message || "Gagal mengubah status cabang.");
    }
  };

  const handleDeleteOutlet = async (outlet: Outlet) => {
    if (!activeUid) return;
    try {
      await deleteOutlet(activeUid, outlet.id);
      await refreshOutlets();
      toast.success(`Cabang "${outlet.name}" dihapus.`);
    } catch (err: any) {
      toast.error(err?.message || "Gagal menghapus cabang.");
    }
  };

  const handleStockTransfer = async () => {
    if (!activeUid) return;
    const fromOutlet = outlets.find((o) => o.id === fromOutletId);
    const toOutlet = outlets.find((o) => o.id === toOutletId);
    const product = products.find((p) => p.id === selectedProductId);
    const qty = Math.max(1, Number(transferQty) || 0);

    if (!fromOutlet || !toOutlet || !product) {
      toast.error("Pilih cabang asal, cabang tujuan, dan produk.");
      return;
    }
    if (fromOutlet.id === toOutlet.id) {
      toast.error("Cabang asal dan tujuan harus berbeda.");
      return;
    }

    try {
      setIsTransferring(true);
      await createStockTransfer(activeUid, {
        fromOutletId: fromOutlet.id,
        fromOutletName: fromOutlet.name,
        toOutletId: toOutlet.id,
        toOutletName: toOutlet.name,
        items: [{ productId: product.id, productName: product.name, qty }],
        notes: transferNotes.trim(),
        createdBy: shopProfile?.ownerName || user?.displayName || "Owner",
      });
      setTransferQty("1");
      setTransferNotes("");
      await loadAuxData();
      toast.success(`Transfer ${qty} ${product.name} ke ${toOutlet.name} tercatat!`);
    } catch (err: any) {
      toast.error(err?.message || "Gagal mencatat transfer stok.");
    } finally {
      setIsTransferring(false);
    }
  };

  return (
    <div className="animate-in fade-in duration-200 space-y-5">
      {/* 1. Daftar & Tambah Cabang */}
      <Card className="border-slate-200">
        <CardHeader className="pb-3 border-b border-slate-100">
          <CardTitle className="text-sm sm:text-base flex items-center gap-2">
            <Building2 className="h-4 w-4 text-emerald-600" />
            <span>Manajemen Multi-Outlet (Cabang)</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Kelola lebih dari 1 cabang dalam satu akun. Pengalih cabang di header muncul otomatis bila terdapat ≥ 2 cabang aktif.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nama cabang (mis. Cabang Selatan)"
              className="h-9 text-xs sm:col-span-2"
            />
            <Input
              value={newCode}
              onChange={(e) => setNewCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ""))}
              placeholder="Kode (mis. CBG-02)"
              className="h-9 text-xs font-mono uppercase"
            />
            <Button
              type="button"
              disabled={isCreating}
              onClick={handleAddOutlet}
              className="h-9 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs gap-1.5"
            >
              {isCreating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              <span>Tambah Cabang</span>
            </Button>
          </div>
          <Input
            value={newAddress}
            onChange={(e) => setNewAddress(e.target.value)}
            placeholder="Alamat cabang (opsional)"
            className="h-9 text-xs"
          />

          {outlets.length === 0 ? (
            <p className="text-slate-400 text-center py-3">
              Toko saat ini berjalan dalam mode 1 cabang (Outlet Utama). Tambahkan cabang baru di atas untuk mengaktifkan Multi-Outlet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 overflow-hidden">
              {outlets.map((o) => (
                <div key={o.id} className="flex items-center justify-between gap-2 p-3 bg-white">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-slate-900 truncate">{o.name}</span>
                      <span className="text-[11px] font-mono font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                        {o.code}
                      </span>
                      {!o.isActive && (
                        <span className="text-[11px] font-bold bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded">
                          Nonaktif
                        </span>
                      )}
                    </div>
                    {o.address && <p className="text-[11px] text-slate-500 truncate mt-0.5">{o.address}</p>}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="iconSm"
                      onClick={() => handleToggleOutlet(o)}
                      title={o.isActive ? "Nonaktifkan" : "Aktifkan"}
                    >
                      <Power className={`h-3.5 w-3.5 ${o.isActive ? "text-emerald-600" : "text-slate-400"}`} />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="iconSm"
                      onClick={() => handleDeleteOutlet(o)}
                      title="Hapus cabang"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. Transfer Stok Antar Cabang */}
      {outlets.length >= 2 && (
        <Card className="border-slate-200">
          <CardHeader className="pb-3 border-b border-slate-100">
            <CardTitle className="text-sm sm:text-base flex items-center gap-2">
              <ArrowLeftRight className="h-4 w-4 text-emerald-600" />
              <span>Transfer Stok Antar Cabang</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Pindahkan stok produk antar cabang secara atomik dengan jejak audit permanen.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4 space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={fromOutletId}
                onChange={(e) => setFromOutletId(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
              >
                <option value="">-- Dari Cabang Asal --</option>
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.code})
                  </option>
                ))}
              </select>
              <select
                value={toOutletId}
                onChange={(e) => setToOutletId(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
              >
                <option value="">-- Ke Cabang Tujuan --</option>
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold sm:col-span-2"
              >
                <option value="">-- Pilih Produk --</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (Stok Total: {p.stock})
                  </option>
                ))}
              </select>
              <Input
                type="number"
                min={1}
                value={transferQty}
                onChange={(e) => setTransferQty(e.target.value)}
                placeholder="Qty"
                className="h-9 text-xs font-mono font-bold"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                value={transferNotes}
                onChange={(e) => setTransferNotes(e.target.value)}
                placeholder="Catatan pengiriman (opsional)"
                className="h-9 text-xs flex-1"
              />
              <Button
                type="button"
                disabled={isTransferring}
                onClick={handleStockTransfer}
                className="h-9 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs gap-1.5"
              >
                {isTransferring ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowLeftRight className="h-3.5 w-3.5" />}
                <span>Catat Transfer</span>
              </Button>
            </div>

            {transfers.length > 0 && (
              <div className="pt-2 space-y-1.5">
                <p className="text-[11px] font-bold text-slate-600">Riwayat Transfer Terbaru</p>
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                  {transfers.slice(0, 5).map((tr) => (
                    <div key={tr.id} className="p-2.5 flex items-center justify-between gap-2 bg-slate-50/50">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">
                          {tr.items.map((i) => `${i.productName} (${i.qty})`).join(", ")}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {tr.fromOutletName} → {tr.toOutletName}
                        </p>
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {new Date(tr.createdAt).toLocaleDateString("id-ID")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
