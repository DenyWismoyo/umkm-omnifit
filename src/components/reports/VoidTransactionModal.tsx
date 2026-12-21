"use client";

import React, { useState } from "react";
import { AppFormModal } from "@/components/shared/modal/AppModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Transaction } from "@/types";
import { voidTransaction } from "@/services/firestore";
import { useAuth } from "@/context/AuthContext";
import { formatRupiah } from "@/lib/utils";
import { Ban, ShieldAlert, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface VoidTransactionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeUid: string;
  transaction: Transaction | null;
  ownerPin?: string;
  actorName: string;
  onVoided: () => Promise<void> | void;
}

export function VoidTransactionModal({
  open,
  onOpenChange,
  activeUid,
  transaction,
  ownerPin,
  actorName,
  onVoided,
}: VoidTransactionModalProps) {
  const { verifyOwnerPin } = useAuth();
  const [reason, setReason] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!transaction) return null;

  const requiresPin = Boolean(ownerPin && ownerPin.trim().length > 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      toast.error("Alasan pembatalan / retur wajib diisi untuk jejak audit.");
      return;
    }

    try {
      setIsSubmitting(true);
      if (requiresPin) {
        const check = await verifyOwnerPin(pinInput.trim());
        if (!check.valid) {
          toast.error(check.error || "PIN Owner tidak sesuai. Pembatalan transaksi ditolak.");
          setIsSubmitting(false);
          return;
        }
      }
      await voidTransaction(activeUid, transaction, reason.trim(), actorName);
      toast.success(
        `Transaksi ${transaction.invoiceNumber} dibatalkan (VOID) dan stok produk telah dikembalikan.`
      );
      setReason("");
      setPinInput("");
      onOpenChange(false);
      await onVoided();
    } catch (err: any) {
      toast.error(err?.message || "Gagal membatalkan transaksi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppFormModal
      open={open}
      onOpenChange={onOpenChange}
      onSubmit={handleSubmit}
      size="sm"
      testId="void-transaction-modal"
      icon={
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
          <Ban className="h-4 w-4" />
        </div>
      }
      title={<span className="text-rose-700">Batalkan / Void Transaksi</span>}
      description={
        <>
          Membatalkan faktur <strong>{transaction.invoiceNumber}</strong> senilai{" "}
          <strong>{formatRupiah(transaction.totalAmount)}</strong>. Stok barang otomatis dikembalikan dan tercatat di Kartu Stok.
        </>
      }
      bodyClassName="space-y-4"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
            className="w-full sm:w-auto"
          >
            Batal
          </Button>
          <Button
            type="submit"
            variant="destructive"
            disabled={isSubmitting}
            className="w-full sm:w-auto font-bold gap-1.5"
          >
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />}
            Konfirmasi Void & Pulihkan Stok
          </Button>
        </div>
      }
    >
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-900 flex items-start gap-2">
            <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
            <span>
              Transaksi yang di-void tidak dihapus permanen melainkan ditandai <strong>VOID</strong> agar laporan keuangan tetap jujur dan dapat diaudit.
            </span>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">Alasan Void / Retur *</label>
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Salah input jumlah, pelanggan batal beli"
              required
            />
          </div>

          {requiresPin && (
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Otorisasi PIN Pemilik Toko *
              </label>
              <Input
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Masukkan PIN Owner"
                required
              />
            </div>
          )}
    </AppFormModal>
  );
}
