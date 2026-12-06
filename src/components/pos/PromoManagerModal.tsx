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
import { CurrencyInput } from "@/components/shared/forms/CurrencyInput";
import { PromoRule, PromoType } from "@/types";
import { createPromo, deletePromo, updatePromo } from "@/services/firestore";
import { formatRupiah } from "@/lib/utils";
import { Tag, Plus, Trash2, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface PromoManagerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeUid: string;
  promos: PromoRule[];
  cartSubtotal: number;
  appliedPromoId: string | null;
  onApplyPromo: (promo: PromoRule | null, discountAmount: number) => void;
  onRefresh: () => Promise<void> | void;
  canManage?: boolean;
}

export function calculatePromoDiscount(promo: PromoRule, subtotal: number): number {
  if (!promo.isActive) return 0;
  if (promo.minPurchase && subtotal < promo.minPurchase) return 0;
  let disc = 0;
  if (promo.type === "percentage") {
    disc = Math.round((subtotal * promo.value) / 100);
    if (promo.maxDiscount && promo.maxDiscount > 0) {
      disc = Math.min(disc, promo.maxDiscount);
    }
  } else {
    disc = promo.value;
  }
  return Math.max(0, Math.min(subtotal, disc));
}

export function PromoManagerModal({
  open,
  onOpenChange,
  activeUid,
  promos,
  cartSubtotal,
  appliedPromoId,
  onApplyPromo,
  onRefresh,
  canManage = true,
}: PromoManagerModalProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [voucherInput, setVoucherInput] = useState("");

  // Create form
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [type, setType] = useState<PromoType>("percentage");
  const [value, setValue] = useState<number>(10);
  const [minPurchase, setMinPurchase] = useState<number>(0);
  const [maxDiscount, setMaxDiscount] = useState<number>(0);
  const [saving, setSaving] = useState(false);

  const handleApplyCode = (e: React.FormEvent) => {
    e.preventDefault();
    const q = voucherInput.trim().toUpperCase();
    if (!q) return;
    const found = promos.find((p) => p.isActive && p.code?.toUpperCase() === q);
    if (!found) {
      toast.error(`Kode voucher "${q}" tidak ditemukan atau tidak aktif.`);
      return;
    }
    if (found.minPurchase && cartSubtotal < found.minPurchase) {
      toast.warning(`Minimal belanja ${formatRupiah(found.minPurchase)} untuk memakai voucher ini.`);
      return;
    }
    const disc = calculatePromoDiscount(found, cartSubtotal);
    onApplyPromo(found, disc);
    toast.success(`Voucher "${found.name}" diterapkan (-${formatRupiah(disc)})!`);
    setVoucherInput("");
    onOpenChange(false);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || value <= 0) {
      toast.error("Nama promo dan nilai diskon wajib diisi.");
      return;
    }
    try {
      setSaving(true);
      await createPromo(activeUid, {
        name: name.trim(),
        code: code.trim() ? code.trim().toUpperCase() : undefined,
        type,
        value,
        minPurchase,
        maxDiscount,
        isActive: true,
      });
      toast.success(`Promo "${name}" berhasil dibuat!`);
      setName("");
      setCode("");
      setValue(10);
      setMinPurchase(0);
      setMaxDiscount(0);
      setShowCreate(false);
      await onRefresh();
    } catch (err: any) {
      toast.error(err?.message || "Gagal membuat promo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg bg-white">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Tag className="h-5 w-5 text-emerald-600" />
            <span>Promo & Voucher Diskon</span>
          </DialogTitle>
          <DialogDescription>
            Masukkan kode voucher atau pilih promo aktif untuk potongan otomatis di keranjang kasir.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Input Kode Voucher */}
          <form onSubmit={handleApplyCode} className="flex gap-2">
            <Input
              value={voucherInput}
              onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
              placeholder="Ketik kode voucher (mis. HEMAT10)..."
              className="h-9 text-xs font-mono uppercase"
            />
            <Button type="submit" size="sm" className="h-9 px-4 bg-slate-900 text-white font-bold text-xs">
              Pakai
            </Button>
          </form>

          {canManage && (
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-slate-600">
                Daftar Promo ({promos.length})
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowCreate((v) => !v)}
                className="h-7 text-[11px] font-bold gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                {showCreate ? "Tutup Form" : "Buat Promo Baru"}
              </Button>
            </div>
          )}

          {showCreate && canManage && (
            <form
              onSubmit={handleCreate}
              className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 space-y-2.5 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama Promo (mis. Happy Hour 15%)"
                  className="h-9 text-xs bg-white"
                  required
                />
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="Kode Voucher Opsional (mis. NGOPI15)"
                  className="h-9 text-xs font-mono uppercase bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as PromoType)}
                  className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold"
                >
                  <option value="percentage">Persentase (%)</option>
                  <option value="fixed">Potongan Nominal (Rp)</option>
                </select>
                {type === "percentage" ? (
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    value={value}
                    onChange={(e) => setValue(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
                    placeholder="Diskon %"
                    className="h-9 text-xs bg-white font-bold"
                  />
                ) : (
                  <CurrencyInput value={value} onChange={setValue} className="h-9 text-xs" />
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 block mb-0.5">Min. Belanja (Rp)</span>
                  <CurrencyInput value={minPurchase} onChange={setMinPurchase} className="h-9 text-xs" />
                </div>
                {type === "percentage" && (
                  <div>
                    <span className="text-[10px] text-slate-500 block mb-0.5">Maks. Potongan (Rp)</span>
                    <CurrencyInput value={maxDiscount} onChange={setMaxDiscount} className="h-9 text-xs" />
                  </div>
                )}
              </div>
              <Button
                type="submit"
                size="sm"
                disabled={saving}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
                Simpan Promo
              </Button>
            </form>
          )}

          {/* List Promo */}
          <div className="max-h-64 overflow-y-auto space-y-2 pr-0.5">
            {promos.length === 0 ? (
              <p className="text-center text-xs text-slate-400 py-6 border border-dashed border-slate-200 rounded-xl">
                Belum ada promo. Buat promo pertama Anda (mis. Diskon 10% atau Potongan Rp 5.000).
              </p>
            ) : (
              promos.map((p) => {
                const disc = calculatePromoDiscount(p, cartSubtotal);
                const eligible = p.isActive && (!p.minPurchase || cartSubtotal >= p.minPurchase);
                const isApplied = appliedPromoId === p.id;
                return (
                  <div
                    key={p.id}
                    className={`rounded-xl border p-3 text-xs flex items-center justify-between gap-2 ${
                      isApplied
                        ? "border-emerald-500 bg-emerald-50/70"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-slate-900">{p.name}</span>
                        {p.code && (
                          <Badge variant="outline" className="text-[9px] font-mono">
                            {p.code}
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {p.type === "percentage" ? `Diskon ${p.value}%` : `Potongan ${formatRupiah(p.value)}`}
                        {p.minPurchase ? ` · Min. ${formatRupiah(p.minPurchase)}` : ""}
                        {p.maxDiscount ? ` · Maks. ${formatRupiah(p.maxDiscount)}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {isApplied ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            onApplyPromo(null, 0);
                            toast.info("Promo dilepas dari keranjang.");
                          }}
                          className="h-7 text-[11px] border-rose-200 text-rose-600"
                        >
                          Lepas
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          disabled={!eligible || cartSubtotal <= 0}
                          onClick={() => {
                            onApplyPromo(p, disc);
                            toast.success(`Promo "${p.name}" aktif (-${formatRupiah(disc)})!`);
                            onOpenChange(false);
                          }}
                          className="h-7 text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {eligible ? `-${formatRupiah(disc)}` : "Syarat Min."}
                        </Button>
                      )}
                      {canManage && (
                        <Button
                          type="button"
                          size="iconSm"
                          variant="ghost"
                          onClick={async () => {
                            await deletePromo(activeUid, p.id);
                            await onRefresh();
                            toast.info("Promo dihapus.");
                          }}
                          className="text-slate-400 hover:text-rose-600 h-7 w-7"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
