"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageHeader } from "@/components/common/PageHeader";
import { FeatureGate } from "@/components/common/FeatureGate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/shared/forms/CurrencyInput";
import { useAuth } from "@/context/AuthContext";
import { useCartStore } from "@/store/useCartStore";
import { createLaundryOrder } from "@/services/firestore";
import { Scale, ShoppingCart, Loader2 } from "lucide-react";
import { formatRupiah } from "@/lib/utils";
import { toast } from "sonner";

export default function WeightPricingPage() {
  const router = useRouter();
  const { user, storeOwnerUid } = useAuth();
  const activeUid = storeOwnerUid || user?.uid;
  const { addToCart } = useCartStore();

  const [customerName, setCustomerName] = useState("");
  const [weightKg, setWeightKg] = useState<number>(1);
  const [pricePerKg, setPricePerKg] = useState<number>(6000);
  const [serviceType, setServiceType] = useState<"Reguler" | "Express">("Reguler");
  const [isProcessing, setIsProcessing] = useState(false);

  const expressMultiplier = 1.5;
  const finalPrice = serviceType === "Express" ? Math.round(pricePerKg * expressMultiplier) : pricePerKg;
  const total = Math.round(weightKg * finalPrice);

  const handleProceedToPos = async () => {
    if (weightKg <= 0 || total <= 0) {
      toast.error("Berat dan total tagihan harus lebih dari 0.");
      return;
    }

    try {
      setIsProcessing(true);
      const orderNumber = `LDR-${Date.now().toString().slice(-5)}`;

      // Simpan juga ke antrean laundry jika owner/kasir mengisi nama pelanggan
      if (activeUid) {
        const estDays = serviceType === "Express" ? 1 : 3;
        const estimatedDoneAt = new Date(Date.now() + estDays * 86400000).toISOString();
        await createLaundryOrder(activeUid, {
          orderNumber,
          customerName: customerName.trim() || "Pelanggan Walk-in",
          serviceType: "kiloan",
          weightKg,
          pricePerKgOrItem: finalPrice,
          totalAmount: total,
          status: "pending",
          notes: `Layanan ${serviceType} (${weightKg} Kg)`,
          estimatedDoneAt,
        });
      }

      // Masukkan ke keranjang POS untuk pembayaran langsung
      addToCart(
        {
          id: `laundry_${orderNumber}`,
          name: `Laundry ${serviceType} (${weightKg} Kg)`,
          costPrice: 0,
          sellingPrice: total,
          stock: 999,
          minStockAlert: 0,
          unit: "Order",
          categoryName: "Laundry Kiloan",
          isAvailable: true,
        },
        1,
        customerName.trim() ? `Pelanggan: ${customerName.trim()} (#${orderNumber})` : `Nota #${orderNumber}`
      );

      toast.success(`Order ${orderNumber} masuk ke antrean & keranjang POS!`);
      router.push("/pos");
    } catch (err: any) {
      toast.error("Gagal memproses order laundry: " + (err?.message || "Error"));
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <DashboardLayout>
      <FeatureGate
        requiredTier="pro"
        requiredIndustry={["laundry"]}
        featureName="Timbangan & Kalkulator Harga Laundry"
        description="Fitur timbangan digital otomatis dan kalkulasi harga layanan per kilo (Reguler/Express)."
      >
        <div className="space-y-4 sm:space-y-6 max-w-2xl mx-auto pb-12">
          <PageHeader
            title="Kalkulator Timbangan Kiloan"
            description="Hitung otomatis harga laundry berdasarkan berat timbangan."
          />

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Nama Pelanggan (Opsional)</label>
                <Input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Contoh: Pak Budi"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Tarif Reguler per Kg</label>
                <CurrencyInput value={pricePerKg} onChange={setPricePerKg} />
              </div>
            </div>

            {/* Input Berat */}
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Scale className="w-4 h-4 text-emerald-600" />
                Berat Pakaian (Kg)
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={weightKg}
                  onChange={(e) => setWeightKg(parseFloat(e.target.value) || 0)}
                  className="flex-1 h-14 text-center text-3xl font-black text-slate-900 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
                <span className="text-xl font-bold text-slate-400 w-12">Kg</span>
              </div>
            </div>

            {/* Pilihan Layanan */}
            <div className="grid grid-cols-2 gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setServiceType("Reguler")}
                className={`h-14 flex flex-col justify-center gap-0 border-2 ${
                  serviceType === "Reguler"
                    ? "border-emerald-600 bg-slate-50 text-slate-900"
                    : "border-slate-200 text-slate-500"
                }`}
              >
                <span className="font-black text-sm">Reguler (3 Hari)</span>
                <span className="text-[11px]">{formatRupiah(pricePerKg)}/Kg</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setServiceType("Express")}
                className={`h-14 flex flex-col justify-center gap-0 border-2 ${
                  serviceType === "Express"
                    ? "border-amber-500 bg-amber-50 text-amber-900"
                    : "border-slate-200 text-slate-500"
                }`}
              >
                <span className="font-black text-sm text-amber-600">Express (1 Hari)</span>
                <span className="text-[11px]">{formatRupiah(Math.round(pricePerKg * expressMultiplier))}/Kg</span>
              </Button>
            </div>

            {/* Rekap Total */}
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
              <div className="flex justify-between items-center mb-2">
                <span className="text-slate-500 text-sm">Total Tagihan</span>
                <span className="font-black text-2xl text-slate-900">{formatRupiah(total)}</span>
              </div>
              <p className="text-xs text-slate-400 text-right">
                {weightKg} Kg × {formatRupiah(finalPrice)}
              </p>
            </div>

            <Button
              type="button"
              onClick={handleProceedToPos}
              disabled={isProcessing || total <= 0}
              className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm rounded-xl"
            >
              {isProcessing ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <ShoppingCart className="w-4 h-4 mr-2" />
              )}
              <span>Simpan ke Antrean & Lanjut ke Kasir (POS)</span>
            </Button>
          </div>
        </div>
      </FeatureGate>
    </DashboardLayout>
  );
}
