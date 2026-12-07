"use client";

import React, { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { AppFormModal } from "@/components/shared/modal/AppModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/shared/forms/CurrencyInput";
import { Customer, ShopProfile } from "@/types";
import { getEffectiveCustomerConfig, getTierBadgeClasses } from "@/lib/customerConfig";
import { Loader2, Crown } from "lucide-react";
import { toast } from "sonner";

// --- ADD / EDIT CUSTOMER MODAL ---

const addCustomerSchema = z.object({
  name: z.string().min(1, "Nama wajib diisi"),
  phone: z.string().optional(),
  address: z.string().optional(),
  tierId: z.string().optional(),
  preferences: z.string().optional(),
  birthDate: z.string().optional(),
  loyaltyPoints: z.number().min(0).optional(),
  creditLimit: z.number().min(0).optional(),
});

export type AddCustomerFormValues = z.infer<typeof addCustomerSchema>;

interface AddCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: AddCustomerFormValues) => Promise<void>;
  customerToEdit?: Customer | null;
  shopProfile?: ShopProfile | null;
}

export function AddCustomerModal({
  isOpen,
  onClose,
  onSave,
  customerToEdit,
  shopProfile,
}: AddCustomerModalProps) {
  const customerConfig = useMemo(() => getEffectiveCustomerConfig(shopProfile), [shopProfile]);
  const defaultTierId = customerConfig.tiers[0]?.id || "regular";

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AddCustomerFormValues>({
    resolver: zodResolver(addCustomerSchema),
    defaultValues: {
      name: "",
      phone: "",
      address: "",
      tierId: defaultTierId,
      preferences: "",
      birthDate: "",
      loyaltyPoints: 0,
      creditLimit: 0,
    },
  });

  useEffect(() => {
    if (isOpen) {
      if (customerToEdit) {
        reset({
          name: customerToEdit.name || "",
          phone: customerToEdit.phone || "",
          address: customerToEdit.address || "",
          tierId: customerToEdit.tierId || defaultTierId,
          preferences: customerToEdit.preferences || "",
          birthDate: customerToEdit.birthDate || "",
          loyaltyPoints: customerToEdit.loyaltyPoints || 0,
          creditLimit: customerToEdit.creditLimit || 0,
        });
      } else {
        reset({
          name: "",
          phone: "",
          address: "",
          tierId: defaultTierId,
          preferences: "",
          birthDate: "",
          loyaltyPoints: 0,
          creditLimit: 0,
        });
      }
    }
  }, [isOpen, customerToEdit, defaultTierId, reset]);

  const currentTierId = watch("tierId") || defaultTierId;

  return (
    <AppFormModal
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      onSubmit={handleSubmit(
        async (d) => {
          try {
            await onSave(d);
            onClose();
          } catch {
            // error toast handled by parent
          }
        },
        (errs) => {
          const first = Object.values(errs).find((e) => e?.message);
          if (first?.message) toast.error(String(first.message));
        }
      )}
      size="sm"
      testId="add-customer-modal"
      title={customerToEdit ? `Edit Pelanggan: ${customerToEdit.name}` : "Daftarkan Pelanggan Baru"}
      description="Atur profil, tier member, catatan preferensi, saldo poin, dan batas kasbon khusus."
      bodyClassName="space-y-3.5"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-full sm:w-auto"
          >
            Batal
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Menyimpan
              </>
            ) : customerToEdit ? (
              "Simpan Perubahan"
            ) : (
              "Simpan Pelanggan"
            )}
          </Button>
        </div>
      }
    >
      <div className="space-y-1">
        <label className="text-xs font-semibold text-slate-700">Nama Pelanggan *</label>
        <Input {...register("name")} placeholder="Contoh: Budi Santoso" className="h-10 text-sm" />
        {errors.name && <p className="text-[10px] text-rose-500">{errors.name.message}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700">Nomor WhatsApp</label>
          <Input {...register("phone")} placeholder="0812xxxxxx" className="h-10 text-sm font-mono" />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700">Tanggal Lahir (Opsional)</label>
          <Input type="date" {...register("birthDate")} className="h-10 text-xs" />
        </div>
      </div>

      {customerConfig.enableMemberTiers && customerConfig.tiers.length > 0 && (
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
            <Crown className="h-3.5 w-3.5 text-amber-500" />
            <span>Tier / Grup Member</span>
          </label>
          <div className="flex flex-wrap gap-1.5">
            {customerConfig.tiers.map((tier) => {
              const active = currentTierId === tier.id;
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setValue("tierId", tier.id)}
                  className={`touch-press rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
                    active
                      ? `${getTierBadgeClasses(tier.color)} ring-2 ring-slate-900/15`
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {tier.name}
                  {tier.discountPct > 0 ? ` (-${tier.discountPct}%)` : ""}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-1">
        <label className="text-xs font-semibold text-slate-700">
          {customerConfig.preferenceLabel} (Auto-muncul di Kasir)
        </label>
        <Input
          {...register("preferences")}
          placeholder={customerConfig.preferencePlaceholder}
          className="h-10 text-xs"
        />
      </div>

      <div className="space-y-1">
        <label className="text-xs font-semibold text-slate-700">Alamat</label>
        <Input {...register("address")} placeholder="Alamat pelanggan" className="h-10 text-xs" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-100">
        {customerConfig.enableLoyaltyPoints && (
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Saldo Poin Loyalty</label>
            <Input
              type="number"
              min={0}
              value={watch("loyaltyPoints") ?? 0}
              onChange={(e) =>
                setValue("loyaltyPoints", Math.max(0, Number(e.target.value) || 0))
              }
              className="h-10 text-xs font-bold"
            />
          </div>
        )}

        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700">
            Limit Kasbon Khusus (0 = Ikut Tier)
          </label>
          <CurrencyInput
            value={watch("creditLimit") || 0}
            onChange={(v) => setValue("creditLimit", Math.max(0, v))}
            placeholder="Rp 0"
          />
        </div>
      </div>
    </AppFormModal>
  );
}

// --- SETTLE DEBT MODAL ---

const settleDebtSchema = z.object({
  amount: z.number().min(1, "Nominal wajib diisi"),
  method: z.enum(["cash", "transfer", "qris"]),
  notes: z.string().optional(),
});

export type SettleDebtFormValues = z.infer<typeof settleDebtSchema>;

interface SettleDebtModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: Customer | null;
  onSave: (data: SettleDebtFormValues) => Promise<void>;
}

export function SettleDebtModal({ isOpen, onClose, customer, onSave }: SettleDebtModalProps) {
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SettleDebtFormValues>({
    resolver: zodResolver(settleDebtSchema),
    defaultValues: { amount: 0, method: "cash", notes: "" },
  });

  useEffect(() => {
    if (isOpen && customer) {
      reset({ amount: customer.totalDebt, method: "cash", notes: "" });
    }
  }, [isOpen, customer, reset]);

  return (
    <AppFormModal
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      onSubmit={handleSubmit(
        async (d) => {
          try {
            await onSave(d);
            onClose();
          } catch {
            // error toast handled by parent
          }
        },
        (errs) => {
          const first = Object.values(errs).find((e) => e?.message);
          if (first?.message) toast.error(String(first.message));
        }
      )}
      size="sm"
      testId="settle-debt-modal"
      title="Catat Pelunasan Piutang"
      bodyClassName="space-y-4"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-full sm:w-auto"
          >
            Batal
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto bg-amber-600 hover:bg-amber-700 text-white font-bold"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Memproses
              </>
            ) : (
              "Catat Pelunasan"
            )}
          </Button>
        </div>
      }
    >
      {customer && (
        <div className="bg-amber-50 border border-amber-200 p-3 rounded-xl">
          <span className="text-xs text-amber-800">Pelanggan:</span>
          <p className="font-bold text-amber-950">{customer.name}</p>
        </div>
      )}
      <div className="space-y-1">
        <label className="text-xs font-semibold">Nominal Pembayaran (Rp) *</label>
        <CurrencyInput
          value={watch("amount")}
          onChange={(v) => setValue("amount", v, { shouldValidate: true })}
          placeholder="Rp 0"
        />
        {errors.amount && <p className="text-[10px] text-rose-500">{errors.amount.message}</p>}
      </div>
      <div className="space-y-1">
        <label className="text-xs font-semibold">Metode Pembayaran</label>
        <select
          {...register("method")}
          className="w-full h-10 rounded-xl border border-slate-200 bg-white text-slate-900 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          <option value="cash">Tunai (Cash)</option>
          <option value="transfer">Transfer Bank</option>
          <option value="qris">QRIS</option>
        </select>
      </div>
      <div className="space-y-1">
        <label className="text-xs font-semibold">Catatan</label>
        <Input {...register("notes")} placeholder="Keterangan tambahan" className="h-10 text-sm" />
      </div>
    </AppFormModal>
  );
}
