"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Users,
  Plus,
  Copy,
  RefreshCw,
  Building2,
  Eye,
  EyeOff,
  Trash2,
  Check,
  ShieldCheck,
  KeyRound,
  Pencil,
  Share2,
  Power,
  Lock,
} from "lucide-react";
import { Cashier, ShopPosConfig, UserRole } from "@/types";
import { toast } from "sonner";

interface StaffTabProps {
  cashiers: Cashier[];
  shopProfile: any;
  formData: any;
  setFormData: React.Dispatch<React.SetStateAction<any>>;
  handleCopyStoreCode: () => void;
  isCopiedCode: boolean;
  showCustomCodeInput: boolean;
  setShowCustomCodeInput: React.Dispatch<React.SetStateAction<boolean>>;
  customStoreCode: string;
  setCustomStoreCode: React.Dispatch<React.SetStateAction<string>>;
  isGeneratingCode: boolean;
  handleGenerateStoreCode: (custom?: string) => Promise<void>;
  newCashierName: string;
  setNewCashierName: React.Dispatch<React.SetStateAction<string>>;
  newCashierPin: string;
  setNewCashierPin: React.Dispatch<React.SetStateAction<string>>;
  newCashierRole: UserRole;
  setNewCashierRole: React.Dispatch<React.SetStateAction<UserRole>>;
  handleAddCashier: (e: React.FormEvent) => Promise<void>;
  handleUpdateCashier: (id: string, patch: Partial<Cashier>) => Promise<void>;
  isAddingCashier: boolean;
  showPins: Record<string, boolean>;
  toggleShowPin: (id: string) => void;
  handleDeleteCashier: (id: string, name: string) => Promise<void>;
}

export function StaffTab({
  cashiers,
  shopProfile,
  formData,
  setFormData,
  handleCopyStoreCode,
  isCopiedCode,
  showCustomCodeInput,
  setShowCustomCodeInput,
  customStoreCode,
  setCustomStoreCode,
  isGeneratingCode,
  handleGenerateStoreCode,
  newCashierName,
  setNewCashierName,
  newCashierPin,
  setNewCashierPin,
  newCashierRole,
  setNewCashierRole,
  handleAddCashier,
  handleUpdateCashier,
  isAddingCashier,
  showPins,
  toggleShowPin,
  handleDeleteCashier,
}: StaffTabProps) {
  const [showOwnerPin, setShowOwnerPin] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPin, setEditPin] = useState("");
  const [editRole, setEditRole] = useState<UserRole>("cashier");
  const [savingEdit, setSavingEdit] = useState(false);

  const posConfig: Required<ShopPosConfig> = formData.posConfig;

  const updatePosConfig = (patch: Partial<ShopPosConfig>) => {
    setFormData((prev: any) => ({
      ...prev,
      posConfig: {
        ...prev.posConfig,
        ...patch,
      },
    }));
  };

  const isOwnerPinHashed = Boolean(
    typeof formData.ownerPin === "string" && formData.ownerPin.startsWith("scrypt$")
  );

  const startEdit = (c: Cashier) => {
    setEditingId(c.id);
    setEditName(c.name);
    setEditPin(c.pin?.startsWith("scrypt$") ? "" : c.pin);
    setEditRole(c.role || "cashier");
  };

  const saveEdit = async () => {
    if (!editingId) return;
    const targetCashier = cashiers.find((c) => c.id === editingId);
    const hasExistingHashedPin = Boolean(targetCashier?.pin?.startsWith("scrypt$"));

    if (!editName.trim()) {
      toast.error("Nama wajib diisi!");
      return;
    }
    if (!hasExistingHashedPin && editPin.trim().length < 4) {
      toast.error("PIN minimal 4 digit!");
      return;
    }
    if (editPin.trim() && !/^\d{4,6}$/.test(editPin.trim())) {
      toast.error("PIN baru wajib 4–6 digit angka!");
      return;
    }
    try {
      setSavingEdit(true);
      await handleUpdateCashier(editingId, {
        name: editName.trim(),
        ...(editPin.trim() ? { pin: editPin.trim() } : {}),
        role: editRole,
      });
      setEditingId(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleShareCashierGuide = () => {
    const loginUrl =
      typeof window !== "undefined" ? `${window.location.origin}/login?tab=cashier` : "/login?tab=cashier";
    const activeList = cashiers.filter((c) => c.isActive !== false);
    const lines = [
      `🏪 *Akses Login Kasir — ${shopProfile?.shopName || "POS UMKM"}*`,
      `🔗 Link: ${loginUrl}`,
      `🔑 Kode Toko: *${shopProfile?.storeCode || "-"}*`,
      "",
      "👤 *Daftar Kasir Aktif:*",
      ...activeList.map((c, idx) => {
        const pinDisplay = c.pin?.startsWith("scrypt$")
          ? "(Terenkripsi — konfirmasi ke Pemilik)"
          : `*${c.pin}*`;
        return `${idx + 1}. ${c.name} (${c.role === "supervisor" ? "Supervisor" : "Kasir"}) — PIN: ${pinDisplay}`;
      }),
    ];
    navigator.clipboard.writeText(lines.join("\n"));
    toast.success("Panduan login & daftar kasir disalin! Siap ditempel ke WhatsApp staf.");
  };

  return (
    <div className="animate-in fade-in duration-200 space-y-5">
      {/* 1. PIN Keamanan Pemilik & Kontrol Anti-Kecurangan Kasir */}
      <Card className="border-indigo-200/80 bg-gradient-to-br from-indigo-50/30 to-white">
        <CardHeader className="pb-3 border-b border-indigo-100">
          <CardTitle className="text-sm sm:text-base flex items-center gap-2 text-indigo-950">
            <ShieldCheck className="h-4 w-4 text-indigo-600" />
            <span>PIN Pemilik &amp; Hak Akses Granular Kasir (Anti-Curang)</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Lindungi pembatalan (Void/Refund), batasi pemberian diskon manual, dan aktifkan mode Blind Close Shift.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4 space-y-4 text-xs">
          {/* Owner PIN */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-indigo-200/70 bg-white p-3.5">
            <div className="space-y-0.5">
              <span className="font-extrabold text-slate-900 flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-indigo-600" />
                <span>PIN Keamanan Pemilik (Owner PIN)</span>
              </span>
              <p className="text-[10.5px] text-slate-500">
                4–6 digit angka untuk otorisasi Void transaksi dan kembali dari mode Kasir ke Owner.
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {isOwnerPinHashed ? (
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800">
                    <Lock className="h-3 w-3" />
                    <span>Aktif (Terenkripsi)</span>
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setFormData({ ...formData, ownerPin: "" })}
                    className="h-8 text-[11px] font-bold"
                  >
                    Ganti / Hapus
                  </Button>
                </div>
              ) : (
                <>
                  <Input
                    type={showOwnerPin ? "text" : "password"}
                    inputMode="numeric"
                    maxLength={6}
                    value={formData.ownerPin || ""}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        ownerPin: e.target.value.replace(/\D/g, "").slice(0, 6),
                      })
                    }
                    placeholder="Mis. 889900"
                    className="w-36 h-9 font-mono font-bold tracking-widest text-center bg-slate-50"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="iconSm"
                    onClick={() => setShowOwnerPin((v) => !v)}
                    title={showOwnerPin ? "Sembunyikan" : "Lihat PIN"}
                  >
                    {showOwnerPin ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Granular Permissions */}
          <div className="space-y-2.5">
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2.5">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <span className="font-bold text-slate-900 block">
                    Izinkan Kasir Memberi Diskon Manual di Keranjang
                  </span>
                  <span className="text-[10.5px] text-slate-500">
                    Jika dimatikan, hanya promo/voucher resmi buatan Owner yang bisa digunakan kasir.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={posConfig.cashierCanDiscount}
                  onChange={(e) => updatePosConfig({ cashierCanDiscount: e.target.checked })}
                  className="h-4 w-4 rounded accent-emerald-600 cursor-pointer shrink-0"
                />
              </label>

              {posConfig.cashierCanDiscount && (
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <span className="text-[11px] font-semibold text-slate-600">
                    Batas Maksimal Diskon Manual Kasir (% dari subtotal):
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="number"
                      min={1}
                      max={100}
                      value={posConfig.cashierMaxDiscountPct}
                      onChange={(e) =>
                        updatePosConfig({
                          cashierMaxDiscountPct: Math.max(1, Math.min(100, Number(e.target.value) || 10)),
                        })
                      }
                      className="w-20 h-8 text-center font-bold text-xs"
                    />
                    <span className="font-bold text-slate-500">%</span>
                  </div>
                </div>
              )}
            </div>

            <label className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/40 p-3.5 cursor-pointer">
              <div>
                <span className="font-bold text-amber-950 flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-amber-600" />
                  <span>Aktifkan Mode Blind Close Shift (Anti-Manipulasi Laci Kasir)</span>
                </span>
                <span className="text-[10.5px] text-amber-900/80 block mt-0.5">
                  Saat kasir menutup shift, sistem menyembunyikan nominal ekspektasi uang laci sehingga kasir wajib menghitung uang fisik secara jujur. Selisih tetap tercatat untuk audit Owner.
                </span>
              </div>
              <input
                type="checkbox"
                checked={posConfig.cashierBlindCloseShift}
                onChange={(e) => updatePosConfig({ cashierBlindCloseShift: e.target.checked })}
                className="h-4 w-4 rounded accent-amber-600 cursor-pointer shrink-0"
              />
            </label>
          </div>
        </CardContent>
      </Card>

      {/* 2. Manajemen Akun Kasir & Kode Toko */}
      <Card className="border-emerald-200 shadow-sm">
        <CardHeader className="pb-4 border-b border-emerald-100/80">
          <CardTitle className="text-sm sm:text-base flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-950 font-black">
              <Users className="h-4 w-4 text-emerald-600" />
              <span>Manajemen Akun Kasir &amp; Kode Toko</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleShareCashierGuide}
                className="h-7 text-[11px] font-bold border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 gap-1"
              >
                <Share2 className="h-3 w-3" />
                <span className="hidden sm:inline">Salin Panduan WA Staf</span>
                <span className="sm:hidden">WA Staf</span>
              </Button>
              <span className="text-[10.5px] font-bold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
                {cashiers.length} Akun
              </span>
            </div>
          </CardTitle>
          <CardDescription className="text-xs text-slate-600">
            Tambah, edit, nonaktifkan sementara, atau atur kode akses toko kustom untuk login staf kasir di perangkat terpisah.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5 pt-4 text-xs">
          {/* Kode Akses Toko */}
          <div className="rounded-2xl border-2 border-emerald-200 bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 p-4 space-y-3 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-700 block">
                  KODE AKSES TOKO UNTUK LOGIN KASIR:
                </span>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xl sm:text-2xl font-black font-mono tracking-widest text-slate-950 bg-white px-3 py-1 rounded-xl border border-emerald-300 shadow-xs">
                    {shopProfile?.storeCode || "MEMUAT..."}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleCopyStoreCode}
                    className="h-9 bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5 text-xs shadow-sm"
                  >
                    {isCopiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{isCopiedCode ? "Tersalin!" : "Salin"}</span>
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {showCustomCodeInput ? (
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="text"
                      value={customStoreCode}
                      onChange={(e) => setCustomStoreCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ""))}
                      placeholder="KOPI-SENJA"
                      className="h-8 w-32 uppercase font-mono font-bold bg-white text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      disabled={isGeneratingCode || !customStoreCode.trim()}
                      onClick={() => handleGenerateStoreCode(customStoreCode)}
                      className="h-8 bg-emerald-700 text-white font-bold text-xs"
                    >
                      Simpan
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowCustomCodeInput(false)}
                      className="h-8 text-xs text-slate-500"
                    >
                      Batal
                    </Button>
                  </div>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowCustomCodeInput(true)}
                      className="h-8 border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-900 font-semibold text-xs gap-1"
                    >
                      <Pencil className="h-3 w-3 text-emerald-600" />
                      <span>Kode Kustom</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleGenerateStoreCode()}
                      disabled={isGeneratingCode}
                      className="h-8 border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-900 font-semibold text-xs gap-1"
                    >
                      <RefreshCw className={`h-3 w-3 text-emerald-600 ${isGeneratingCode ? "animate-spin" : ""}`} />
                      <span>Acak Baru</span>
                    </Button>
                  </>
                )}
              </div>
            </div>

            <div className="border-t border-emerald-200/80 pt-2 text-[11px] text-slate-600 flex items-start gap-2">
              <Building2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              <p>
                <strong>Cara Kasir Masuk:</strong> Buka halaman Login → pilih tab <strong>&quot;Login Kasir&quot;</strong> → masukkan <strong>Kode Toko</strong> dan <strong>PIN Kasir</strong> masing-masing tanpa email pemilik.
              </p>
            </div>
          </div>

          {/* Tambah Akun Kasir */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <h4 className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5">
              <Plus className="h-4 w-4 text-emerald-600" />
              <span>Tambah Akun Kasir Baru:</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="font-semibold text-slate-700 block mb-1">Nama Kasir / Staff</label>
                <Input
                  value={newCashierName}
                  onChange={(e) => setNewCashierName(e.target.value)}
                  placeholder="Contoh: Kasir Siti / Shift Pagi"
                  className="bg-white text-xs h-9"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">PIN (4–6 Digit)</label>
                <Input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={newCashierPin}
                  onChange={(e) => setNewCashierPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="1234"
                  className="bg-white text-xs h-9 tracking-widest font-mono font-bold"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Hak Akses</label>
                <select
                  value={newCashierRole}
                  onChange={(e) => setNewCashierRole(e.target.value as UserRole)}
                  className="w-full h-9 rounded-xl border border-slate-200 bg-white text-slate-900 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                >
                  <option value="cashier">Kasir (Hanya POS)</option>
                  <option value="supervisor">Supervisor (POS + Stok)</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <Button
                type="button"
                onClick={handleAddCashier}
                disabled={isAddingCashier || !newCashierName.trim() || newCashierPin.length < 4}
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-8 text-xs gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isAddingCashier ? "Menambahkan..." : "Tambah Kasir"}</span>
              </Button>
            </div>
          </div>

          {/* Daftar Akun Kasir */}
          <div className="space-y-2">
            <p className="font-bold text-slate-700 text-xs">Daftar Akun Kasir Terdaftar:</p>

            {cashiers.length === 0 ? (
              <p className="text-slate-400 py-3 text-center">Belum ada kasir tambahan terdaftar.</p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white overflow-hidden">
                {cashiers.map((c) => {
                  const isPinVisible = showPins[c.id];
                  const isEditing = editingId === c.id;
                  const isActive = c.isActive !== false;

                  if (isEditing) {
                    return (
                      <div key={c.id} className="p-3.5 bg-emerald-50/40 space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <Input
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            placeholder="Nama kasir"
                            className="h-8 text-xs bg-white"
                          />
                          <Input
                            value={editPin}
                            inputMode="numeric"
                            maxLength={6}
                            onChange={(e) => setEditPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                            placeholder={
                              c.pin?.startsWith("scrypt$")
                                ? "PIN baru (kosongkan jika tetap)"
                                : "PIN 4-6 digit"
                            }
                            className="h-8 text-xs font-mono font-bold tracking-widest bg-white"
                          />
                          <select
                            value={editRole}
                            onChange={(e) => setEditRole(e.target.value as UserRole)}
                            className="h-8 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold"
                          >
                            <option value="cashier">Kasir</option>
                            <option value="supervisor">Supervisor</option>
                          </select>
                        </div>
                        <div className="flex justify-end gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingId(null)}
                            className="h-7 text-xs"
                          >
                            Batal
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={savingEdit}
                            onClick={saveEdit}
                            className="h-7 text-xs bg-emerald-600 text-white font-bold"
                          >
                            {savingEdit ? "Menyimpan..." : "Simpan Perubahan"}
                          </Button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={c.id}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 text-xs transition-colors ${
                        isActive ? "hover:bg-slate-50/70" : "bg-slate-50 opacity-65"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`h-8 w-8 rounded-full flex items-center justify-center font-black text-xs shrink-0 ${
                            isActive
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-200 text-slate-500"
                          }`}
                        >
                          {c.name.slice(0, 1).toUpperCase()}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="font-extrabold text-slate-900 text-xs">{c.name}</p>
                            {!isActive && (
                              <span className="text-[9px] font-black uppercase bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded">
                                Nonaktif
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-semibold uppercase">
                              {c.role === "supervisor" ? "Supervisor" : "Kasir"}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              PIN:{" "}
                              <strong className="font-mono text-slate-700">
                                {c.pin?.startsWith("scrypt$")
                                  ? "•••• (Terenkripsi)"
                                  : isPinVisible
                                  ? c.pin
                                  : "••••"}
                              </strong>
                            </span>
                            {!c.pin?.startsWith("scrypt$") && (
                              <button
                                type="button"
                                onClick={() => toggleShowPin(c.id)}
                                className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                                title={isPinVisible ? "Sembunyikan PIN" : "Lihat PIN"}
                              >
                                {isPinVisible ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 self-end sm:self-auto">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => startEdit(c)}
                          className="text-slate-600 hover:bg-slate-100 h-7 px-2 text-xs"
                          title="Edit nama, PIN, atau peran"
                        >
                          <Pencil className="h-3 w-3 mr-1" />
                          <span>Edit</span>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleUpdateCashier(c.id, { isActive: !isActive })}
                          className={`h-7 px-2 text-xs ${
                            isActive
                              ? "text-amber-700 hover:bg-amber-50"
                              : "text-emerald-700 hover:bg-emerald-50"
                          }`}
                          title={isActive ? "Nonaktifkan sementara" : "Aktifkan kembali"}
                        >
                          <Power className="h-3 w-3 mr-1" />
                          <span>{isActive ? "Nonaktifkan" : "Aktifkan"}</span>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteCashier(c.id, c.name)}
                          className="text-rose-600 hover:bg-rose-50 h-7 px-2 text-xs"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
