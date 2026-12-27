"use client";

import React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  BellRing,
  Bluetooth,
  ClipboardList,
  Plus,
  QrCode,
  Search,
  Wallet,
  X,
} from "lucide-react";
import {
  CashierShift,
  Category,
  IncomingOrder,
  IndustryPack,
  OpenBill,
  Product,
} from "@/types";
import { BluetoothPrinterState } from "@/lib/bluetoothPrinter";

interface PosCatalogHeaderProps {
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  onSearchKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  btPrinterState: BluetoothPrinterState;
  onOpenPrinter: () => void;
  activeShift: CashierShift | null;
  onOpenShiftDrawer: () => void;
  openBills: OpenBill[];
  onOpenBills: () => void;
  activeIndustry: IndustryPack;
  incomingOrders: IncomingOrder[];
  onOpenOrders: () => void;
  products: Product[];
  categories: Category[];
  selectedCategory: string;
  setSelectedCategory: (catId: string) => void;
  hideOutOfStock: boolean;
  setHideOutOfStock: (hide: boolean) => void;
}

export function PosCatalogHeader({
  searchInputRef,
  searchQuery,
  setSearchQuery,
  onSearchKeyDown,
  btPrinterState,
  onOpenPrinter,
  activeShift,
  onOpenShiftDrawer,
  openBills,
  onOpenBills,
  activeIndustry,
  incomingOrders,
  onOpenOrders,
  products,
  categories,
  selectedCategory,
  setSelectedCategory,
  hideOutOfStock,
  setHideOutOfStock,
}: PosCatalogHeaderProps) {
  const pendingOrdersCount = incomingOrders.filter((o) => o.status === "PENDING").length;

  return (
    <div className="space-y-2 pb-2.5 border-b border-slate-100 shrink-0">
      {/* Row 1: Search / Barcode + Quick Add Product */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={onSearchKeyDown}
            placeholder="Cari menu, produk, atau scan barcode..."
            className="pl-9 pr-8 h-10 bg-slate-50/90 border-slate-200/80 focus:bg-white text-xs sm:text-[13px] rounded-xl"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <Link href="/products" className="shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="touch-press h-10 px-3 gap-1.5 rounded-xl text-xs font-bold border-slate-200 bg-white hover:bg-slate-50"
            title="Kelola / Tambah Produk"
          >
            <Plus className="h-4 w-4 text-emerald-600" />
            <span className="hidden sm:inline">Produk</span>
          </Button>
        </Link>
      </div>

      {/* Row 2: Action Pill Strip Horizontal */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={onOpenPrinter}
          className={`touch-press inline-flex items-center gap-1.5 h-8 px-2.5 rounded-xl border text-[11px] font-bold shrink-0 transition-colors cursor-pointer ${
            btPrinterState.status === "connected" || btPrinterState.status === "printing"
              ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
              : btPrinterState.lastKnownName
              ? "border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
          title="Atur Printer Struk Bluetooth"
        >
          <span className="relative flex items-center">
            <Bluetooth className="h-3.5 w-3.5" />
            <span
              className={`absolute -top-0.5 -right-0.5 h-1.5 w-1.5 rounded-full ring-2 ring-white ${
                btPrinterState.status === "connected" || btPrinterState.status === "printing"
                  ? "bg-emerald-500"
                  : btPrinterState.lastKnownName
                  ? "bg-amber-400"
                  : "bg-slate-300"
              }`}
            />
          </span>
          <span className="max-w-[88px] truncate">
            {btPrinterState.status === "connected"
              ? btPrinterState.deviceName || "BT Siap"
              : btPrinterState.lastKnownName
              ? "BT Siaga"
              : "Printer"}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenShiftDrawer}
          className={`touch-press inline-flex items-center gap-1.5 h-8 px-2.5 rounded-xl border text-[11px] font-bold shrink-0 transition-colors cursor-pointer ${
            activeShift
              ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
              : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
          }`}
          title="Buka / Tutup Laci Shift"
        >
          <Wallet className="h-3.5 w-3.5" />
          <span>{activeShift ? "Shift Aktif" : "Buka Shift"}</span>
        </button>

        <button
          type="button"
          onClick={onOpenBills}
          className="touch-press inline-flex items-center gap-1.5 h-8 px-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[11px] font-bold shrink-0 transition-colors cursor-pointer"
          title="Open Bill & Split Bill"
        >
          <ClipboardList className="h-3.5 w-3.5 text-emerald-600" />
          <span>Open Bill</span>
          {openBills.length > 0 && (
            <span className="bg-emerald-600 text-white text-[11px] px-1.5 py-0.2 rounded-full font-black">
              {openBills.length}
            </span>
          )}
        </button>

        {(activeIndustry === "fnb" ||
          activeIndustry === "coffeeshop" ||
          activeIndustry === "universal") && (
          <Link
            href="/tables"
            className="touch-press inline-flex items-center gap-1.5 h-8 px-2.5 rounded-xl border border-emerald-200 bg-emerald-50/80 text-emerald-800 hover:bg-emerald-100 text-[11px] font-bold shrink-0 transition-colors cursor-pointer"
            title="Manajemen Meja & QR Menu"
          >
            <QrCode className="h-3.5 w-3.5 text-emerald-700" />
            <span>Meja &amp; QR</span>
          </Link>
        )}

        <button
          type="button"
          onClick={onOpenOrders}
          className={`touch-press inline-flex items-center gap-1.5 h-8 px-2.5 rounded-xl border text-[11px] font-bold shrink-0 transition-all cursor-pointer ${
            pendingOrdersCount > 0
              ? "border-emerald-600 bg-emerald-600 text-white shadow-sm animate-pulse"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <BellRing className="h-3.5 w-3.5" />
          <span>Pesanan</span>
          {pendingOrdersCount > 0 && (
            <span className="bg-rose-500 text-white text-[11px] px-1.5 py-0.2 rounded-full font-black">
              {pendingOrdersCount}
            </span>
          )}
        </button>
      </div>

      {/* Category Filter Pills */}
      <div className="pill-nav">
        <button
          type="button"
          onClick={() => setSelectedCategory("all")}
          className={`pill-nav-item touch-press ${
            selectedCategory === "all"
              ? "bg-slate-900 text-white shadow-xs"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          Semua ({products.length})
        </button>
        {categories.map((cat) => {
          const count = products.filter((p) => p.categoryId === cat.id).length;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`pill-nav-item touch-press ${
                selectedCategory === cat.id
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {cat.name} ({count})
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setHideOutOfStock(!hideOutOfStock)}
          className={`pill-nav-item touch-press transition-all shrink-0 ${
            hideOutOfStock
              ? "bg-amber-600 text-white shadow-xs font-bold"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          {hideOutOfStock ? "✓ Sembunyikan Habis" : "Filter Habis"}
        </button>
      </div>
    </div>
  );
}
