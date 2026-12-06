"use client";

import React, { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/shared/forms/CurrencyInput";
import { SearchableSelect } from "@/components/shared/forms/SearchableSelect";
import { Product, Category, ProductVariant, ProductModifier, WholesaleTier } from "@/types";
import { formatRupiah } from "@/lib/utils";
import { toast } from "sonner";
import { compressImage } from "@/lib/imageCompressor";
import { storage } from "@/lib/firebase";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { Upload, X, Loader2, Image as ImageIcon, Plus, Trash2, ChevronDown, ChevronUp } from "lucide-react";

const safeNumber = (minVal: number, msg: string) =>
  z.preprocess(
    (val) => {
      if (val === "" || val === null || val === undefined) return 0;
      const num = Number(val);
      return Number.isNaN(num) ? 0 : num;
    },
    z.number().min(minVal, msg)
  );

const productSchema = z
  .object({
    name: z.string().min(1, "Nama produk wajib diisi"),
    sku: z.string().optional(),
    barcode: z.string().optional(),
    categoryId: z.string().min(1, "Kategori wajib dipilih"),
    costPrice: safeNumber(0, "Harga modal minimal 0"),
    sellingPrice: safeNumber(0, "Harga jual minimal 0"),
    stock: safeNumber(0, "Stok minimal 0"),
    minStockAlert: safeNumber(0, "Peringatan stok minimal 0"),
    unit: z.string().min(1, "Satuan wajib diisi (contoh: Pcs, Cup)"),
    description: z.string().optional(),
    imageUrl: z.string().optional(),
    isAvailable: z.boolean().default(true),
  })
  .refine((data) => data.sellingPrice >= data.costPrice, {
    message: "Harga Jual tidak boleh lebih kecil dari Harga Modal",
    path: ["sellingPrice"],
  });

export type ProductFormValues = z.infer<typeof productSchema> & {
  variants?: ProductVariant[];
  modifiers?: ProductModifier[];
  wholesaleTiers?: WholesaleTier[];
};

interface ProductFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  categories: Category[];
  initialData?: Product | null;
  onSave: (data: ProductFormValues) => Promise<void>;
  activeUid: string;
}

export function ProductFormDialog({
  isOpen,
  onClose,
  categories,
  initialData,
  onSave,
  activeUid,
}: ProductFormDialogProps) {
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [showAdvancedPricing, setShowAdvancedPricing] = useState(false);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [modifiers, setModifiers] = useState<ProductModifier[]>([]);
  const [wholesaleTiers, setWholesaleTiers] = useState<WholesaleTier[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema) as any,
    defaultValues: {
      name: "",
      sku: "",
      barcode: "",
      categoryId: "",
      costPrice: 0,
      sellingPrice: 0,
      stock: 0,
      minStockAlert: 5,
      unit: "Pcs",
      description: "",
      imageUrl: "",
      isAvailable: true,
    },
  });

  useEffect(() => {
    if (isOpen && initialData) {
      // Jika produk lama (misal hasil HPP) belum punya categoryId, cocokkan dari categoryName atau kategori pertama
      let resolvedCatId = initialData.categoryId || "";
      if (!resolvedCatId && categories.length > 0) {
        const matched = categories.find(
          (c) => c.name.toLowerCase() === (initialData.categoryName || "").toLowerCase()
        );
        resolvedCatId = matched?.id || categories[0]?.id || "";
      }
      reset({
        name: initialData.name,
        sku: initialData.sku || "",
        barcode: initialData.barcode || "",
        categoryId: resolvedCatId,
        costPrice: initialData.costPrice || 0,
        sellingPrice: initialData.sellingPrice || 0,
        stock: initialData.stock || 0,
        minStockAlert: initialData.minStockAlert || 5,
        unit: initialData.unit || "Pcs",
        description: initialData.description || "",
        imageUrl: initialData.imageUrl || "",
        isAvailable: initialData.isAvailable ?? true,
      });
      setVariants(initialData.variants || []);
      setModifiers(initialData.modifiers || []);
      setWholesaleTiers(initialData.wholesaleTiers || []);
      setShowAdvancedPricing(
        Boolean(
          (initialData.variants && initialData.variants.length > 0) ||
            (initialData.modifiers && initialData.modifiers.length > 0) ||
            (initialData.wholesaleTiers && initialData.wholesaleTiers.length > 0)
        )
      );
    } else if (isOpen) {
      reset({
        name: "",
        sku: "",
        barcode: "",
        categoryId: categories[0]?.id || "",
        costPrice: 0,
        sellingPrice: 0,
        stock: 10,
        minStockAlert: 5,
        unit: "Pcs",
        description: "",
        imageUrl: "",
        isAvailable: true,
      });
      setVariants([]);
      setModifiers([]);
      setWholesaleTiers([]);
      setShowAdvancedPricing(false);
    }
  }, [isOpen, initialData, reset, categories]);

  const imageUrl = watch("imageUrl");
  const watchedCost = Number(watch("costPrice")) || 0;
  const watchedSelling = Number(watch("sellingPrice")) || 0;
  const profitPerUnit = watchedSelling - watchedCost;
  const marginPct =
    watchedSelling > 0 ? Math.round((profitPerUnit / watchedSelling) * 100) : 0;

  const onSubmit = async (data: ProductFormValues) => {
    try {
      const cleanVariants = variants.filter((v) => v.name.trim() && v.sellingPrice >= 0);
      const cleanModifiers = modifiers.filter((m) => m.name.trim() && m.price >= 0);
      const cleanWholesale = wholesaleTiers.filter((w) => w.minQty >= 2 && w.price > 0);
      await onSave({
        ...data,
        variants: cleanVariants,
        modifiers: cleanModifiers,
        wholesaleTiers: cleanWholesale,
      });
      onClose();
    } catch (err: any) {
      console.error("Error saving product:", err);
      toast.error("Gagal menyimpan produk: " + (err?.message || "Terjadi kesalahan sistem"));
    }
  };

  const onInvalid = (formErrors: Record<string, any>) => {
    const firstErr = Object.values(formErrors).find((e) => e?.message);
    if (firstErr?.message) {
      toast.error(`Periksa input form: ${firstErr.message}`);
    } else {
      toast.error("Mohon lengkapi semua kolom wajib dengan benar.");
    }
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeUid) return;

    try {
      setIsUploadingImage(true);
      toast.loading("Mengompresi gambar produk...", { id: "compress-img" });

      const compressed = await compressImage(file, {
        maxWidth: 600,
        maxHeight: 600,
        quality: 0.8,
        mimeType: "image/webp",
      });

      toast.loading("Mengunggah foto produk...", { id: "compress-img" });

      try {
        const storageRef = ref(
          storage,
          `users/${activeUid}/products/prod_${Date.now()}.webp`
        );
        const snap = await uploadBytes(storageRef, compressed.file);
        const downloadUrl = await getDownloadURL(snap.ref);
        setValue("imageUrl", downloadUrl);
        toast.success(
          `Foto berhasil dikompresi dan diunggah!`,
          { id: "compress-img" }
        );
      } catch (storageErr) {
        console.warn("Storage upload fallback to base64", storageErr);
        const reader = new FileReader();
        reader.onload = (event) => {
          const base64 = event.target?.result as string;
          setValue("imageUrl", base64);
          toast.success(`Foto berhasil disimpan (Mode Offline)!`, { id: "compress-img" });
        };
        reader.readAsDataURL(compressed.file);
      }
    } catch (err: any) {
      toast.error("Gagal mengunggah foto: " + (err?.message || "Error"), {
        id: "compress-img",
      });
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const categoryOptions = categories.map((c) => ({ value: c.id, label: c.name }));

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-xl bg-white border-slate-200 p-0 gap-0 overflow-hidden flex flex-col max-h-[calc(100dvh-1.25rem)] sm:max-h-[90dvh]">
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-slate-100 shrink-0">
          <DialogTitle>{initialData ? "Edit Produk" : "Tambah Produk Baru"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 space-y-4">
          {/* FOTO PRODUK */}
          <div className="flex justify-center mb-6">
            <div className="relative group">
              <div
                className={`w-28 h-28 sm:w-32 sm:h-32 rounded-3xl border-2 border-dashed flex flex-col items-center justify-center overflow-hidden transition-all bg-slate-50 ${
                  imageUrl ? "border-emerald-500" : "border-slate-300 hover:border-emerald-400"
                }`}
              >
                {isUploadingImage ? (
                  <div className="flex flex-col items-center text-emerald-600">
                    <Loader2 className="h-6 w-6 animate-spin mb-2" />
                    <span className="text-[10px] font-bold">Mengunggah...</span>
                  </div>
                ) : imageUrl ? (
                  <div className="w-full h-full relative">
                    <img src={imageUrl} alt="Preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setValue("imageUrl", "")}
                      aria-label="Hapus foto produk"
                      className="touch-press absolute top-1.5 right-1.5 bg-rose-500/95 text-white rounded-full p-1.5 shadow-md opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div
                    className="flex flex-col items-center text-slate-400 cursor-pointer w-full h-full justify-center"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <ImageIcon className="h-8 w-8 mb-1" />
                    <span className="text-[10px] font-semibold">Upload Foto</span>
                  </div>
                )}
              </div>
              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                className="hidden"
                onChange={handleImageFileChange}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-semibold text-slate-700">Nama Produk *</label>
              <Input {...register("name")} placeholder="Contoh: Kopi Gula Aren" className="h-10 text-sm bg-slate-50" />
              {errors.name && <p className="text-[10px] text-rose-500">{errors.name.message}</p>}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">SKU / Kode (Opsional)</label>
              <Input {...register("sku")} placeholder="Contoh: KOP-01" className="h-10 text-sm bg-slate-50" />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Barcode (Opsional)</label>
              <Input {...register("barcode")} placeholder="Contoh: 8991234567890" className="h-10 text-sm bg-slate-50" />
            </div>
            
            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-semibold text-slate-700">Kategori *</label>
              <SearchableSelect
                options={categoryOptions}
                value={watch("categoryId")}
                onChange={(val) => setValue("categoryId", val, { shouldValidate: true })}
                placeholder="Pilih Kategori..."
              />
              {errors.categoryId && <p className="text-[10px] text-rose-500">{errors.categoryId.message}</p>}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Harga Modal (HPP)</label>
              <CurrencyInput
                value={watch("costPrice")}
                onChange={(val) => setValue("costPrice", val, { shouldValidate: true })}
                placeholder="Rp 0"
              />
              {errors.costPrice && <p className="text-[10px] text-rose-500">{errors.costPrice.message}</p>}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Harga Jual *</label>
              <CurrencyInput
                value={watch("sellingPrice")}
                onChange={(val) => setValue("sellingPrice", val, { shouldValidate: true })}
                placeholder="Rp 0"
              />
              {errors.sellingPrice && <p className="text-[10px] text-rose-500">{errors.sellingPrice.message}</p>}
            </div>

            {/* Live Estimasi Laba & Margin */}
            {(watchedCost > 0 || watchedSelling > 0) && (
              <div
                className={`md:col-span-2 rounded-xl px-3.5 py-2.5 border flex items-center justify-between text-xs ${
                  profitPerUnit < 0
                    ? "bg-rose-50 border-rose-200 text-rose-800"
                    : "bg-emerald-50/70 border-emerald-200 text-emerald-900"
                }`}
              >
                <span className="font-semibold">
                  {profitPerUnit < 0 ? "⚠️ Harga jual di bawah modal" : "Estimasi Laba per Unit"}
                </span>
                <span className="font-black">
                  {formatRupiah(profitPerUnit)}{" "}
                  <span className="text-[11px] font-bold opacity-80">
                    ({marginPct >= 0 ? `+${marginPct}%` : `${marginPct}%`})
                  </span>
                </span>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Stok Saat Ini</label>
              <Input type="number" min="0" {...register("stock")} className="h-10 text-sm bg-slate-50" />
              {errors.stock && <p className="text-[10px] text-rose-500">{errors.stock.message}</p>}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Batas Peringatan Stok</label>
              <Input type="number" min="0" {...register("minStockAlert")} className="h-10 text-sm bg-slate-50" />
              {errors.minStockAlert && <p className="text-[10px] text-rose-500">{errors.minStockAlert.message}</p>}
            </div>

            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-semibold text-slate-700">Satuan (Pcs, Cup, Kg, dll) *</label>
              <Input {...register("unit")} placeholder="Contoh: Cup" className="h-10 text-sm bg-slate-50" />
              {errors.unit && <p className="text-[10px] text-rose-500">{errors.unit.message}</p>}
            </div>
            
            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-semibold text-slate-700">Deskripsi (Opsional)</label>
              <Input {...register("description")} placeholder="Deskripsi singkat produk" className="h-10 text-sm bg-slate-50" />
            </div>

            {/* Accordion: Varian, Topping & Harga Grosir */}
            <div className="md:col-span-2 rounded-2xl border border-slate-200 bg-slate-50/70 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowAdvancedPricing((v) => !v)}
                className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-extrabold text-slate-800 hover:bg-slate-100/70"
              >
                <span>
                  Varian, Topping / Add-on & Harga Grosir ({variants.length + modifiers.length + wholesaleTiers.length})
                </span>
                {showAdvancedPricing ? (
                  <ChevronUp className="h-4 w-4 text-slate-500" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-500" />
                )}
              </button>

              {showAdvancedPricing && (
                <div className="p-3.5 border-t border-slate-200 bg-white space-y-4 text-xs">
                  {/* Varian */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-700">Varian (Ukuran / Rasa)</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-[11px] gap-1"
                        onClick={() =>
                          setVariants((prev) => [
                            ...prev,
                            { id: `var_${Date.now()}`, name: "", sellingPrice: watchedSelling || 0 },
                          ])
                        }
                      >
                        <Plus className="h-3 w-3" /> Varian
                      </Button>
                    </div>
                    {variants.map((v, idx) => (
                      <div key={v.id} className="grid grid-cols-12 gap-1.5 items-center">
                        <Input
                          value={v.name}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x))
                            )
                          }
                          placeholder="Mis. Regular / Large"
                          className="col-span-6 h-8 text-xs"
                        />
                        <Input
                          type="number"
                          min={0}
                          value={v.sellingPrice || ""}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, sellingPrice: Number(e.target.value) || 0 } : x
                              )
                            )
                          }
                          placeholder="Harga Rp"
                          className="col-span-5 h-8 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                          className="col-span-1 flex justify-center text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Modifiers / Topping */}
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-700">Topping / Add-on Opsional</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-[11px] gap-1"
                        onClick={() =>
                          setModifiers((prev) => [
                            ...prev,
                            { id: `mod_${Date.now()}`, name: "", price: 3000 },
                          ])
                        }
                      >
                        <Plus className="h-3 w-3" /> Topping
                      </Button>
                    </div>
                    {modifiers.map((m, idx) => (
                      <div key={m.id} className="grid grid-cols-12 gap-1.5 items-center">
                        <Input
                          value={m.name}
                          onChange={(e) =>
                            setModifiers((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x))
                            )
                          }
                          placeholder="Mis. Extra Shot / Boba"
                          className="col-span-6 h-8 text-xs"
                        />
                        <Input
                          type="number"
                          min={0}
                          value={m.price || ""}
                          onChange={(e) =>
                            setModifiers((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, price: Number(e.target.value) || 0 } : x
                              )
                            )
                          }
                          placeholder="+Harga Rp"
                          className="col-span-5 h-8 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setModifiers((prev) => prev.filter((_, i) => i !== idx))}
                          className="col-span-1 flex justify-center text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Harga Grosir */}
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-700">Harga Grosir Bertingkat</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-[11px] gap-1"
                        onClick={() =>
                          setWholesaleTiers((prev) => [
                            ...prev,
                            { minQty: 6, price: Math.max(0, (watchedSelling || 0) - 1000) },
                          ])
                        }
                      >
                        <Plus className="h-3 w-3" /> Tier Grosir
                      </Button>
                    </div>
                    {wholesaleTiers.map((w, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <Input
                          type="number"
                          min={2}
                          value={w.minQty || ""}
                          onChange={(e) =>
                            setWholesaleTiers((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, minQty: Math.max(2, Number(e.target.value) || 2) } : x
                              )
                            )
                          }
                          placeholder="Min Qty"
                          className="col-span-5 h-8 text-xs"
                        />
                        <Input
                          type="number"
                          min={0}
                          value={w.price || ""}
                          onChange={(e) =>
                            setWholesaleTiers((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, price: Number(e.target.value) || 0 } : x
                              )
                            )
                          }
                          placeholder="Harga/unit Rp"
                          className="col-span-6 h-8 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setWholesaleTiers((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="col-span-1 flex justify-center text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
          </div>

          <DialogFooter className="px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-slate-100 bg-slate-50/70 shrink-0">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Batal
            </Button>
            <Button type="submit" disabled={isSubmitting || isUploadingImage} className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                "Simpan Produk"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
