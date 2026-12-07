"use client";

import React from "react";
import { Store, User, Phone, MapPin, Sparkles, ChevronRight, LogOut, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "next/link";

interface StepIdentityProps {
  ownerName: string;
  setOwnerName: (v: string) => void;
  phoneNumber: string;
  setPhoneNumber: (v: string) => void;
  shopName: string;
  setShopName: (v: string) => void;
  address: string;
  setAddress: (v: string) => void;
  tagline: string;
  setTagline: (v: string) => void;
  shopPlaceholder?: string;
  isAuthenticated: boolean;
  onSignOut: () => void;
  onNext: (e: React.FormEvent) => void;
}

export function StepIdentity({
  ownerName,
  setOwnerName,
  phoneNumber,
  setPhoneNumber,
  shopName,
  setShopName,
  address,
  setAddress,
  tagline,
  setTagline,
  shopPlaceholder = "Contoh: Kopi Senja Utama",
  isAuthenticated,
  onSignOut,
  onNext,
}: StepIdentityProps) {
  return (
    <form
      onSubmit={onNext}
      className="bg-white rounded-3xl p-5 sm:p-7 shadow-sm border border-slate-200/80 space-y-5 animate-in fade-in duration-200"
    >
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Store className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              Identitas Usaha & Pemilik
            </h2>
            <p className="text-[11px] text-slate-500">
              Informasi ini tampil otomatis pada header struk thermal, nota WA & menu QR.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-xs font-bold text-slate-700 block">
            Nama Usaha / Toko / Outlet <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <Store className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-600" />
            <Input
              required
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder={shopPlaceholder}
              className="pl-9 h-10 font-semibold"
              data-testid="onboarding-shop-name"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-bold text-slate-700 block">
            Nama Pemilik Usaha <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="Contoh: Budi Santoso"
              className="pl-9 h-10"
              data-testid="onboarding-owner-name"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-xs font-bold text-slate-700 block">
            Nomor WhatsApp / HP Aktif <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              required
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="081234567890"
              className="pl-9 h-10"
              data-testid="onboarding-phone"
            />
          </div>
          <p className="text-[10.5px] text-slate-400">
            Digunakan pada kontak struk & notifikasi WhatsApp pelanggan.
          </p>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-bold text-slate-700 block">
            Alamat Usaha / Outlet <span className="text-slate-400 font-normal">(Opsional)</span>
          </label>
          <div className="relative">
            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Contoh: Jl. Sudirman No. 18, Bandung"
              className="pl-9 h-10"
              data-testid="onboarding-address"
            />
          </div>
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-xs font-bold text-slate-700 block">
          Slogan / Tagline Usaha <span className="text-slate-400 font-normal">(Opsional)</span>
        </label>
        <div className="relative">
          <Sparkles className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-amber-500" />
          <Input
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="Contoh: Freshly Brewed Everyday • Harga Ramah Kantong"
            className="pl-9 h-10"
            data-testid="onboarding-tagline"
          />
        </div>
      </div>

      <div className="pt-4 flex flex-col-reverse sm:flex-row items-center justify-between gap-3 border-t border-slate-100">
        {isAuthenticated ? (
          <Button
            type="button"
            variant="ghost"
            className="text-slate-500 hover:text-slate-700 w-full sm:w-auto"
            onClick={onSignOut}
          >
            <LogOut className="h-4 w-4 mr-2" />
            Keluar Akun
          </Button>
        ) : (
          <Link href="/" className="w-full sm:w-auto">
            <Button
              type="button"
              variant="ghost"
              className="text-slate-500 hover:text-slate-700 w-full sm:w-auto"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Kembali ke Beranda
            </Button>
          </Link>
        )}

        <Button
          type="submit"
          size="lg"
          className="w-full sm:w-auto h-11 px-6 font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-md shadow-emerald-600/20"
          data-testid="onboarding-step1-next"
        >
          <span>Lanjut: Pilih Jenis Usaha</span>
          <ChevronRight className="h-4 w-4 ml-1.5" />
        </Button>
      </div>
    </form>
  );
}
