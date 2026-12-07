"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Category, Product } from "@/types";
import { getCategories, getProducts, updateProduct } from "@/services/firestore";
import { formatRupiah } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Search,
  Package,
  CheckCircle2,
  Ban,
  Palette,
  Plus,
  Loader2,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";

interface TableMenuManagerTabProps {
  activeUid: string;
}

export function TableMenuManagerTab({ activeUid }: TableMenuManagerTabProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [availabilityFilter, setAvailabilityFilter] = useState<"all" | "available" | "soldout">("all");
  const [togglingId, setTogglingId] = useState<string | null>(null);

  useEffect(() => {
    if (!activeUid) return;
    let active = true;
    setLoading(true);
    Promise.all([getProducts(activeUid), getCategories(activeUid)])
      .then(([prods, cats]) => {
        if (!active) return;
        setProducts(prods);
        setCategories(cats);
      })
      .catch(() => {
        if (active) toast.error("Gagal memuat daftar menu meja.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeUid]);

  const handleToggleAvailable = async (product: Product) => {
    const nextStatus = product.isAvailable === false;
    try {
      setTogglingId(product.id);
      await updateProduct(activeUid, product.id, { isAvailable: nextStatus });
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, isAvailable: nextStatus } : p))
      );
      toast.success(
        nextStatus
          ? `"${product.name}" kini TERSEDIA di Menu QR Meja.`
          : `"${product.name}" ditandai HABIS di Menu QR Meja.`
      );
    } catch {
      toast.error("Gagal memperbarui ketersediaan menu.");
    } finally {
      setTogglingId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchSearch = !q || p.name.toLowerCase().includes(q);
      const matchCat = selectedCategory === "all" || p.categoryId === selectedCategory;
      const isAvail = p.isAvailable !== false;
      const matchAvail =
        availabilityFilter === "all" ||
        (availabilityFilter === "available" && isAvail) ||
        (availabilityFilter === "soldout" && !isAvail);
      return matchSearch && matchCat && matchAvail;
    });
  }, [products, searchQuery, selectedCategory, availabilityFilter]);

  const availableCount = products.filter((p) => p.isAvailable !== false).length;
  const soldOutCount = products.length - availableCount;

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Header Controls & Pintasan Kustomisasi Menu */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <UtensilsCrossed className="h-4 w-4 text-emerald-600" />
              <span>Kontrol Menu Meja &amp; Self-Order ({availableCount} Aktif)</span>
            </h3>
            <p className="text-[11px] text-slate-500">
              Nyalakan/matikan ketersediaan menu dalam 1 klik. Perubahan langsung berlaku real-time saat pelanggan scan QR meja.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/settings?tab=branding">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8.5 text-xs font-bold gap-1.5 rounded-xl border-indigo-200 text-indigo-700 bg-indigo-50/50 hover:bg-indigo-100"
              >
                <Palette className="h-3.5 w-3.5" />
                <span>Desain &amp; Warna Menu</span>
              </Button>
            </Link>
            <Link href="/products">
              <Button
                type="button"
                size="sm"
                className="h-8.5 text-xs font-bold gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Kelola Produk</span>
              </Button>
            </Link>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama menu atau minuman..."
              className="pl-9 h-9.5 text-xs rounded-xl bg-slate-50 focus:bg-white"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {[
              { id: "all" as const, label: `Semua (${products.length})` },
              { id: "available" as const, label: `Tersedia (${availableCount})` },
              { id: "soldout" as const, label: `Habis (${soldOutCount})` },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setAvailabilityFilter(f.id)}
                className={`touch-press h-9 px-3 rounded-xl text-[11px] font-bold border whitespace-nowrap cursor-pointer ${
                  availabilityFilter === f.id
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {categories.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap cursor-pointer ${
                selectedCategory === "all"
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
              }`}
            >
              Semua Kategori
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap cursor-pointer ${
                  selectedCategory === cat.id
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Menu Grid */}
      {loading ? (
        <div className="p-12 flex justify-center items-center gap-2 text-slate-400 text-xs">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
          <span>Memuat daftar menu...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center space-y-2">
          <Package className="h-10 w-10 text-slate-300 mx-auto" />
          <p className="text-xs font-bold text-slate-700">Tidak ada menu yang cocok.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {filtered.map((p) => {
            const isAvail = p.isAvailable !== false;
            const busy = togglingId === p.id;
            return (
              <div
                key={p.id}
                className={`rounded-2xl border p-3 flex items-center justify-between gap-3 transition-all ${
                  isAvail
                    ? "border-slate-200/80 bg-white shadow-2xs"
                    : "border-rose-200/80 bg-rose-50/40"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {p.imageUrl ? (
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      className={`h-11 w-11 rounded-xl object-cover border border-slate-100 shrink-0 ${
                        !isAvail ? "grayscale opacity-60" : ""
                      }`}
                    />
                  ) : (
                    <div className="h-11 w-11 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                      <Package className="h-5 w-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h4 className="text-xs font-extrabold text-slate-900 truncate">{p.name}</h4>
                    <p className="text-xs font-black text-emerald-700">
                      {formatRupiah(p.sellingPrice)}
                    </p>
                    <p className="text-[10px] text-slate-400">Stok: {p.stock}</p>
                  </div>
                </div>

                <Button
                  type="button"
                  size="sm"
                  disabled={busy}
                  onClick={() => handleToggleAvailable(p)}
                  variant={isAvail ? "outline" : "default"}
                  className={`touch-press h-8 px-2.5 text-[11px] font-bold rounded-xl shrink-0 gap-1 ${
                    isAvail
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                      : "bg-rose-600 hover:bg-rose-700 text-white"
                  }`}
                >
                  {busy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : isAvail ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <Ban className="h-3.5 w-3.5" />
                  )}
                  <span>{isAvail ? "Aktif" : "Habis"}</span>
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
