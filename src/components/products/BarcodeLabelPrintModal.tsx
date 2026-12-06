"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Product } from "@/types";
import { formatRupiah } from "@/lib/utils";
import { Printer, Barcode, Check } from "lucide-react";
import { toast } from "sonner";

interface BarcodeLabelPrintModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: Product[];
  shopName?: string;
}

export function BarcodeLabelPrintModal({
  open,
  onOpenChange,
  products,
  shopName = "POS UMKM",
}: BarcodeLabelPrintModalProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [copiesPerProduct, setCopiesPerProduct] = useState<number>(2);

  const toggleProduct = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handlePrintLabels = () => {
    const chosen = products.filter((p) => selectedIds.includes(p.id));
    if (chosen.length === 0) {
      toast.error("Pilih minimal 1 produk untuk dicetak labelnya.");
      return;
    }

    const cardsHtml = chosen
      .flatMap((p) =>
        Array.from({ length: Math.max(1, Math.min(20, copiesPerProduct)) }, () => {
          const code = p.barcode || p.sku || p.id.slice(0, 10).toUpperCase();
          // Buat garis barcode visual sederhana yang rapi
          const bars = code
            .split("")
            .map((ch) => {
              const w = (ch.charCodeAt(0) % 3) + 1;
              return `<span style="display:inline-block;height:28px;width:${w}px;background:#0f172a;margin-right:1.5px;"></span>`;
            })
            .join("");

          return `
            <div class="label-card">
              <div class="shop">${shopName}</div>
              <div class="name">${p.name}</div>
              <div class="price">${formatRupiah(p.sellingPrice)}</div>
              <div class="bars">${bars}</div>
              <div class="code">${code}</div>
            </div>`;
        })
      )
      .join("");

    const win = window.open("", "_blank", "width=800,height=650");
    if (!win) {
      toast.error("Popup diblokir browser. Izinkan popup untuk mencetak label.");
      return;
    }

    win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Cetak Label Harga & Barcode — ${shopName}</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 12px; color: #0f172a; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
    .label-card {
      border: 1px dashed #94a3b8;
      border-radius: 8px;
      padding: 10px;
      text-align: center;
      page-break-inside: avoid;
    }
    .shop { font-size: 9px; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b; font-weight: 700; }
    .name { font-size: 12px; font-weight: 700; margin: 3px 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .price { font-size: 15px; font-weight: 900; color: #047857; margin-bottom: 6px; }
    .bars { display: flex; justify-content: center; align-items: center; margin: 4px 0; }
    .code { font-family: monospace; font-size: 10px; letter-spacing: 0.12em; color: #334155; }
    @media print { body { margin: 4mm; } }
  </style>
</head>
<body>
  <div class="grid">${cardsHtml}</div>
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`);
    win.document.close();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg bg-white">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Barcode className="h-5 w-5 text-emerald-600" />
            <span>Cetak Label Harga & Barcode Rak</span>
          </DialogTitle>
          <DialogDescription>
            Pilih produk yang ingin dicetak stiker label harga dan kode barcodenya.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() =>
                setSelectedIds(
                  selectedIds.length === products.length ? [] : products.map((p) => p.id)
                )
              }
              className="font-bold text-emerald-700 hover:underline"
            >
              {selectedIds.length === products.length ? "Batal Pilih Semua" : "Pilih Semua Produk"}
            </button>
            <div className="flex items-center gap-2">
              <span className="text-slate-600 font-semibold">Salinan / produk:</span>
              <Input
                type="number"
                min={1}
                max={20}
                value={copiesPerProduct}
                onChange={(e) =>
                  setCopiesPerProduct(Math.max(1, Math.min(20, Number(e.target.value) || 1)))
                }
                className="w-16 h-8 text-xs text-center font-bold"
              />
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
            {products.map((p) => {
              const checked = selectedIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleProduct(p.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 text-xs text-left ${
                    checked ? "bg-emerald-50/70 font-bold" : "bg-white hover:bg-slate-50"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded border shrink-0 ${
                        checked ? "bg-emerald-600 border-emerald-600 text-white" : "border-slate-300"
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" />}
                    </span>
                    <span className="truncate">{p.name}</span>
                  </span>
                  <span className="font-bold text-emerald-700 shrink-0">
                    {formatRupiah(p.sellingPrice)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>
          <Button
            type="button"
            onClick={handlePrintLabels}
            disabled={selectedIds.length === 0}
            className="bg-slate-900 hover:bg-slate-800 text-white font-bold gap-1.5"
          >
            <Printer className="h-4 w-4" />
            Cetak {selectedIds.length * copiesPerProduct} Label
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
