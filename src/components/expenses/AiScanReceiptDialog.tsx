"use client";

import React, { useState, useRef } from "react";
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
import { Badge } from "@/components/ui/badge";
import { CurrencyInput } from "@/components/shared/forms/CurrencyInput";
import { createExpense } from "@/services/firestore";
import { Sparkles, Camera, Loader2, CheckCircle2, RefreshCw } from "lucide-react";
import { toast } from "sonner";

interface AiScanReceiptDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeUid?: string;
  onSaved: () => Promise<void> | void;
}

const CATEGORIES = [
  "Bahan Baku / Kulakan",
  "Operasional",
  "Gaji Karyawan",
  "Sewa Tempat",
  "Listrik & Air",
  "Kemasan & Plastik",
  "Marketing / Iklan",
  "Lainnya",
];

export function AiScanReceiptDialog({
  open,
  onOpenChange,
  activeUid,
  onSaved,
}: AiScanReceiptDialogProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [scanned, setScanned] = useState(false);

  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState(0);
  const [category, setCategory] = useState("Bahan Baku / Kulakan");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [detectedItems, setDetectedItems] = useState<
    Array<{ name: string; qty: number; totalPrice: number }>
  >([]);

  const reset = () => {
    setSelectedFile(null);
    setScanned(false);
    setDescription("");
    setAmount(0);
    setDetectedItems([]);
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleScan = async (file: File) => {
    try {
      setSelectedFile(file);
      setIsScanning(true);
      toast.loading("AI sedang membaca struk belanja...", { id: "ai-scan-exp" });

      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/ai/scan-expense", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Gagal membaca nota.");
      }

      const exp = data.expense;
      setDescription(exp.description || "");
      setAmount(Number(exp.amount) || 0);
      setCategory(exp.category || "Bahan Baku / Kulakan");
      setDate(exp.date || new Date().toISOString().slice(0, 10));
      setPaymentMethod(exp.paymentMethod || "cash");
      setDetectedItems(exp.items || []);
      setScanned(true);
      toast.success("✨ Nota belanja berhasil dibaca! Periksa lalu simpan.", { id: "ai-scan-exp" });
    } catch (err: any) {
      toast.error(err?.message || "Gagal memindai nota.", { id: "ai-scan-exp" });
    } finally {
      setIsScanning(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUid) return;
    if (!description.trim() || amount <= 0) {
      toast.error("Deskripsi dan nominal pengeluaran wajib diisi.");
      return;
    }

    try {
      setIsSaving(true);
      await createExpense(activeUid, {
        description: description.trim(),
        amount,
        category,
        date: new Date(`${date}T12:00:00`).toISOString(),
        paymentMethod,
      });
      toast.success("✅ Pengeluaran dari nota AI berhasil dicatat!");
      reset();
      onOpenChange(false);
      await onSaved();
    } catch (err: any) {
      toast.error(err?.message || "Gagal menyimpan pengeluaran.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !isScanning && !isSaving) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg bg-white">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <span>Scan Nota Belanja dengan AI</span>
          </DialogTitle>
          <DialogDescription>
            Foto struk kulakan, kwitansi supplier, atau tagihan listrik/air — AI otomatis mengisi catatan pengeluaran.
          </DialogDescription>
        </DialogHeader>

        {!scanned ? (
          <div className="space-y-4 py-2">
            <div
              onClick={() => !isScanning && fileRef.current?.click()}
              className="cursor-pointer rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50 p-8 text-center transition-all"
            >
              <input
                ref={fileRef}
                type="file"
                accept="image/*,application/pdf"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleScan(f);
                }}
              />
              {isScanning ? (
                <div className="flex flex-col items-center gap-2 text-emerald-700">
                  <Loader2 className="h-8 w-8 animate-spin" />
                  <p className="text-sm font-bold">AI sedang membaca {selectedFile?.name}...</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <div className="h-12 w-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <Camera className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-bold text-slate-900">
                    Ambil Foto Nota atau Pilih File (JPG / PNG / PDF)
                  </p>
                  <p className="text-xs text-slate-500">
                    Ditenagai Gemini 3.5 Flash Lite — hasil langsung bisa diedit sebelum disimpan.
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-3.5 py-1">
            <div className="flex items-center justify-between rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs">
              <span className="font-bold text-emerald-900">
                ✨ Nota berhasil diekstrak ({detectedItems.length} baris item terdeteksi)
              </span>
              <button
                type="button"
                onClick={reset}
                className="text-emerald-700 hover:underline font-bold flex items-center gap-1"
              >
                <RefreshCw className="h-3 w-3" /> Foto Ulang
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Deskripsi Pengeluaran *</label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Total Nominal (Rp) *</label>
                <CurrencyInput value={amount} onChange={setAmount} className="font-bold" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Tanggal Nota</label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Kategori</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Metode Bayar</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
                >
                  <option value="cash">Tunai</option>
                  <option value="transfer">Transfer Bank</option>
                  <option value="qris">QRIS</option>
                </select>
              </div>
            </div>

            {detectedItems.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1 max-h-28 overflow-y-auto">
                <p className="text-[10px] font-bold uppercase text-slate-400">
                  Rincian Barang Terbaca
                </p>
                {detectedItems.map((it, idx) => (
                  <div key={idx} className="flex justify-between text-[11px] text-slate-700">
                    <span className="truncate pr-2">
                      {it.name} (x{it.qty})
                    </span>
                    <Badge variant="outline" className="text-[10px] shrink-0">
                      Rp {it.totalPrice.toLocaleString("id-ID")}
                    </Badge>
                  </div>
                ))}
              </div>
            )}

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSaving}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                Simpan Pengeluaran
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
