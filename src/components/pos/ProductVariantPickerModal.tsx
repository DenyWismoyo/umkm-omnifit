"use client";

import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Product } from "@/types";
import { formatRupiah } from "@/lib/utils";
import { Plus, Minus, Check, ShoppingCart } from "lucide-react";

interface ProductVariantPickerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: Product | null;
  onConfirm: (selection: {
    quantity: number;
    variantName?: string;
    unitPrice: number;
    unitCost: number;
    modifiers: Array<{ name: string; price: number }>;
    notes: string;
  }) => void;
}

export function ProductVariantPickerModal({
  open,
  onOpenChange,
  product,
  onConfirm,
}: ProductVariantPickerModalProps) {
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [selectedModifierIds, setSelectedModifierIds] = useState<string[]>([]);
  const [qty, setQty] = useState<number>(1);
  const [notes, setNotes] = useState<string>("");

  useEffect(() => {
    if (open && product) {
      setSelectedVariantId(product.variants?.[0]?.id || "");
      setSelectedModifierIds([]);
      setQty(1);
      setNotes("");
    }
  }, [open, product]);

  if (!product) return null;

  const variants = product.variants || [];
  const modifiers = product.modifiers || [];
  const selectedVariant = variants.find((v) => v.id === selectedVariantId);
  const chosenModifiers = modifiers.filter((m) => selectedModifierIds.includes(m.id));

  const basePrice = selectedVariant ? selectedVariant.sellingPrice : product.sellingPrice;
  const baseCost = selectedVariant?.costPrice ?? product.costPrice ?? 0;
  const modTotal = chosenModifiers.reduce((acc, m) => acc + (Number(m.price) || 0), 0);
  const unitPrice = basePrice + modTotal;
  const lineTotal = unitPrice * qty;

  const toggleModifier = (id: string) => {
    setSelectedModifierIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-white">
        <DialogHeader>
          <DialogTitle className="text-base font-black text-slate-900">
            {product.name}
          </DialogTitle>
          <p className="text-xs text-slate-500">
            Pilih varian, tambahan topping, atau catatan pesanan.
          </p>
        </DialogHeader>

        <div className="space-y-4 py-1">
          {variants.length > 0 && (
            <div className="space-y-2">
              <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
                Pilih Varian
              </label>
              <div className="grid grid-cols-2 gap-2">
                {variants.map((v) => {
                  const active = v.id === selectedVariantId;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`touch-press rounded-xl border p-2.5 text-left transition-all ${
                        active
                          ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-500/20"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {v.name}
                        </span>
                        {active && <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />}
                      </div>
                      <span className="text-[11px] font-black text-emerald-700 block mt-0.5">
                        {formatRupiah(v.sellingPrice)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {modifiers.length > 0 && (
            <div className="space-y-2">
              <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
                Topping / Tambahan (Opsional)
              </label>
              <div className="space-y-1.5">
                {modifiers.map((m) => {
                  const checked = selectedModifierIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleModifier(m.id)}
                      className={`touch-press w-full flex items-center justify-between rounded-xl border px-3 py-2 text-xs transition-all ${
                        checked
                          ? "border-emerald-500 bg-emerald-50/70 text-emerald-950 font-bold"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className={`flex h-4 w-4 items-center justify-center rounded border ${
                            checked
                              ? "bg-emerald-600 border-emerald-600 text-white"
                              : "border-slate-300"
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                        {m.name}
                      </span>
                      <span className="font-bold text-emerald-700">
                        +{formatRupiah(m.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">Catatan Pesanan (Opsional)</label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Less sugar, sedikit es, tidak pedas"
              className="h-9 text-xs"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5">
            <span className="text-xs font-bold text-slate-700">Jumlah</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="touch-press h-8 w-8 rounded-lg border border-slate-300 bg-white flex items-center justify-center"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="text-sm font-black w-6 text-center">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => q + 1)}
                className="touch-press h-8 w-8 rounded-lg border border-slate-300 bg-white flex items-center justify-center"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        <DialogFooter className="pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button
            type="button"
            onClick={() => {
              onConfirm({
                quantity: qty,
                variantName: selectedVariant?.name,
                unitPrice: basePrice,
                unitCost: baseCost,
                modifiers: chosenModifiers.map((m) => ({ name: m.name, price: m.price })),
                notes: notes.trim(),
              });
              onOpenChange(false);
            }}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5"
          >
            <ShoppingCart className="h-4 w-4" />
            <span>Tambah · {formatRupiah(lineTotal)}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
