"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAuth } from "@/context/AuthContext";
import { useCartStore } from "@/store/useCartStore";
import {
  getProducts,
  getCategories,
  getCustomers,
  createTransaction,
  deductRawMaterialsForTransaction,
  subscribeIncomingOrders,
  updateOrderStatus,
  getActiveShift,
  recordShiftSale,
  subscribeOpenBills,
  updateOpenBill,
  deleteOpenBill,
  getPromos,
  addLoyaltyStamp,
  subscribeStylists,
  recordStylistCommission,
} from "@/services/firestore";
import {
  Product,
  Category,
  Customer,
  CartItem,
  Transaction,
  IncomingOrder,
  CashierShift,
  OpenBill,
  PromoRule,
  Stylist,
} from "@/types";
import { formatRupiah } from "@/lib/utils";
import {
  calculateOrderTotals,
  getEffectivePosConfig,
  playPosBeep,
} from "@/lib/posConfig";
import {
  getEffectiveCustomerConfig,
  getTierBadgeClasses,
  resolveCustomerTier,
} from "@/lib/customerConfig";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  Receipt,
  ScanBarcode,
  Package,
  Layers,
  Sparkles,
  Percent,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  ChevronUp,
  X,
  BellRing,
  Wallet,
  ClipboardList,
  Tag,
  Bluetooth,
  UserPlus,
  Users,
  Crown,
  QrCode,
  MapPin,
} from "lucide-react";
import { CheckoutModal } from "@/components/pos/CheckoutModal";
import { ReceiptModal } from "@/components/pos/ReceiptModal";
import { PrinterQuickModal } from "@/components/pos/PrinterQuickModal";
import { CustomerPickerModal } from "@/components/pos/CustomerPickerModal";
import { IncomingOrdersModal } from "@/components/pos/IncomingOrdersModal";
import {
  BluetoothPrinterState,
  getBluetoothPrinterState,
  subscribeBluetoothPrinterState,
} from "@/lib/bluetoothPrinter";
import { CashDrawerModal } from "@/components/pos/CashDrawerModal";
import { OpenBillsModal } from "@/components/pos/OpenBillsModal";
import { ProductVariantPickerModal } from "@/components/pos/ProductVariantPickerModal";
import { PromoManagerModal } from "@/components/pos/PromoManagerModal";
import { useOverlayBackGuard } from "@/hooks/useOverlayBackGuard";
import { toast } from "sonner";
import Link from "next/link";

export default function PosPage() {
  const { user, storeOwnerUid, shopProfile, activeCashier, activeRole, activeIndustry } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [stylists, setStylists] = useState<Stylist[]>([]);
  const [promos, setPromos] = useState<PromoRule[]>([]);
  const [activeShift, setActiveShift] = useState<CashierShift | null>(null);
  const [openBills, setOpenBills] = useState<OpenBill[]>([]);
  const [activeOpenBillId, setActiveOpenBillId] = useState<string | null>(null);
  const [appliedPromo, setAppliedPromo] = useState<PromoRule | null>(null);
  const [loading, setLoading] = useState(true);

  const activeUid = storeOwnerUid || user?.uid;

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [hideOutOfStock, setHideOutOfStock] = useState<boolean>(false);

  // Cart state from Zustand
  const { 
    items: cart, 
    globalDiscount: cartDiscount, 
    setGlobalDiscount: setCartDiscount,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    setItems: setZustandItems
  } = useCartStore();
  
  const [showDiscountInput, setShowDiscountInput] = useState(false);
  const [mobileCartSheetOpen, setMobileCartSheetOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const cartSheetTouchStartYRef = useRef<number | null>(null);

  // Back / Swipe-Back + Lock Body Scroll + Escape untuk Mobile Cart Sheet
  useOverlayBackGuard(mobileCartSheetOpen, () => setMobileCartSheetOpen(false), {
    lockBodyScroll: true,
    closeOnEscape: true,
  });

  // Modals state
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [completedTransaction, setCompletedTransaction] = useState<Transaction | null>(null);
  const [receiptCustomerPhone, setReceiptCustomerPhone] = useState<string | undefined>(undefined);
  const [isCashDrawerOpen, setIsCashDrawerOpen] = useState(false);
  const [isPrinterModalOpen, setIsPrinterModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [isCustomerPickerOpen, setIsCustomerPickerOpen] = useState(false);
  const [btPrinterState, setBtPrinterState] = useState<BluetoothPrinterState>(() =>
    getBluetoothPrinterState()
  );
  const [isOpenBillsModalOpen, setIsOpenBillsModalOpen] = useState(false);

  useEffect(() => {
    return subscribeBluetoothPrinterState(setBtPrinterState);
  }, []);
  const [isPromoModalOpen, setIsPromoModalOpen] = useState(false);
  const [variantPickerProduct, setVariantPickerProduct] = useState<Product | null>(null);

  // Incoming Digital Orders Radar (Real-time 100% In-App)
  const [incomingOrders, setIncomingOrders] = useState<IncomingOrder[]>([]);
  const [isOrdersModalOpen, setIsOrdersModalOpen] = useState(false);
  const [activeProcessingOrder, setActiveProcessingOrder] = useState<IncomingOrder | null>(null);
  const [activeTableNumber, setActiveTableNumber] = useState<string | null>(null);
  const knownOrderIdsRef = useRef<Set<string>>(new Set());

  // Web Audio Chime Sound
  const playOrderChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12); // A5
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    } catch (e) {
      console.warn("Audio playback not permitted yet", e);
    }
  };

  // Subscribe to real-time incoming orders from QR Meja (tanpa infinite re-subscribe loop)
  useEffect(() => {
    if (!activeUid) return;

    const unsub = subscribeIncomingOrders(activeUid, (orders) => {
      setIncomingOrders(orders);

      // Check if there is any new PENDING order
      const pendingOrders = orders.filter((o) => o.status === "PENDING");
      let hasNewOrder = false;

      pendingOrders.forEach((o) => {
        if (!knownOrderIdsRef.current.has(o.id)) {
          hasNewOrder = true;
        }
      });

      if (hasNewOrder && knownOrderIdsRef.current.size > 0) {
        playOrderChime();
        const latest = pendingOrders[0];
        toast.info(
          `🔔 Pesanan Masuk! ${latest?.tableNumber || "Meja Baru"} (${latest?.customerName})`,
          {
            duration: 6000,
            action: {
              label: "Buka Radar",
              onClick: () => setIsOrdersModalOpen(true),
            },
          }
        );
      }

      knownOrderIdsRef.current = new Set(orders.map((o) => o.id));
    });

    return () => unsub();
  }, [activeUid]);

  // Auto load order, table shortcut, atau scanned barcode from URL query param (?loadOrder=... / ?table=... / ?scan=...)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const targetId = params.get("loadOrder");
    const targetTable = params.get("table")?.trim();
    const scannedBarcode = params.get("scan");

    if (targetTable) {
      setActiveTableNumber(targetTable);
      toast.info(`📍 Melayani ${targetTable} di kasir.`, { duration: 3000 });
      window.history.replaceState({}, "", "/pos");
    }

    if (targetId && incomingOrders.length > 0 && products.length > 0) {
      const targetOrder = incomingOrders.find((o) => o.id === targetId);
      if (targetOrder && activeProcessingOrder?.id !== targetOrder.id) {
        handleLoadOrderToCart(targetOrder);
        setIsCheckoutOpen(true);
        window.history.replaceState({}, "", "/pos");
      }
    } else if (scannedBarcode && products.length > 0) {
      const matched = products.find(
        (p) => p.barcode === scannedBarcode || p.sku === scannedBarcode
      );
      if (matched) {
        addToCart(matched);
        toast.success(`Barcode dipindai: "${matched.name}" ditambahkan ke keranjang.`);
      } else {
        toast.error(`Produk dengan barcode "${scannedBarcode}" tidak ditemukan.`);
      }
      window.history.replaceState({}, "", "/pos");
    }
  }, [incomingOrders, products, activeProcessingOrder, addToCart]);

  // Fetch initial products, categories, customers, shift, and promos
  const loadData = async () => {
    if (!activeUid) return;
    try {
      setLoading(true);
      const [prodList, catList, custList, shiftData, promoList] = await Promise.all([
        getProducts(activeUid),
        getCategories(activeUid),
        getCustomers(activeUid),
        getActiveShift(activeUid).catch(() => null),
        getPromos(activeUid).catch(() => []),
      ]);
      setProducts(prodList);
      setCategories(catList);
      setCustomers(custList);
      setActiveShift(shiftData);
      setPromos(promoList);
    } catch (err) {
      console.error("Error loading POS data:", err);
      toast.error("Gagal memuat data produk kasir.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeUid]);

  // Subscribe Open Bills & Stylists (untuk Salon)
  useEffect(() => {
    if (!activeUid) return;
    const unsubBills = subscribeOpenBills(activeUid, setOpenBills);
    const unsubStylists =
      activeIndustry === "salon"
        ? subscribeStylists(activeUid, (list) => setStylists(list as Stylist[]))
        : () => {};
    return () => {
      unsubBills();
      unsubStylists();
    };
  }, [activeUid, activeIndustry]);

  // Keyboard shortcuts kasir desktop/tablet: '/' atau F2 fokus cari, F4 buka Checkout, Esc bersihkan pencarian
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (e.key === "F2" || (e.key === "/" && !isTyping && !isCheckoutOpen && !isReceiptOpen)) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (e.key === "F4" && cart.length > 0 && !isCheckoutOpen && !isReceiptOpen) {
        e.preventDefault();
        setMobileCartSheetOpen(false);
        setIsCheckoutOpen(true);
      } else if (e.key === "Escape" && searchQuery && document.activeElement === searchInputRef.current) {
        e.preventDefault();
        setSearchQuery("");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [cart.length, isCheckoutOpen, isReceiptOpen, searchQuery]);

  // Barcode / SKU Enter-to-Add cepat di kolom pencarian kasir
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;

    const exactMatch = products.find(
      (p) =>
        (p.barcode && p.barcode.toLowerCase() === q) ||
        (p.sku && p.sku.toLowerCase() === q)
    );
    const candidate = exactMatch || (filteredProducts.length === 1 ? filteredProducts[0] : null);

    if (candidate) {
      e.preventDefault();
      if (
        candidate.isAvailable === false ||
        (!posConfig.allowNegativeStock && candidate.stock <= 0)
      ) {
        toast.warning(`"${candidate.name}" sedang habis / tidak tersedia.`);
        return;
      }
      addToCart(candidate);
      if (posConfig.soundFeedbackEnabled) playPosBeep("add");
      setSearchQuery("");
      toast.success(`+1 ${candidate.name} masuk keranjang`, { duration: 1500 });
    }
  };

  // Filtered products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchSearch =
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.sku && p.sku.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (p.barcode && p.barcode.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchCategory =
        selectedCategory === "all" || p.categoryId === selectedCategory;

      const matchAvailability =
        !hideOutOfStock || (p.isAvailable !== false && p.stock > 0);

      return matchSearch && matchCategory && matchAvailability;
    });
  }, [products, searchQuery, selectedCategory, hideOutOfStock]);

  // Cart Calculations
  const totalCartQty = useMemo(() => {
    return cart.reduce((acc, item) => acc + item.quantity, 0);
  }, [cart]);

  const subtotal = useMemo(() => {
    return cart.reduce((acc, item) => acc + item.subtotal, 0);
  }, [cart]);

  const posConfig = useMemo(() => getEffectivePosConfig(shopProfile), [shopProfile]);
  const customerConfig = useMemo(() => getEffectiveCustomerConfig(shopProfile), [shopProfile]);
  const selectedCustomerTier = useMemo(
    () => resolveCustomerTier(selectedCustomer, customerConfig),
    [selectedCustomer, customerConfig]
  );
  const memberDiscountAmount = useMemo(() => {
    if (!customerConfig.enabled || !selectedCustomerTier || selectedCustomerTier.discountPct <= 0) {
      return 0;
    }
    const baseAfterManual = Math.max(0, subtotal - cartDiscount);
    return Math.round((baseAfterManual * selectedCustomerTier.discountPct) / 100);
  }, [customerConfig.enabled, selectedCustomerTier, subtotal, cartDiscount]);

  const totalDiscountAmount = cartDiscount + memberDiscountAmount;
  const isCashierRole = activeRole === "cashier";
  const canUseManualDiscount = !isCashierRole || posConfig.cashierCanDiscount;

  const taxRate = shopProfile?.taxPercentage || 0;
  const orderTotals = useMemo(
    () =>
      calculateOrderTotals({
        subtotal,
        discount: totalDiscountAmount,
        taxPercentage: taxRate,
        config: posConfig,
      }),
    [subtotal, totalDiscountAmount, taxRate, posConfig]
  );
  const serviceChargeAmount = orderTotals.serviceChargeAmount;
  const taxAmount = orderTotals.taxAmount;
  const roundingDelta = orderTotals.roundingDelta;
  const totalAmount = orderTotals.totalAmount;

  const openCheckoutWithShiftGuard = () => {
    if (posConfig.requireOpenShift && !activeShift) {
      toast.warning("Wajib membuka Shift Laci Kasir terlebih dahulu sebelum memproses transaksi.");
      setMobileCartSheetOpen(false);
      setIsCashDrawerOpen(true);
      return;
    }
    if (customerConfig.enabled && customerConfig.posPromptMode === "required" && !selectedCustomer) {
      toast.info("Silakan pilih atau daftarkan pelanggan terlebih dahulu sesuai pengaturan toko.");
      setIsCustomerPickerOpen(true);
      return;
    }
    setMobileCartSheetOpen(false);
    setIsCheckoutOpen(true);
  };



  // Load incoming QR order into POS cart
  const handleLoadOrderToCart = async (order: IncomingOrder) => {
    const newCartItems: CartItem[] = [];

    for (const item of order.items) {
      const matchProd = products.find(
        (p) =>
          p.id === item.productId ||
          p.name.toLowerCase() === item.productName.toLowerCase()
      );

      const baseProduct: Product = matchProd || {
        id: item.productId,
        name: item.productName,
        sellingPrice: item.sellingPrice,
        costPrice: 0,
        stock: 9999,
        minStockAlert: 5,
        unit: "Pcs",
        categoryId: "general",
        sku: "QR",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      newCartItems.push({
        product: baseProduct,
        quantity: item.quantity,
        discount: 0,
        subtotal: item.quantity * baseProduct.sellingPrice,
        notes: item.notes,
      });
    }

    setZustandItems(newCartItems);
    setCartDiscount(0);
    setActiveProcessingOrder(order);
    if (order.orderType === "dine-in" && order.tableNumber) {
      setActiveTableNumber(order.tableNumber);
    }

    if (activeUid) {
      try {
        await updateOrderStatus(activeUid, order.id, "COOKING");
      } catch (e) {
        console.warn("Failed updating order to COOKING:", e);
      }
    }

    toast.success(
      `✨ Pesanan ${order.tableNumber} (#${order.orderNumber}) berhasil dimuat ke kasir!`,
      { duration: 4000 }
    );
  };

  // Handle Checkout Process
  const handleProcessCheckout = async (trxData: Omit<Transaction, "id">) => {
    if (!activeUid) throw new Error("Sesi kasir tidak valid");
    const enrichedTrxData: Omit<Transaction, "id"> = {
      ...trxData,
      ...(activeTableNumber && !trxData.tableNumber
        ? { tableNumber: activeTableNumber }
        : {}),
    };
    const result = await createTransaction(activeUid, enrichedTrxData);

    // Auto-complete the incoming order if it was loaded from radar
    if (activeProcessingOrder) {
      try {
        await updateOrderStatus(activeUid, activeProcessingOrder.id, "COMPLETED");
        setActiveProcessingOrder(null);
      } catch (err) {
        console.warn("Failed setting incoming order to COMPLETED:", err);
      }
    }

    // Catat penjualan ke Shift Laci Kasir aktif (jika sedang dibuka)
    if (activeShift) {
      try {
        await recordShiftSale(activeUid, activeShift.id, trxData.paymentMethod, trxData.totalAmount);
      } catch (err) {
        console.warn("Shift sale sync warning:", err);
      }
    }

    // Tutup Open Bill jika transaksi berasal dari Open Bill penuh
    if (activeOpenBillId) {
      try {
        await deleteOpenBill(activeUid, activeOpenBillId);
        setActiveOpenBillId(null);
      } catch (err) {
        console.warn("Open bill cleanup warning:", err);
      }
    }

    // Auto-Stamp Loyalty untuk pelanggan Coffee Shop / F&B
    if (
      trxData.customerId &&
      trxData.customerName &&
      (activeIndustry === "coffeeshop" || activeIndustry === "fnb")
    ) {
      try {
        const custPhone = customers.find((c) => c.id === trxData.customerId)?.phone;
        await addLoyaltyStamp(activeUid, trxData.customerId, trxData.customerName, 1, custPhone);
        toast.success(`🎁 +1 Stempel Loyalty otomatis ditambahkan untuk ${trxData.customerName}!`, {
          duration: 3500,
        });
      } catch (err) {
        console.warn("Loyalty stamp non-blocking warning:", err);
      }
    }

    // Auto-Komisi Kapster untuk Salon & Barbershop
    if (trxData.stylistId && trxData.stylistName && trxData.stylistCommission) {
      try {
        const matchedStylist = stylists.find((s) => s.id === trxData.stylistId);
        await recordStylistCommission(activeUid, {
          stylistId: trxData.stylistId,
          stylistName: trxData.stylistName,
          transactionId: result.id,
          invoiceNumber: result.invoiceNumber,
          serviceTotal: trxData.totalAmount,
          commissionRate: matchedStylist?.commissionRate || 0,
          commissionAmount: trxData.stylistCommission,
          date: trxData.date,
        });
      } catch (err) {
        console.warn("Stylist commission non-blocking warning:", err);
      }
    }

    // Auto-deduct raw materials from inventory!
    try {
      const lowStockAlerts = await deductRawMaterialsForTransaction(
        activeUid,
        trxData.items.map((it) => ({ productId: it.productId, quantity: it.quantity }))
      );

      if (lowStockAlerts.length > 0) {
        const names = lowStockAlerts
          .map((l) => `${l.materialName} (sisa ${l.remainingStock})`)
          .join(", ");
        toast.warning(`⚠️ Bahan Menipis: ${names}`, { duration: 5000 });
      }
    } catch (err) {
      console.warn("Auto-deduction non-blocking error:", err);
    }

    await loadData();
    clearCart();
    setAppliedPromo(null);
    setSelectedCustomer(null);
    setActiveTableNumber(null);
    setMobileCartSheetOpen(false);
    return result;
  };

  // Cart Content Component (Reusable for Desktop Sidebar and Mobile Bottom Sheet)
  const CartContent = (
    <div className="flex flex-col h-full justify-between">
      {/* Cart Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <ShoppingCart className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <div>
            <h3 className="font-extrabold text-slate-900 text-xs sm:text-sm">
              Keranjang Kasir
            </h3>
            <p className="text-[10px] sm:text-[11px] text-slate-500">
              {totalCartQty} item dipilih
            </p>
          </div>
        </div>

        {cart.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              clearCart();
              setSelectedCustomer(null);
              setActiveTableNumber(null);
            }}
            className="touch-press text-[11px] text-rose-600 hover:bg-rose-50 h-7 sm:h-8 px-2"
            title="Kosongkan Keranjang"
          >
            <RotateCcw className="h-3 w-3 mr-1" />
            Reset
          </Button>
        )}
      </div>

      {/* Active Table Chip (dari /tables atau QR Meja) */}
      {activeTableNumber && (
        <div className="pt-2 shrink-0">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/80 px-2.5 py-1.5 text-xs">
            <Link
              href="/tables"
              className="flex items-center gap-1.5 min-w-0 font-bold text-indigo-900 hover:underline"
            >
              <MapPin className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
              <span className="truncate">Meja Aktif: {activeTableNumber}</span>
            </Link>
            <button
              type="button"
              onClick={() => setActiveTableNumber(null)}
              className="text-indigo-400 hover:text-rose-600 p-0.5 cursor-pointer"
              title="Lepas meja dari transaksi"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Quick Customer / Member Bar (Semua Metode Bayar) */}
      {customerConfig.enabled && (
        <div className="pt-2.5 pb-1 shrink-0">
          {selectedCustomer ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-2.5 py-2 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setIsCustomerPickerOpen(true)}
                  className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <Users className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                  <span className="text-xs font-extrabold text-emerald-950 truncate">
                    {selectedCustomer.name}
                  </span>
                  {selectedCustomerTier && (
                    <span
                      className={`inline-flex items-center rounded-full border px-1.5 py-0.2 text-[9px] font-extrabold shrink-0 ${getTierBadgeClasses(
                        selectedCustomerTier.color
                      )}`}
                    >
                      {selectedCustomerTier.name}
                      {selectedCustomerTier.discountPct > 0
                        ? ` -${selectedCustomerTier.discountPct}%`
                        : ""}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCustomer(null)}
                  className="text-slate-400 hover:text-rose-600 p-0.5 cursor-pointer"
                  title="Lepas pelanggan"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[10px] text-emerald-800">
                {customerConfig.enableLoyaltyPoints && (
                  <span className="font-bold">
                    ✨ {selectedCustomer.loyaltyPoints || 0} Poin
                  </span>
                )}
                {selectedCustomer.phone && (
                  <span className="font-mono text-emerald-700/80">{selectedCustomer.phone}</span>
                )}
              </div>

              {selectedCustomer.preferences && (
                <p className="text-[10px] text-amber-900 bg-amber-50/90 border border-amber-200/80 rounded-lg px-2 py-1 leading-snug">
                  <strong>{customerConfig.preferenceLabel}:</strong> {selectedCustomer.preferences}
                </p>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsCustomerPickerOpen(true)}
              className={`touch-press w-full flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-xs transition-colors cursor-pointer ${
                customerConfig.posPromptMode === "required"
                  ? "border-amber-300 bg-amber-50/70 text-amber-900 hover:bg-amber-100/70"
                  : "border-dashed border-slate-300 bg-slate-50/70 text-slate-600 hover:border-emerald-400 hover:bg-emerald-50/40 hover:text-emerald-800"
              }`}
            >
              <span className="flex items-center gap-1.5 font-semibold truncate">
                <UserPlus className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {customerConfig.posPromptMode === "required"
                    ? "Wajib Pilih / Daftar Pelanggan"
                    : "Pelanggan Umum"}
                </span>
              </span>
              <span className="text-[10.5px] font-bold text-emerald-700 shrink-0">
                + Pilih / Daftar
              </span>
            </button>
          )}
        </div>
      )}

      {/* Cart Items List */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain py-2.5 space-y-2 pr-0.5 no-scrollbar">
        {cart.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-center p-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 mb-2">
              <ShoppingCart className="h-6 w-6" />
            </div>
            <p className="text-xs sm:text-sm font-bold text-slate-700">
              Keranjang Kosong
            </p>
            <p className="text-[11px] text-slate-400 max-w-[200px] mt-0.5">
              Pilih produk di katalog untuk ditambahkan.
            </p>
          </div>
        ) : (
          cart.map((item) => {
            const itemKey = item.cartItemId || item.product.id;
            const unitDisplayPrice = item.unitPrice ?? item.product.sellingPrice;
            return (
              <div
                key={itemKey}
                className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-2.5 transition-all"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-bold text-slate-900 truncate">
                      {item.product.name}
                      {item.variantName ? (
                        <span className="text-emerald-700 font-semibold"> ({item.variantName})</span>
                      ) : null}
                    </h4>
                    {item.modifiers && item.modifiers.length > 0 && (
                      <p className="text-[10px] text-slate-500 truncate">
                        + {item.modifiers.map((m) => m.name).join(", ")}
                      </p>
                    )}
                    <p className="text-[10px] sm:text-[11px] font-semibold text-emerald-700">
                      {formatRupiah(unitDisplayPrice)}
                      {unitDisplayPrice < item.product.sellingPrice && !item.variantName ? (
                        <span className="ml-1 rounded bg-blue-100 px-1 text-[9px] font-bold text-blue-700">
                          Grosir
                        </span>
                      ) : null}
                    </p>
                  </div>

                  <button
                    onClick={() => removeFromCart(itemKey)}
                    className="text-slate-400 hover:text-rose-600 transition-colors p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Quantity Controls & Subtotal */}
                <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-200/50">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => updateQuantity(itemKey, -1)}
                      className="touch-press flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 active:scale-95 text-xs font-bold"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-7 text-center text-xs font-bold text-slate-900">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(itemKey, 1)}
                      className="touch-press flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 active:scale-95 text-xs font-bold"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>

                  <span className="text-xs font-black text-slate-900">
                    {formatRupiah(item.subtotal)}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Cart Pricing Summary & Pay Button */}
      <div className="shrink-0 pt-2.5 border-t border-slate-200 space-y-2">
        <div className="space-y-1 text-xs">
          <div className="flex justify-between text-slate-500">
            <span>Subtotal</span>
            <span className="font-semibold text-slate-800">
              {formatRupiah(subtotal)}
            </span>
          </div>

          {/* Diskon Manual & Voucher Promo */}
          <div className="flex items-center justify-between text-slate-500">
            <div className="flex items-center gap-2.5">
              {canUseManualDiscount && (
                <button
                  type="button"
                  onClick={() => setShowDiscountInput(!showDiscountInput)}
                  className="flex items-center gap-1 text-emerald-600 hover:underline font-medium text-[11px]"
                >
                  <Percent className="h-3 w-3" />
                  <span>{cartDiscount > 0 ? "Edit Diskon" : "+ Diskon"}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsPromoModalOpen(true)}
                className="flex items-center gap-1 text-amber-700 hover:underline font-semibold text-[11px]"
              >
                <Tag className="h-3 w-3" />
                <span>{appliedPromo ? appliedPromo.name : "Promo / Voucher"}</span>
              </button>
            </div>
            {cartDiscount > 0 && (
              <span className="font-semibold text-emerald-600 text-xs">
                -{formatRupiah(cartDiscount)}
              </span>
            )}
          </div>

          {showDiscountInput && canUseManualDiscount && (
            <div className="flex items-center gap-2 pt-1 pb-1">
              <span className="text-[11px] text-slate-400">Rp</span>
              <Input
                type="number"
                min="0"
                placeholder="Nominal Diskon"
                value={cartDiscount || ""}
                onChange={(e) => {
                  const raw = Math.max(0, Number(e.target.value) || 0);
                  if (isCashierRole && posConfig.cashierMaxDiscountPct < 100) {
                    const maxAllowed = Math.round((subtotal * posConfig.cashierMaxDiscountPct) / 100);
                    if (raw > maxAllowed) {
                      toast.warning(`Batas maksimal diskon kasir ${posConfig.cashierMaxDiscountPct}% (${formatRupiah(maxAllowed)}).`);
                      setCartDiscount(maxAllowed);
                      return;
                    }
                  }
                  setCartDiscount(raw);
                }}
                className="h-8 text-xs bg-white"
              />
            </div>
          )}

          {/* Diskon Member Otomatis jika aktif */}
          {memberDiscountAmount > 0 && selectedCustomerTier && (
            <div className="flex justify-between text-emerald-700">
              <span className="flex items-center gap-1 font-semibold">
                <Crown className="h-3 w-3 text-amber-500" />
                <span>
                  Diskon {selectedCustomerTier.name} ({selectedCustomerTier.discountPct}%)
                </span>
              </span>
              <span className="font-bold">-{formatRupiah(memberDiscountAmount)}</span>
            </div>
          )}

          {/* Service Charge jika ada */}
          {serviceChargeAmount > 0 && (
            <div className="flex justify-between text-slate-500">
              <span>Service Charge ({posConfig.serviceChargePercentage}%)</span>
              <span className="font-semibold text-slate-800">
                {formatRupiah(serviceChargeAmount)}
              </span>
            </div>
          )}

          {/* Pajak PPN jika ada */}
          {taxRate > 0 && (
            <div className="flex justify-between text-slate-500">
              <span>
                PPN ({taxRate}%{posConfig.taxMode === "inclusive" ? " incl." : ""})
              </span>
              <span className="font-semibold text-slate-800">
                {formatRupiah(taxAmount)}
              </span>
            </div>
          )}

          {/* Pembulatan jika aktif */}
          {roundingDelta !== 0 && (
            <div className="flex justify-between text-slate-500">
              <span>Pembulatan</span>
              <span className="font-semibold text-slate-700">
                {roundingDelta > 0 ? `+${formatRupiah(roundingDelta)}` : formatRupiah(roundingDelta)}
              </span>
            </div>
          )}

          <div className="flex justify-between text-sm sm:text-base font-black text-slate-900 pt-1.5 border-t border-slate-200">
            <span>Total Bayar</span>
            <span className="text-emerald-700 text-base sm:text-lg">
              {formatRupiah(totalAmount)}
            </span>
          </div>
        </div>

        {/* Pay Button */}
        <Button
          type="button"
          variant="default"
          disabled={cart.length === 0}
          onClick={openCheckoutWithShiftGuard}
          className="touch-press w-full h-11 sm:h-12 rounded-xl text-xs sm:text-sm font-extrabold shadow-md bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center gap-2"
        >
          <Sparkles className="h-4 w-4" />
          <span>Bayar Sekarang ({formatRupiah(totalAmount)})</span>
        </Button>
      </div>
    </div>
  );

  return (
    <DashboardLayout>
      <div className="flex flex-col md:flex-row gap-3 sm:gap-4 lg:gap-5 md:h-[calc(100dvh-6.25rem)] pb-28 md:pb-0">
        {/* LEFT COLUMN: Product Catalog & Fast Search */}
        <div className="flex-1 flex flex-col min-w-0 borderless-card p-3 sm:p-4 overflow-hidden">
          {/* Header Controls — 2-Baris Rapi & Jelas di HP & Tablet */}
          <div className="space-y-2 pb-2.5 border-b border-slate-100 shrink-0">
            {/* Row 1: Full-width Search / Barcode + Quick Add Product */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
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

            {/* Row 2: Action Pill Strip Horizontal (Semua Tombol Punya Label Jelas di HP & Tablet) */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {/* Bluetooth Thermal Printer Always-Ready Trigger */}
              <button
                type="button"
                onClick={() => setIsPrinterModalOpen(true)}
                className={`touch-press inline-flex items-center gap-1.5 h-8 px-2.5 rounded-xl border text-[11px] font-bold shrink-0 transition-colors cursor-pointer ${
                  btPrinterState.status === "connected" || btPrinterState.status === "printing"
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    : btPrinterState.lastKnownName
                    ? "border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
                title="Atur & Sambungkan Printer Struk Bluetooth"
              >
                <span className="relative flex items-center">
                  <Bluetooth className="h-3.5 w-3.5" />
                  <span
                    className={`absolute -top-0.5 -right-0.5 h-1.5 w-1.5 rounded-full ring-2 ring-white ${
                      btPrinterState.status === "connected" || btPrinterState.status === "printing"
                        ? "bg-emerald-500 animate-pulse"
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

              {/* Laci Shift Kasir Button */}
              <button
                type="button"
                onClick={() => setIsCashDrawerOpen(true)}
                className={`touch-press inline-flex items-center gap-1.5 h-8 px-2.5 rounded-xl border text-[11px] font-bold shrink-0 transition-colors cursor-pointer ${
                  activeShift
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                }`}
                title="Buka / Tutup Laci Shift Kasir"
              >
                <Wallet className="h-3.5 w-3.5" />
                <span>{activeShift ? "Shift Aktif" : "Buka Shift"}</span>
              </button>

              {/* Open Bill / Split Bill Button */}
              <button
                type="button"
                onClick={() => setIsOpenBillsModalOpen(true)}
                className="touch-press inline-flex items-center gap-1.5 h-8 px-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[11px] font-bold shrink-0 transition-colors cursor-pointer"
                title="Simpan Pesanan (Open Bill) & Split Bill"
              >
                <ClipboardList className="h-3.5 w-3.5 text-indigo-600" />
                <span>Open Bill</span>
                {openBills.length > 0 && (
                  <span className="bg-indigo-600 text-white text-[9.5px] px-1.5 py-0.2 rounded-full font-black">
                    {openBills.length}
                  </span>
                )}
              </button>

              {/* Meja & QR Menu Shortcut (FnB / Coffee Shop / Universal) */}
              {(activeIndustry === "fnb" ||
                activeIndustry === "coffeeshop" ||
                activeIndustry === "universal") && (
                <Link
                  href="/tables"
                  className="touch-press inline-flex items-center gap-1.5 h-8 px-2.5 rounded-xl border border-emerald-200 bg-emerald-50/80 text-emerald-800 hover:bg-emerald-100 text-[11px] font-bold shrink-0 transition-colors cursor-pointer"
                  title="Buka Manajemen Meja, Denah & Cetak QR Menu"
                >
                  <QrCode className="h-3.5 w-3.5 text-emerald-700" />
                  <span>Meja &amp; QR</span>
                </Link>
              )}

              {/* Live Order Radar Button */}
              <button
                type="button"
                onClick={() => setIsOrdersModalOpen(true)}
                className={`touch-press inline-flex items-center gap-1.5 h-8 px-2.5 rounded-xl border text-[11px] font-bold shrink-0 transition-all cursor-pointer ${
                  incomingOrders.some((o) => o.status === "PENDING")
                    ? "border-emerald-600 bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm animate-pulse"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <BellRing className="h-3.5 w-3.5" />
                <span>Pesanan</span>
                {incomingOrders.filter((o) => o.status === "PENDING").length > 0 && (
                  <span className="bg-rose-500 text-white text-[9.5px] px-1.5 py-0.2 rounded-full font-black">
                    {incomingOrders.filter((o) => o.status === "PENDING").length}
                  </span>
                )}
              </button>
            </div>

            {/* Category Filter Pills (Mobile Swipeable) */}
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

              {/* Quick Filter: Sembunyikan Habis */}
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

          {/* Product Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pt-3 pr-0.5 no-scrollbar">
            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-32 sm:h-36 rounded-2xl bg-slate-100 skeleton"
                  />
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-56 text-center p-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 mb-2">
                  <Package className="h-6 w-6" />
                </div>
                <h4 className="font-bold text-slate-800 text-xs sm:text-sm">
                  {products.length === 0
                    ? "Belum Ada Produk"
                    : "Produk Tidak Ditemukan"}
                </h4>
                <p className="text-[11px] text-slate-500 max-w-xs mt-0.5 mb-3">
                  {products.length === 0
                    ? "Tambahkan produk pertama untuk mulai kasir."
                    : "Coba ubah kata kunci atau pilih kategori lain."}
                </p>
                {products.length === 0 && (
                  <Link href="/products">
                    <Button size="sm" className="touch-press gap-1.5 text-xs font-bold">
                      <Plus className="h-3.5 w-3.5" />
                      <span>Tambah Produk</span>
                    </Button>
                  </Link>
                )}
              </div>
            ) : (
              <div
                className={`grid gap-2.5 sm:gap-3 pb-8 md:pb-2 ${
                  posConfig.posGridDensity === "compact"
                    ? "grid-cols-3 sm:grid-cols-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
                    : posConfig.posGridDensity === "comfortable"
                    ? "grid-cols-2 sm:grid-cols-2 md:grid-cols-2 xl:grid-cols-3"
                    : "grid-cols-2 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                }`}
              >
                {filteredProducts.map((product) => {
                  const isAvailable = product.isAvailable !== false;
                  const isOutOfStock =
                    !isAvailable || (!posConfig.allowNegativeStock && product.stock <= 0);
                  const isLowStock =
                    isAvailable &&
                    product.stock > 0 &&
                    product.stock <= (product.minStockAlert || posConfig.defaultMinStockAlert || 5);
                  const hasOptions = Boolean(
                    (product.variants && product.variants.length > 0) ||
                      (product.modifiers && product.modifiers.length > 0)
                  );
                  const matchingCartItems = cart.filter((i) => i.product.id === product.id);
                  const totalProductQtyInCart = matchingCartItems.reduce(
                    (acc, it) => acc + it.quantity,
                    0
                  );
                  const simpleCartItem = !hasOptions ? matchingCartItems[0] : undefined;

                  return (
                    <div
                      key={product.id}
                      onClick={() => {
                        if (isOutOfStock) {
                          toast.error(
                            `"${product.name}" sedang ${
                              !isAvailable
                                ? "ditandai habis / tidak tersedia"
                                : "kehabisan stok (0)"
                            }.`
                          );
                          return;
                        }
                        if (hasOptions) {
                          setVariantPickerProduct(product);
                        } else {
                          addToCart(product);
                          if (posConfig.soundFeedbackEnabled) playPosBeep("add");
                        }
                      }}
                      className={`touch-press group relative flex flex-col justify-between rounded-2xl p-2.5 sm:p-3 transition-all text-left select-none border ${
                        isOutOfStock
                          ? "border-rose-200/70 bg-rose-50/25 opacity-60 cursor-not-allowed"
                          : totalProductQtyInCart > 0
                          ? "border-emerald-500 bg-emerald-50/25 ring-1 ring-emerald-500/30 shadow-xs cursor-pointer"
                          : "border-slate-200/75 bg-white hover:border-emerald-400/70 shadow-2xs hover:shadow-sm cursor-pointer"
                      }`}
                    >
                      {/* Product Thumbnail & Name */}
                      <div className="flex gap-2.5 items-start mb-2.5">
                        <div className="relative shrink-0">
                          {product.imageUrl ? (
                            <img
                              src={product.imageUrl}
                              alt={product.name}
                              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl object-cover border border-slate-100 bg-slate-50 ${
                                isOutOfStock ? "grayscale opacity-75" : ""
                              }`}
                              loading="lazy"
                            />
                          ) : (
                            <div
                              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl border flex items-center justify-center transition-colors ${
                                totalProductQtyInCart > 0
                                  ? "bg-emerald-100/70 border-emerald-200 text-emerald-700"
                                  : isOutOfStock
                                  ? "bg-slate-100 border-slate-200/40 text-slate-400 opacity-60"
                                  : "bg-slate-100/80 border-slate-200/40 text-slate-400 group-hover:bg-emerald-50 group-hover:text-emerald-600"
                              }`}
                            >
                              <Package className="h-5 w-5" />
                            </div>
                          )}
                          {isOutOfStock && (
                            <span className="absolute -bottom-1 -right-1 bg-rose-600 text-white text-[7px] font-black px-1 rounded-sm shadow-xs">
                              HABIS
                            </span>
                          )}
                        </div>

                        <div className="flex-1 min-w-0 space-y-0.5">
                          <h4 className="text-xs sm:text-[13px] font-bold text-slate-900 line-clamp-2 leading-snug">
                            {product.name}
                          </h4>
                          <div className="flex items-center gap-1.5">
                            {!isAvailable || product.stock <= 0 ? (
                              <span className="text-[9.5px] font-bold text-rose-600">
                                {!isAvailable ? "Habis" : "Stok 0"}
                              </span>
                            ) : isLowStock ? (
                              <span className="text-[9.5px] font-bold text-amber-700">
                                Sisa {product.stock}
                              </span>
                            ) : (
                              <span className="text-[9.5px] font-medium text-slate-400">
                                Stok {product.stock}
                              </span>
                            )}
                            {hasOptions && (
                              <span className="text-[9px] font-bold text-indigo-600 bg-indigo-50 px-1 rounded">
                                Varian
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Price & Inline Quick Stepper */}
                      <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-100/90">
                        <span className="text-xs sm:text-[13px] font-black text-emerald-800 truncate">
                          {formatRupiah(product.sellingPrice)}
                        </span>

                        {simpleCartItem ? (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 text-white p-0.5 shadow-xs shrink-0"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                updateQuantity(
                                  simpleCartItem.cartItemId || simpleCartItem.product.id,
                                  -1
                                )
                              }
                              aria-label="Kurangi jumlah"
                              className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-emerald-700 active:scale-90 transition-all cursor-pointer"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="min-w-[18px] text-center text-[11px] font-black">
                              {simpleCartItem.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                addToCart(product);
                                if (posConfig.soundFeedbackEnabled) playPosBeep("add");
                              }}
                              aria-label="Tambah jumlah"
                              className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-emerald-700 active:scale-90 transition-all cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        ) : totalProductQtyInCart > 0 ? (
                          <span className="flex h-6 min-w-[24px] px-1.5 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-black text-white shadow-xs shrink-0">
                            {totalProductQtyInCart}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: True Tablet (md+) & Desktop Split-Screen Cart Sidebar */}
        <div className="hidden md:flex md:w-[290px] lg:w-[335px] xl:w-[385px] flex-col shrink-0 borderless-card p-3.5 lg:p-4 xl:p-5 overflow-hidden">
          {CartContent}
        </div>
      </div>

      {/* ========================================================
       * MOBILE (< 768px) FLOATING CART BAR & BOTTOM SHEET
       * ======================================================== */}
      {cart.length > 0 && (
        <div className="md:hidden fixed bottom-[calc(4.35rem+env(safe-area-inset-bottom))] left-0 right-0 z-[35] px-3 max-w-md mx-auto pointer-events-auto">
          <div className="rounded-2xl bg-slate-950/95 text-white p-2.5 pl-3 shadow-2xl flex items-center justify-between gap-2 border border-slate-800/90 backdrop-blur-md">
            <div
              onClick={() => setMobileCartSheetOpen(true)}
              className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0"
            >
              <div className="relative shrink-0">
                <div className="h-9 w-9 rounded-xl bg-emerald-500 text-slate-950 flex items-center justify-center font-black">
                  <ShoppingCart className="h-4 w-4" />
                </div>
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-rose-500 text-[9px] font-bold text-white">
                  {totalCartQty}
                </span>
              </div>
              <div className="min-w-0">
                <span className="text-[10px] text-slate-400 font-medium block truncate">
                  {selectedCustomer ? selectedCustomer.name : `${totalCartQty} item`} • Ketuk rincian
                </span>
                <span className="text-sm font-black text-white">
                  {formatRupiah(totalAmount)}
                </span>
              </div>
            </div>

            <Button
              size="sm"
              onClick={openCheckoutWithShiftGuard}
              className="touch-press bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-xs h-9 px-3.5 rounded-xl shadow-xs shrink-0"
            >
              <span>Bayar</span>
              <Sparkles className="h-3.5 w-3.5 ml-1" />
            </Button>
          </div>
        </div>
      )}

      {/* Mobile Cart Bottom Sheet Modal */}
      {mobileCartSheetOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex flex-col justify-end animate-in fade-in duration-150"
          onClick={() => setMobileCartSheetOpen(false)}
        >
          <div
            className="bottom-sheet h-[86dvh] max-h-[88dvh] md:max-w-2xl md:w-full md:mx-auto grid grid-rows-[auto_auto_minmax(0,1fr)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => {
              cartSheetTouchStartYRef.current = e.touches[0]?.clientY ?? null;
            }}
            onTouchEnd={(e) => {
              if (cartSheetTouchStartYRef.current === null) return;
              const deltaY = (e.changedTouches[0]?.clientY ?? 0) - cartSheetTouchStartYRef.current;
              cartSheetTouchStartYRef.current = null;
              if (deltaY > 80) setMobileCartSheetOpen(false);
            }}
          >
            <div className="bottom-sheet-handle cursor-pointer shrink-0" onClick={() => setMobileCartSheetOpen(false)} />
            <div className="flex items-center justify-between mb-2 shrink-0">
              <span className="font-black text-sm text-slate-900">Rincian Keranjang Kasir</span>
              <button
                type="button"
                onClick={() => setMobileCartSheetOpen(false)}
                className="touch-press h-8 w-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center"
                aria-label="Tutup keranjang"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex flex-col overflow-hidden">
              {CartContent}
            </div>
          </div>
        </div>
      )}

      {/* Checkout Modal */}
      {activeUid && (
        <CheckoutModal
          isOpen={isCheckoutOpen}
          onClose={() => setIsCheckoutOpen(false)}
          cart={cart}
          subtotal={subtotal}
          discount={totalDiscountAmount}
          memberDiscountAmount={memberDiscountAmount}
          memberTierName={selectedCustomerTier?.name}
          selectedCustomer={selectedCustomer}
          onSelectCustomer={setSelectedCustomer}
          onCustomerCreated={(created) => {
            setCustomers((prev) => [created, ...prev]);
          }}
          taxRate={taxRate}
          taxAmount={taxAmount}
          totalAmount={totalAmount}
          customers={customers}
          userId={activeUid}
          shopProfile={shopProfile}
          cashierName={activeCashier?.name || shopProfile?.ownerName || "Owner"}
          activeShiftId={activeShift?.id}
          promoCode={appliedPromo?.code || appliedPromo?.name}
          promoDiscount={appliedPromo ? cartDiscount : undefined}
          stylists={stylists}
          activeIndustry={activeIndustry}
          onProcessCheckout={handleProcessCheckout}
          onSuccess={(trx, custPhone) => {
            setCompletedTransaction(trx);
            setReceiptCustomerPhone(custPhone);
            if (posConfig.autoShowReceiptModal) {
              setIsReceiptOpen(true);
            } else {
              toast.success(`Transaksi ${trx.invoiceNumber} selesai!`, {
                action: {
                  label: "Lihat Struk",
                  onClick: () => setIsReceiptOpen(true),
                },
              });
            }
          }}
        />
      )}

      {/* Receipt Modal */}
      <ReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        transaction={completedTransaction}
        shopProfile={shopProfile}
        customerPhone={receiptCustomerPhone}
      />

      {/* Quick Bluetooth & Thermal Printer Control Modal */}
      <PrinterQuickModal
        isOpen={isPrinterModalOpen}
        onClose={() => setIsPrinterModalOpen(false)}
        shopProfile={shopProfile}
      />

      {/* Fast Customer Picker & Quick Register Modal */}
      {activeUid && (
        <CustomerPickerModal
          isOpen={isCustomerPickerOpen}
          onClose={() => setIsCustomerPickerOpen(false)}
          userId={activeUid}
          customers={customers}
          selectedCustomerId={selectedCustomer?.id}
          shopProfile={shopProfile}
          onSelect={(c) => setSelectedCustomer(c)}
          onCreated={(created) => {
            setCustomers((prev) => [created, ...prev]);
          }}
        />
      )}

      {/* Laci Shift Kasir Modal */}
      {activeUid && (
        <CashDrawerModal
          open={isCashDrawerOpen}
          onOpenChange={setIsCashDrawerOpen}
          activeUid={activeUid}
          activeShift={activeShift}
          cashierName={activeCashier?.name || shopProfile?.ownerName || "Owner"}
          role={activeRole || "owner"}
          shopProfile={shopProfile}
          onShiftChanged={loadData}
        />
      )}

      {/* Open Bill / Split Bill Modal */}
      {activeUid && (
        <OpenBillsModal
          open={isOpenBillsModalOpen}
          onOpenChange={setIsOpenBillsModalOpen}
          activeUid={activeUid}
          openBills={openBills}
          currentCart={cart}
          currentDiscount={cartDiscount}
          activeBillId={activeOpenBillId}
          onLoadBill={(bill) => {
            setZustandItems(bill.items);
            setCartDiscount(bill.discount || 0);
            setActiveOpenBillId(bill.id);
            toast.success(`Open Bill "${bill.label}" dimuat ke keranjang.`);
          }}
          onSplitBillToCheckout={async (selectedItems, sourceBill) => {
            const remaining = sourceBill.items.filter((it) => !selectedItems.includes(it));
            if (remaining.length > 0) {
              await updateOpenBill(activeUid, sourceBill.id, { items: remaining });
              setActiveOpenBillId(null);
            } else {
              setActiveOpenBillId(sourceBill.id);
            }
            setZustandItems(selectedItems);
            setCartDiscount(0);
            setIsCheckoutOpen(true);
            toast.info(`Split Bill "${sourceBill.label}": ${selectedItems.length} item siap dibayar.`);
          }}
          onSavedCurrentBill={() => {
            clearCart();
            setActiveOpenBillId(null);
            setAppliedPromo(null);
          }}
        />
      )}

      {/* Promo & Voucher Modal */}
      {activeUid && (
        <PromoManagerModal
          open={isPromoModalOpen}
          onOpenChange={setIsPromoModalOpen}
          activeUid={activeUid}
          promos={promos}
          cartSubtotal={subtotal}
          appliedPromoId={appliedPromo?.id || null}
          canManage={activeRole !== "cashier"}
          onApplyPromo={(promo, disc) => {
            setAppliedPromo(promo);
            setCartDiscount(disc);
          }}
          onRefresh={loadData}
        />
      )}

      {/* Product Variant & Modifier Picker Modal */}
      <ProductVariantPickerModal
        open={Boolean(variantPickerProduct)}
        onOpenChange={(open) => {
          if (!open) setVariantPickerProduct(null);
        }}
        product={variantPickerProduct}
        onConfirm={(sel) => {
          if (!variantPickerProduct) return;
          addToCart(variantPickerProduct, {
            quantity: sel.quantity,
            variantName: sel.variantName,
            unitPrice: sel.unitPrice,
            unitCost: sel.unitCost,
            modifiers: sel.modifiers,
            notes: sel.notes,
          });
        }}
      />

      {/* Incoming Orders Modal (Live Radar) */}
      {activeUid && (
        <IncomingOrdersModal
          isOpen={isOrdersModalOpen}
          onClose={() => setIsOrdersModalOpen(false)}
          orders={incomingOrders}
          ownerUid={activeUid}
          onLoadOrderToCart={handleLoadOrderToCart}
        />
      )}
    </DashboardLayout>
  );
}
