"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CartItem, OpenBill } from "@/types";
import { createOpenBill, updateOpenBill, deleteOpenBill } from "@/services/firestore";
import { formatRupiah } from "@/lib/utils";
import {
  ClipboardList,
  Save,
  Trash2,
  ArrowRightCircle,
  Split,
  Check,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";

interface OpenBillsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeUid: string;
  openBills: OpenBill[];
  currentCart: CartItem[];
  currentDiscount: number;
  activeBillId: string | null;
  onLoadBill: (bill: OpenBill) => void;
  onSplitBillToCheckout: (selectedItems: CartItem[], sourceBill: OpenBill) => Promise<void>;
  onSavedCurrentBill: () => void;
}

export function OpenBillsModal({
  open,
  onOpenChange,
  activeUid,
  openBills,
  currentCart,
  currentDiscount,
  activeBillId,
  onLoadBill,
  onSplitBillToCheckout,
  onSavedCurrentBill,
}: OpenBillsModalProps) {
  const [billLabel, setBillLabel] = useState("");
  const [billNotes, setBillNotes] = useState("");
  const [saving, setSaving] = useState(false);

  // Split Bill State
  const [splittingBill, setSplittingBill] = useState<OpenBill | null>(null);
  const [splitIndices, setSplitIndices] = useState<number[]>([]);

  const handleSaveCartAsBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentCart.length === 0) {
      toast.error("Keranjang kasir kosong, tidak ada yang disimpan.");
      return;
    }
    const label = billLabel.trim() || `Bill #${Date.now().toString().slice(-4)}`;
    try {
      setSaving(true);
      if (activeBillId) {
        await updateOpenBill(activeUid, activeBillId, {
          label,
          items: currentCart,
          discount: currentDiscount,
          notes: billNotes.trim(),
        });
        toast.success(`Open Bill "${label}" berhasil diperbarui!`);
      } else {
        await createOpenBill(activeUid, {
          billNumber: `BILL-${Date.now().toString().slice(-5)}`,
          label,
          items: currentCart,
          discount: currentDiscount,
          notes: billNotes.trim(),
          status: "open",
        });
        toast.success(`Pesanan disimpan sebagai Open Bill "${label}"!`);
      }
      setBillLabel("");
      setBillNotes("");
      onSavedCurrentBill();
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.message || "Gagal menyimpan Open Bill.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBill = async (bill: OpenBill) => {
    try {
      await deleteOpenBill(activeUid, bill.id);
      toast.info(`Open Bill "${bill.label}" dihapus.`);
    } catch {
      toast.error("Gagal menghapus Open Bill.");
    }
  };

  const handleConfirmSplit = async () => {
    if (!splittingBill || splitIndices.length === 0) {
      toast.error("Pilih minimal 1 item untuk dibayar terpisah (Split Bill).");
      return;
    }
    const chosen = splittingBill.items.filter((_, idx) => splitIndices.includes(idx));
    await onSplitBillToCheckout(chosen, splittingBill);
    setSplittingBill(null);
    setSplitIndices([]);
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setSplittingBill(null);
          setSplitIndices([]);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg bg-white">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-emerald-600" />
            <span>Open Bill (Simpan Tagihan) & Split Bill</span>
          </DialogTitle>
          <DialogDescription>
            Simpan pesanan meja / pelanggan yang belum bayar, lalu lanjutkan atau pisah tagihan kapan saja.
          </DialogDescription>
        </DialogHeader>

        {splittingBill ? (
          /* MODE SPLIT BILL */
          <div className="space-y-3 py-1">
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950">
              <strong>Split Bill — {splittingBill.label}</strong>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Centang item yang ingin dibayar SEKARANG. Sisa item yang tidak dicentang tetap tersimpan di Open Bill.
              </p>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-1.5">
              {splittingBill.items.map((it, idx) => {
                const checked = splitIndices.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      setSplitIndices((prev) =>
                        prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]
                      )
                    }
                    className={`w-full flex items-center justify-between rounded-xl border px-3 py-2 text-xs text-left ${
                      checked
                        ? "border-emerald-500 bg-emerald-50 font-bold"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded border shrink-0 ${
                          checked
                            ? "bg-emerald-600 border-emerald-600 text-white"
                            : "border-slate-300"
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                      <span className="truncate">
                        {it.quantity}x {it.product.name}
                        {it.variantName ? ` (${it.variantName})` : ""}
                      </span>
                    </span>
                    <span className="font-bold text-emerald-700 shrink-0">
                      {formatRupiah(it.subtotal)}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSplittingBill(null);
                  setSplitIndices([]);
                }}
              >
                Kembali
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={splitIndices.length === 0}
                onClick={handleConfirmSplit}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5"
              >
                <Split className="h-3.5 w-3.5" />
                Bayar {splitIndices.length} Item Terpilih
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Form Simpan Keranjang Aktif ke Open Bill */}
            {currentCart.length > 0 && (
              <form
                onSubmit={handleSaveCartAsBill}
                className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 space-y-2.5"
              >
                <span className="text-xs font-extrabold text-emerald-950 block">
                  Simpan Keranjang Saat Ini ({currentCart.reduce((a, b) => a + b.quantity, 0)} item)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Input
                    value={billLabel}
                    onChange={(e) => setBillLabel(e.target.value)}
                    placeholder="Label Meja / Nama (mis. Meja 05 - Andi)"
                    className="h-9 text-xs bg-white"
                  />
                  <Input
                    value={billNotes}
                    onChange={(e) => setBillNotes(e.target.value)}
                    placeholder="Catatan singkat (opsional)"
                    className="h-9 text-xs bg-white"
                  />
                </div>
                <Button
                  type="submit"
                  size="sm"
                  disabled={saving}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs gap-1.5"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  {activeBillId ? "Perbarui Open Bill Aktif" : "Simpan sebagai Open Bill (Hold)"}
                </Button>
              </form>
            )}

            {/* Daftar Open Bills Aktif */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
                  Daftar Tagihan Terbuka ({openBills.length})
                </span>
              </div>

              {openBills.length === 0 ? (
                <p className="text-center text-xs text-slate-400 py-8 border border-dashed border-slate-200 rounded-xl">
                  Belum ada Open Bill aktif. Tambahkan item ke keranjang lalu simpan sebagai Open Bill.
                </p>
              ) : (
                <div className="max-h-72 overflow-y-auto space-y-2 pr-0.5">
                  {openBills.map((bill) => {
                    const total = bill.items.reduce((acc, it) => acc + (it.subtotal || 0), 0);
                    return (
                      <div
                        key={bill.id}
                        className="rounded-xl border border-slate-200 p-3 bg-white space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-extrabold text-xs text-slate-900">
                                {bill.label}
                              </span>
                              <Badge variant="outline" className="text-[9px] font-mono">
                                {bill.billNumber}
                              </Badge>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {bill.items.reduce((a, b) => a + b.quantity, 0)} item ·{" "}
                              {new Date(bill.updatedAt).toLocaleTimeString("id-ID", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                          </div>
                          <span className="text-sm font-black text-emerald-700">
                            {formatRupiah(total)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 pt-1 border-t border-slate-100">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              onLoadBill(bill);
                              onOpenChange(false);
                            }}
                            className="flex-1 h-8 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white gap-1"
                          >
                            <ArrowRightCircle className="h-3.5 w-3.5" />
                            Muat & Bayar
                          </Button>
                          {bill.items.length > 1 && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSplittingBill(bill);
                                setSplitIndices([]);
                              }}
                              className="h-8 text-xs font-bold border-amber-300 text-amber-800 hover:bg-amber-50 gap-1"
                            >
                              <Split className="h-3.5 w-3.5" />
                              Split
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="iconSm"
                            variant="ghost"
                            onClick={() => handleDeleteBill(bill)}
                            className="text-slate-400 hover:text-rose-600"
                            title="Hapus Open Bill"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
