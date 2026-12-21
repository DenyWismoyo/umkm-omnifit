import { LayoutDashboard, ShoppingCart, BellRing, Calculator, PackageCheck, Boxes, TrendingDown, Users, FileBarChart2, Settings, GraduationCap, Calendar, Scissors, Sparkles, Scale, Truck, QrCode } from "lucide-react";

export interface NavItemDef {
  href: string;
  title: string;
  shortTitle: string;
  icon: any; // LucideIcon
  badge: string | null;
  roles: string[];
  keywords?: string[];
}

export interface NavSection {
  section: string;
  items: string[];
}

export const NAV_ITEM_REGISTRY: Record<string, NavItemDef> = {
  // --- CORE ROUTES ---
  dashboard: { href: "/dashboard", title: "Beranda", shortTitle: "Beranda", icon: LayoutDashboard, badge: null, roles: ["owner", "supervisor"], keywords: ["dashboard", "ringkasan", "omset"] },
  pos: { href: "/pos", title: "Kasir", shortTitle: "Kasir", icon: ShoppingCart, badge: null, roles: ["owner", "supervisor", "cashier"], keywords: ["pos", "transaksi", "jual", "checkout"] },
  products: { href: "/products", title: "Produk", shortTitle: "Produk", icon: PackageCheck, badge: null, roles: ["owner", "supervisor", "cashier"], keywords: ["barang", "menu", "stok", "katalog"] },

  // --- FNB EXCLUSIVE ---
  "fnb-orders": { href: "/orders", title: "Pesanan", shortTitle: "Pesanan", icon: BellRing, badge: null, roles: ["owner", "supervisor", "cashier"], keywords: ["dapur", "antrean", "order"] },
  "fnb-inventory": { href: "/inventory", title: "Bahan Baku", shortTitle: "Bahan", icon: Boxes, badge: null, roles: ["owner", "supervisor"], keywords: ["inventaris", "stok", "resep"] },
  "fnb-hpp": { href: "/hpp", title: "HPP", shortTitle: "HPP", icon: Calculator, badge: null, roles: ["owner"], keywords: ["modal", "harga jual", "kalkulator"] },
  "fnb-tables": { href: "/tables", title: "Meja & QR", shortTitle: "Meja", icon: QrCode, badge: null, roles: ["owner", "supervisor", "cashier"], keywords: ["qr menu", "denah", "meja"] },

  // --- COFFEESHOP EXCLUSIVE ---
  "coffee-barista": { href: "/barista-queue", title: "Barista", shortTitle: "Barista", icon: BellRing, badge: null, roles: ["owner", "supervisor", "cashier"], keywords: ["antrean", "minuman", "kopi"] },
  "coffee-recipes": { href: "/recipes", title: "Resep", shortTitle: "Resep", icon: Calculator, badge: null, roles: ["owner", "supervisor"], keywords: ["takaran", "hpp", "minuman"] },
  "coffee-loyalty": { href: "/loyalty", title: "Loyalty", shortTitle: "Loyalty", icon: Sparkles, badge: null, roles: ["owner", "supervisor", "cashier"], keywords: ["stempel", "poin", "member"] },

  // --- RETAIL EXCLUSIVE ---
  "retail-inventory": { href: "/inventory", title: "Stok", shortTitle: "Stok", icon: Boxes, badge: null, roles: ["owner", "supervisor"], keywords: ["gudang", "inventaris"] },
  "retail-po": { href: "/purchase-orders", title: "Pembelian", shortTitle: "PO", icon: Truck, badge: null, roles: ["owner", "supervisor"], keywords: ["supplier", "kulakan", "po"] },
  "retail-barcode": { href: "/barcode-scanner", title: "Scan", shortTitle: "Scan", icon: PackageCheck, badge: null, roles: ["owner", "supervisor", "cashier"], keywords: ["barcode", "kamera"] },

  // --- SALON EXCLUSIVE ---
  "salon-appointments": { href: "/appointments", title: "Jadwal", shortTitle: "Jadwal", icon: Calendar, badge: null, roles: ["owner", "supervisor", "cashier"], keywords: ["booking", "reservasi"] },
  "salon-stylists": { href: "/stylists", title: "Kapster", shortTitle: "Kapster", icon: Users, badge: null, roles: ["owner"], keywords: ["stylist", "komisi"] },
  "salon-services": { href: "/services", title: "Servis", shortTitle: "Servis", icon: Scissors, badge: null, roles: ["owner", "supervisor", "cashier"], keywords: ["layanan", "jasa"] },

  // --- LAUNDRY EXCLUSIVE ---
  "laundry-orders": { href: "/laundry-queue", title: "Antrean", shortTitle: "Antrean", icon: BellRing, badge: null, roles: ["owner", "supervisor", "cashier"], keywords: ["cuci", "setrika", "laundry"] },
  "laundry-weight": { href: "/weight-pricing", title: "Timbang", shortTitle: "Timbang", icon: Scale, badge: null, roles: ["owner", "supervisor", "cashier"], keywords: ["kiloan", "berat"] },
  "laundry-pickup": { href: "/pickup-delivery", title: "Kurir", shortTitle: "Kurir", icon: Truck, badge: null, roles: ["owner", "supervisor"], keywords: ["antar", "jemput", "delivery"] },
  "laundry-inventory": { href: "/inventory", title: "Bahan", shortTitle: "Bahan", icon: Boxes, badge: null, roles: ["owner", "supervisor"], keywords: ["sabun", "parfum", "deterjen"] },

  // --- FINANCE & REPORTS ---
  expenses: { href: "/expenses", title: "Pengeluaran", shortTitle: "Biaya", icon: TrendingDown, badge: null, roles: ["owner"], keywords: ["biaya", "beban", "operasional"] },
  debts: { href: "/debts", title: "Pelanggan", shortTitle: "Member", icon: Users, badge: null, roles: ["owner", "supervisor", "cashier"], keywords: ["kasbon", "piutang", "member"] },
  reports: { href: "/reports", title: "Laporan", shortTitle: "Laporan", icon: FileBarChart2, badge: null, roles: ["owner"], keywords: ["laba", "rugi", "omset", "keuangan"] },

  // --- OTHERS ---
  academy: { href: "/academy", title: "Akademi", shortTitle: "Akademi", icon: GraduationCap, badge: null, roles: ["owner", "supervisor"], keywords: ["edukasi", "bep", "simulator"] },
  settings: { href: "/settings", title: "Pengaturan", shortTitle: "Setting", icon: Settings, badge: null, roles: ["owner"], keywords: ["profil", "struk", "qris", "kasir", "keamanan"] },
};

export const INDUSTRY_NAV_CONFIG: Record<string, NavSection[]> = {
  fnb: [
    { section: "Utama", items: ["dashboard", "pos", "products"] },
    { section: "Operasional", items: ["fnb-orders", "fnb-tables", "fnb-inventory", "fnb-hpp"] },
    { section: "Keuangan", items: ["reports", "expenses", "debts"] },
    { section: "Sistem", items: ["academy", "settings"] },
  ],
  coffeeshop: [
    { section: "Utama", items: ["dashboard", "pos", "products"] },
    { section: "Operasional", items: ["coffee-barista", "fnb-tables", "coffee-recipes", "coffee-loyalty", "fnb-inventory"] },
    { section: "Keuangan", items: ["reports", "expenses", "debts"] },
    { section: "Sistem", items: ["academy", "settings"] },
  ],
  retail: [
    { section: "Utama", items: ["dashboard", "pos", "products"] },
    { section: "Operasional", items: ["retail-barcode", "retail-inventory", "retail-po"] },
    { section: "Keuangan", items: ["reports", "expenses", "debts"] },
    { section: "Sistem", items: ["academy", "settings"] },
  ],
  salon: [
    { section: "Utama", items: ["dashboard", "pos", "salon-services", "products"] },
    { section: "Operasional", items: ["salon-appointments", "salon-stylists"] },
    { section: "Keuangan", items: ["reports", "expenses", "debts"] },
    { section: "Sistem", items: ["academy", "settings"] },
  ],
  laundry: [
    { section: "Utama", items: ["dashboard", "pos", "products"] },
    { section: "Operasional", items: ["laundry-orders", "laundry-weight", "laundry-pickup", "laundry-inventory"] },
    { section: "Keuangan", items: ["reports", "expenses", "debts"] },
    { section: "Sistem", items: ["academy", "settings"] },
  ],
  universal: [
    { section: "Utama", items: ["dashboard", "pos", "products"] },
    { section: "Operasional", items: ["fnb-orders", "fnb-tables", "fnb-inventory"] },
    { section: "Keuangan", items: ["reports", "expenses", "debts"] },
    { section: "Sistem", items: ["academy", "settings"] },
  ],
};
