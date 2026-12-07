"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AppModal } from "@/components/shared/modal/AppModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Customer, ShopProfile } from "@/types";
import {
  getEffectiveCustomerConfig,
  getTierBadgeClasses,
  resolveCustomerTier,
} from "@/lib/customerConfig";
import { createCustomer } from "@/services/firestore";
import { formatRupiah } from "@/lib/utils";
import {
  Search,
  UserPlus,
  Users,
  Check,
  Sparkles,
  Phone,
  Loader2,
  ArrowLeft,
  Crown,
} from "lucide-react";
import { toast } from "sonner";

interface CustomerPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  customers: Customer[];
  selectedCustomerId?: string;
  shopProfile: ShopProfile | null;
  onSelect: (customer: Customer | null) => void;
  onCreated?: (customer: Customer) => void;
  defaultMode?: "search" | "create";
}

export function CustomerPickerModal({
  isOpen,
  onClose,
  userId,
  customers,
  selectedCustomerId,
  shopProfile,
  onSelect,
  onCreated,
  defaultMode = "search",
}: CustomerPickerModalProps) {
  const cfg = useMemo(() => getEffectiveCustomerConfig(shopProfile), [shopProfile]);
  const [mode, setMode] = useState<"search" | "create">(defaultMode);
  const [query, setQuery] = useState("");

  // Quick Register form states
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [tierId, setTierId] = useState(cfg.tiers[0]?.id || "regular");
  const [preferences, setPreferences] = useState("");
  const [address, setAddress] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMode(defaultMode);
      setQuery("");
      setName("");
      setPhone("");
      setTierId(cfg.tiers[0]?.id || "regular");
      setPreferences("");
      setAddress("");
    }
  }, [isOpen, defaultMode, cfg.tiers]);

  const filteredCustomers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    const digits = q.replace(/\D/g, "");
    return customers.filter((c) => {
      const matchName = c.name.toLowerCase().includes(q);
      const matchPhone = digits
        ? (c.phone || "").replace(/\D/g, "").includes(digits)
        : (c.phone || "").toLowerCase().includes(q);
      const matchPref = (c.preferences || "").toLowerCase().includes(q);
      return matchName || matchPhone || matchPref;
    });
  }, [customers, query]);

  const openQuickCreateFromQuery = () => {
    const trimmed = query.trim();
    if (trimmed) {
      const digitsOnly = trimmed.replace(/\D/g, "");
      if (digitsOnly.length >= 6 && digitsOnly.length >= trimmed.length - 3) {
        setPhone(trimmed);
      } else {
        setName(trimmed);
      }
    }
    setMode("create");
  };

  const handleQuickCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Nama pelanggan wajib diisi.");
      return;
    }
    if (cfg.requirePhoneOnQuickAdd && !phone.trim()) {
      toast.error("Nomor WhatsApp wajib diisi sesuai pengaturan toko.");
      return;
    }
    if (!userId) {
      toast.error("Sesi toko tidak valid.");
      return;
    }
    try {
      setIsSaving(true);
      const created = await createCustomer(userId, {
        name: name.trim(),
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        ...(address.trim() ? { address: address.trim() } : {}),
        ...(preferences.trim() ? { preferences: preferences.trim() } : {}),
        tierId: cfg.enableMemberTiers ? tierId : "regular",
        loyaltyPoints: 0,
        visitCount: 0,
        totalDebt: 0,
        totalSpent: 0,
      });
      toast.success(`Pelanggan "${created.name}" berhasil didaftarkan!`);
      onCreated?.(created);
      onSelect(created);
      onClose();
    } catch (err: any) {
      toast.error("Gagal mendaftarkan pelanggan: " + (err?.message || "Error"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AppModal
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      size="sm"
      mobileBehavior="sheet"
      title={mode === "search" ? "Pilih Pelanggan / Member" : "Daftar Cepat Pelanggan Baru"}
      description={
        mode === "search"
          ? "Cari nama atau 4 digit terakhir No. WA, atau daftar baru dalam 3 detik."
          : "Pelanggan langsung terpasang ke keranjang & siap mengumpulkan poin."
      }
      icon={
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
          {mode === "search" ? <Users className="h-4.5 w-4.5" /> : <UserPlus className="h-4.5 w-4.5" />}
        </div>
      }
      bodyClassName="p-4 sm:p-5 space-y-3"
      footer={
        mode === "search" ? (
          <div className="flex items-center justify-between gap-2">
            {selectedCustomerId ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onSelect(null);
                  onClose();
                }}
                className="text-xs font-bold text-slate-600"
              >
                Pelanggan Umum
              </Button>
            ) : (
              <span className="text-[11px] text-slate-500">
                {customers.length} pelanggan terdaftar
              </span>
            )}
            <Button
              type="button"
              size="sm"
              onClick={openQuickCreateFromQuery}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold gap-1.5 rounded-xl"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Tambah Baru</span>
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setMode("search")}
              disabled={isSaving}
              className="text-xs font-bold gap-1"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Kembali</span>
            </Button>
            <Button
              type="submit"
              form="quick-add-customer-form"
              size="sm"
              disabled={isSaving}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold gap-1.5 rounded-xl px-5"
            >
              {isSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              <span>Simpan &amp; Pilih</span>
            </Button>
          </div>
        )
      }
    >
      {mode === "search" ? (
        <>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ketik nama, No. WA, atau catatan..."
              className="pl-9 h-10 text-xs rounded-xl bg-slate-50 focus:bg-white"
            />
          </div>

          <div className="space-y-2 max-h-[50dvh] overflow-y-auto pr-0.5">
            {filteredCustomers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center space-y-2.5">
                <p className="text-xs font-semibold text-slate-600">
                  {query.trim()
                    ? `Tidak ditemukan pelanggan "${query.trim()}".`
                    : "Belum ada pelanggan terdaftar."}
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={openQuickCreateFromQuery}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold gap-1.5 rounded-xl"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>
                    {query.trim()
                      ? `Daftarkan "${query.trim()}" Sekarang`
                      : "Daftarkan Pelanggan Pertama"}
                  </span>
                </Button>
              </div>
            ) : (
              filteredCustomers.map((c) => {
                const isSelected = c.id === selectedCustomerId;
                const tier = resolveCustomerTier(c, cfg);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onSelect(c);
                      onClose();
                    }}
                    className={`touch-press w-full text-left rounded-xl border p-3 transition-all cursor-pointer ${
                      isSelected
                        ? "border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500/20"
                        : "border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50/70"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-xs text-slate-900 truncate">
                            {c.name}
                          </span>
                          {tier && (
                            <span
                              className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.2 text-[9.5px] font-extrabold ${getTierBadgeClasses(
                                tier.color
                              )}`}
                            >
                              {tier.name}
                              {tier.discountPct > 0 ? ` -${tier.discountPct}%` : ""}
                            </span>
                          )}
                          {cfg.enableLoyaltyPoints && (c.loyaltyPoints || 0) > 0 && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-purple-100 text-purple-800 px-1.5 py-0.2 text-[9.5px] font-bold">
                              <Sparkles className="h-2.5 w-2.5" />
                              {c.loyaltyPoints} Poin
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px] text-slate-500">
                          {c.phone && (
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Phone className="h-2.5 w-2.5" />
                              {c.phone}
                            </span>
                          )}
                          {c.totalDebt > 0 && (
                            <span className="font-bold text-amber-700">
                              Kasbon: {formatRupiah(c.totalDebt)}
                            </span>
                          )}
                        </div>

                        {c.preferences && (
                          <p className="text-[10.5px] text-amber-800 bg-amber-50 border border-amber-200/70 rounded-lg px-2 py-1 mt-1 line-clamp-2">
                            {c.preferences}
                          </p>
                        )}
                      </div>

                      {isSelected && (
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-white shrink-0">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </>
      ) : (
        <form id="quick-add-customer-form" onSubmit={handleQuickCreate} className="space-y-3 text-xs">
          <div>
            <label className="font-bold text-slate-700 block mb-1">
              Nama Pelanggan *
            </label>
            <Input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Ibu Dewi / Mas Raka"
              className="h-10 text-xs rounded-xl"
              required
            />
          </div>

          <div>
            <label className="font-bold text-slate-700 block mb-1">
              Nomor WhatsApp {cfg.requirePhoneOnQuickAdd ? "*" : "(Opsional — untuk Struk WA)"}
            </label>
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0812xxxxxxxx"
              className="h-10 text-xs font-mono rounded-xl"
              required={cfg.requirePhoneOnQuickAdd}
            />
          </div>

          {cfg.enableMemberTiers && cfg.tiers.length > 0 && (
            <div>
              <label className="font-bold text-slate-700 flex items-center gap-1 mb-1">
                <Crown className="h-3.5 w-3.5 text-amber-500" />
                <span>Tier / Grup Pelanggan</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {cfg.tiers.map((t) => {
                  const active = tierId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTierId(t.id)}
                      className={`touch-press rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
                        active
                          ? `${getTierBadgeClasses(t.color)} ring-2 ring-slate-900/15`
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {t.name}
                      {t.discountPct > 0 ? ` (-${t.discountPct}%)` : ""}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {cfg.showPreferencesOnQuickAdd && (
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                {cfg.preferenceLabel} (Opsional)
              </label>
              <Input
                value={preferences}
                onChange={(e) => setPreferences(e.target.value)}
                placeholder={cfg.preferencePlaceholder}
                className="h-10 text-xs rounded-xl"
              />
            </div>
          )}

          {cfg.showAddressOnQuickAdd && (
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Alamat (Opsional)
              </label>
              <Input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Alamat pengiriman / tempat tinggal"
                className="h-10 text-xs rounded-xl"
              />
            </div>
          )}
        </form>
      )}
    </AppModal>
  );
}
