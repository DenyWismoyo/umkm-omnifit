import { create } from "zustand";
import { Product, CartItem } from "@/types";

export interface AddToCartOptions {
  quantity?: number;
  notes?: string;
  variantName?: string;
  unitPrice?: number;
  unitCost?: number;
  modifiers?: Array<{ name: string; price: number }>;
  stylistId?: string;
  stylistName?: string;
}

/**
 * Hitung harga satuan efektif dengan mempertimbangkan:
 * 1. Varian / harga dasar
 * 2. Harga grosir bertingkat (wholesaleTiers) berdasarkan quantity (jika tanpa varian custom)
 * 3. Total tambahan harga modifier / topping
 */
export function computeEffectiveUnitPrice(
  product: Product,
  quantity: number,
  options?: {
    basePrice?: number;
    variantName?: string;
    modifiers?: Array<{ name: string; price: number }>;
  }
): number {
  let base = options?.basePrice ?? product.sellingPrice;

  // Terapkan harga grosir bertingkat jika produk memilikinya & tidak sedang memakai varian custom
  if (!options?.variantName && product.wholesaleTiers && product.wholesaleTiers.length > 0) {
    const sorted = [...product.wholesaleTiers].sort((a, b) => b.minQty - a.minQty);
    const matchedTier = sorted.find((t) => quantity >= t.minQty && t.price > 0);
    if (matchedTier) {
      base = matchedTier.price;
    }
  }

  const modSum = (options?.modifiers || []).reduce((acc, m) => acc + (Number(m.price) || 0), 0);
  return Math.max(0, base + modSum);
}

export function buildCartItemKey(
  productId: string,
  variantName?: string,
  modifiers?: Array<{ name: string; price: number }>
): string {
  const modKey = (modifiers || [])
    .map((m) => m.name)
    .sort()
    .join("+");
  return `${productId}__${variantName || ""}__${modKey}`;
}

interface CartState {
  items: CartItem[];
  globalDiscount: number; // absolute amount
  taxPercentage: number;

  // Actions
  addToCart: (
    product: Product,
    quantityOrOptions?: number | AddToCartOptions,
    notes?: string
  ) => void;
  removeFromCart: (itemKeyOrProductId: string) => void;
  updateQuantity: (itemKeyOrProductId: string, delta: number) => void;
  updateItemDiscount: (itemKeyOrProductId: string, discount: number) => void;
  setGlobalDiscount: (discount: number) => void;
  setTaxPercentage: (tax: number) => void;
  setItems: (items: CartItem[]) => void;
  clearCart: () => void;
}

export const useCartStore = create<CartState>((set) => ({
  items: [],
  globalDiscount: 0,
  taxPercentage: 0,

  addToCart: (product, quantityOrOptions = 1, legacyNotes = "") =>
    set((state) => {
      const opts: AddToCartOptions =
        typeof quantityOrOptions === "number"
          ? { quantity: quantityOrOptions, notes: legacyNotes }
          : quantityOrOptions;

      const qtyToAdd = opts.quantity ?? 1;
      const key = buildCartItemKey(product.id, opts.variantName, opts.modifiers);

      const existingIndex = state.items.findIndex(
        (i) => (i.cartItemId || i.product.id) === key || (!opts.variantName && !(opts.modifiers?.length) && !i.variantName && !(i.modifiers?.length) && i.product.id === product.id)
      );

      if (existingIndex !== -1) {
        const item = state.items[existingIndex];
        const newQty = item.quantity + qtyToAdd;
        const effectiveUnit = computeEffectiveUnitPrice(item.product, newQty, {
          basePrice: opts.unitPrice ?? (item.variantName ? item.unitPrice : undefined),
          variantName: item.variantName,
          modifiers: item.modifiers,
        });
        const newItems = [...state.items];
        newItems[existingIndex] = {
          ...item,
          cartItemId: item.cartItemId || key,
          quantity: newQty,
          unitPrice: effectiveUnit,
          subtotal: Math.max(0, newQty * effectiveUnit - (item.discount || 0)),
          notes: item.notes || opts.notes || "",
        };
        return { items: newItems };
      }

      const effectiveUnit = computeEffectiveUnitPrice(product, qtyToAdd, {
        basePrice: opts.unitPrice,
        variantName: opts.variantName,
        modifiers: opts.modifiers,
      });

      const newItem: CartItem = {
        cartItemId: key,
        product,
        quantity: qtyToAdd,
        discount: 0,
        unitPrice: effectiveUnit,
        unitCost: opts.unitCost ?? product.costPrice ?? 0,
        subtotal: Math.max(0, qtyToAdd * effectiveUnit),
        notes: opts.notes || "",
        variantName: opts.variantName,
        modifiers: opts.modifiers,
        stylistId: opts.stylistId,
        stylistName: opts.stylistName,
      };

      return { items: [...state.items, newItem] };
    }),

  removeFromCart: (itemKeyOrProductId) =>
    set((state) => ({
      items: state.items.filter(
        (item) => (item.cartItemId || item.product.id) !== itemKeyOrProductId && item.product.id !== itemKeyOrProductId
      ),
    })),

  updateQuantity: (itemKeyOrProductId, delta) =>
    set((state) => ({
      items: state.items.map((item) => {
        const match =
          (item.cartItemId || item.product.id) === itemKeyOrProductId ||
          item.product.id === itemKeyOrProductId;
        if (!match) return item;

        const newQuantity = Math.max(1, item.quantity + delta);
        const modSum = (item.modifiers || []).reduce((acc, m) => acc + (Number(m.price) || 0), 0);
        const basePrice = item.variantName
          ? Math.max(0, (item.unitPrice ?? item.product.sellingPrice) - modSum)
          : undefined;
        const effectiveUnit = computeEffectiveUnitPrice(item.product, newQuantity, {
          basePrice,
          variantName: item.variantName,
          modifiers: item.modifiers,
        });

        return {
          ...item,
          quantity: newQuantity,
          unitPrice: effectiveUnit,
          subtotal: Math.max(0, newQuantity * effectiveUnit - (item.discount || 0)),
        };
      }),
    })),

  updateItemDiscount: (itemKeyOrProductId, discount) =>
    set((state) => ({
      items: state.items.map((item) => {
        const match =
          (item.cartItemId || item.product.id) === itemKeyOrProductId ||
          item.product.id === itemKeyOrProductId;
        if (!match) return item;
        const unit = item.unitPrice ?? item.product.sellingPrice;
        const safeDiscount = Math.max(0, Math.min(discount, unit * item.quantity));
        return {
          ...item,
          discount: safeDiscount,
          subtotal: Math.max(0, unit * item.quantity - safeDiscount),
        };
      }),
    })),

  setGlobalDiscount: (globalDiscount) => set({ globalDiscount }),
  setTaxPercentage: (taxPercentage) => set({ taxPercentage }),
  setItems: (items) => set({ items }),
  clearCart: () => set({ items: [], globalDiscount: 0 }),
}));
