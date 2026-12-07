"use client";

import React from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Store, Clock, RefreshCw } from "lucide-react";

interface ProfileTabProps {
  formData: any;
  setFormData: React.Dispatch<React.SetStateAction<any>>;
}

export function ProfileTab({ formData, setFormData }: ProfileTabProps) {
  return (
    <div className="animate-in fade-in duration-200 space-y-5">
      <Card>
        <CardHeader className="pb-4 border-b border-slate-100">
          <CardTitle className="text-sm sm:text-base flex items-center gap-2">
            <Store className="h-4 w-4 text-emerald-600" />
            <span>Identitas Toko / Usaha</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Informasi ini akan tercetak di bagian atas struk kasir, faktur penjualan, dan katalog online.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 pt-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Nama Toko / Usaha <span className="text-rose-500">*</span>
              </label>
              <Input
                required
                value={formData.shopName}
                onChange={(e) =>
                  setFormData({ ...formData, shopName: e.target.value })
                }
                placeholder="Contoh: Toko Berkah Sejahtera"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Nama Pemilik / Kasir Utama
              </label>
              <Input
                value={formData.ownerName}
                onChange={(e) =>
                  setFormData({ ...formData, ownerName: e.target.value })
                }
                placeholder="Nama Anda"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Nomor WhatsApp / HP Toko
              </label>
              <Input
                value={formData.phoneNumber}
                onChange={(e) =>
                  setFormData({ ...formData, phoneNumber: e.target.value })
                }
                placeholder="081234567890"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Alamat Lengkap Toko
              </label>
              <Input
                value={formData.address}
                onChange={(e) =>
                  setFormData({ ...formData, address: e.target.value })
                }
                placeholder="Jl. Mawar No. 12, Jakarta"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-slate-700 flex items-center gap-1.5 mb-1">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              <span>Jam Operasional Toko (Opsional)</span>
            </label>
            <Input
              value={formData.operatingHours || ""}
              onChange={(e) =>
                setFormData({ ...formData, operatingHours: e.target.value })
              }
              placeholder="Contoh: Setiap Hari, 08.00 – 22.00 WIB"
            />
          </div>
        </CardContent>
      </Card>

      <Card className="border-slate-200/80 bg-slate-50/50">
        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div>
            <p className="font-extrabold text-slate-900">Ingin Mengubah Jenis Usaha / Modul Industri?</p>
            <p className="text-[11px] text-slate-500">
              Beralih antara Kuliner, Coffee Shop, Retail, Salon, Laundry, atau Universal melalui Wizard Setup Awal.
            </p>
          </div>
          <Link href="/onboarding?edit=true" className="shrink-0">
            <Button type="button" variant="outline" size="sm" className="bg-white font-bold text-xs gap-1.5">
              <RefreshCw className="h-3.5 w-3.5 text-emerald-600" />
              <span>Ganti Jenis Usaha</span>
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
