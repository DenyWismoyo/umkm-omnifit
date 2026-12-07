"use client";

import React, { useEffect, useState, useMemo } from "react";
import { AppModal } from "@/components/shared/modal/AppModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Product, StockLog } from "@/types";
import { applyStockOpnameBatch, getStockLogs } from "@/services/firestore";
import { ClipboardCheck, History, Search, Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

interface StockOpnameModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeUid?: string;
  products: Product[];
  onSaved: () => Promise<void> | void;
}

export function StockOpnameModal({
  open,
  onOpenChange,
  activeUid,
  products,
  onSaved,
}: StockOpnameModalProps) {
  const [tab, setTab] = useState<"opname" | "logs">("opname");
  const [search, setSearch] = useState("");
  const [reason, setReason] = useState("Stock Opname Rutin");
  const [physicalMap, setPhysicalMap] = useState<Record<string, number>>({});
  const [logs, setLogs] = useState<StockLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      const initial: Record<string, number> = {};
      products.forEach((p) => {
        initial[p.id] = Number(p.stock) || 0;
      });
      setPhysicalMap(initial);
      if (activeUid) {
        setLoadingLogs(true);
        getStockLogs(activeUid, 150)
          .then(setLogs)
          .catch(() => {})
          .finally(() => setLoadingLogs(false));
      }
    }
  }, [open, products, activeUid]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        (p.barcode && p.barcode.toLowerCase().includes(q))
    );
  }, [products, search]);

  const changedItems = useMemo(() => {
    return products
      .filter((p) => {
        const phys = physicalMap[p.id];
        return phys !== undefined && phys !== (Number(p.stock) || 0);
      })
      .map((p) => ({
        productId: p.id,
        productName: p.name,
        qtyBefore: Number(p.stock) || 0,
        qtyAfter: Math.max(0, Number(physicalMap[p.id]) || 0),
        reason,
      }));
  }, [products, physicalMap, reason]);

  const handleSaveOpname = async () => {
    if (!activeUid) return;
    if (changedItems.length === 0) {
      toast.info("Belum ada selisih stok yang diubah.");
      return;
    }
    try {
      setSaving(true);
      const count = await applyStockOpnameBatch(activeUid, changedItems);
      toast.success(`✅ Stock Opname selesai! ${count} produk disesuaikan dan dicatat di Kartu Stok.`);
      onOpenChange(false);
      await onSaved();
    } catch (err: any) {
      toast.error(err?.message || "Gagal menyimpan Stock Opname.");
    } finally {
      setSaving(false);
    }
  };

  const typeLabel: Record<string, { text: string; cls: string }> = {
    opname: { text: "Opname", cls: "bg-indigo-100 text-indigo-800" },
    restock: { text: "Restok", cls: "bg-emerald-100 text-emerald-800" },
    void: { text: "Void / Retur", cls: "bg-amber-100 text-amber-800" },
    sale: { text: "Terjual", cls: "bg-slate-100 text-slate-700" },
    adjustment: { text: "Koreksi", cls: "bg-blue-100 text-blue-800" },
  };

  return (
    <AppModal
      open={open}
      onOpenChange={onOpenChange}
      size="2xl"
      testId="stock-opname-modal"
      icon={
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
          <ClipboardCheck className="h-4 w-4" />
        </div>
      }
      title="Stock Opname & Kartu Stok (Audit Mutasi)"
      description="Sesuaikan stok sistem dengan hitungan fisik rak/gudang dan pantau riwayat keluar-masuk stok."
      bodyClassName="space-y-3"
      footer={
        tab === "opname" ? (
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
              Tutup
            </Button>
            <Button
              type="button"
              disabled={saving || changedItems.length === 0}
              onClick={handleSaveOpname}
              className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              Simpan Opname ({changedItems.length} Produk)
            </Button>
          </div>
        ) : (
          <div className="flex justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
              Tutup
            </Button>
          </div>
        )
      }
    >
        <div className="flex gap-1.5 rounded-xl bg-slate-100 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab("opname")}
            className={`flex-1 rounded-lg py-2 transition-all cursor-pointer ${
              tab === "opname" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
            }`}
          >
            Input Opname Fisik ({changedItems.length} diubah)
          </button>
          <button
            type="button"
            onClick={() => setTab("logs")}
            className={`flex-1 rounded-lg py-2 transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === "logs" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span>Kartu Stok ({logs.length})</span>
          </button>
        </div>

        {tab === "opname" ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama produk / SKU..."
                  className="pl-9 h-9 text-xs"
                />
              </div>
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Catatan Opname (mis. Cek Rak Akhir Pekan)"
                className="h-9 text-xs"
              />
            </div>

            <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
              {filteredProducts.map((p) => {
                const sysStock = Number(p.stock) || 0;
                const phys = physicalMap[p.id] ?? sysStock;
                const diff = phys - sysStock;
                return (
                  <div
                    key={p.id}
                    className={`p-3 flex items-center justify-between gap-3 text-xs ${
                      diff !== 0 ? "bg-amber-50/50" : "bg-white"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-slate-900 truncate">{p.name}</p>
                      <p className="text-[11px] text-slate-500">
                        Stok Sistem: <strong>{sysStock}</strong> {p.unit}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="w-24">
                        <Input
                          type="number"
                          min={0}
                          value={phys}
                          onChange={(e) =>
                            setPhysicalMap((prev) => ({
                              ...prev,
                              [p.id]: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="h-8 text-xs text-right font-bold"
                        />
                      </div>
                      <span
                        className={`w-14 text-right font-black text-xs ${
                          diff === 0
                            ? "text-slate-400"
                            : diff > 0
                            ? "text-emerald-600"
                            : "text-rose-600"
                        }`}
                      >
                        {diff === 0 ? "Pas" : diff > 0 ? `+${diff}` : diff}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
            {loadingLogs ? (
              <div className="p-8 text-center text-xs text-slate-400">Memuat riwayat kartu stok...</div>
            ) : logs.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Belum ada riwayat mutasi stok tercatat.
              </div>
            ) : (
              logs.map((log) => {
                const badge = typeLabel[log.type] || typeLabel.adjustment;
                return (
                  <div key={log.id} className="p-3 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-900 truncate">{log.productName}</span>
                        <Badge className={`text-[9px] px-1.5 py-0 border-0 ${badge.cls}`}>
                          {badge.text}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {log.reason || "-"} · {new Date(log.createdAt).toLocaleString("id-ID")}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`font-black block ${
                          log.qtyChange >= 0 ? "text-emerald-700" : "text-rose-600"
                        }`}
                      >
                        {log.qtyChange >= 0 ? `+${log.qtyChange}` : log.qtyChange}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {log.qtyBefore} → {log.qtyAfter}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
    </AppModal>
  );
}
