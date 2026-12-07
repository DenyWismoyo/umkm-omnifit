import { IndustryPack } from "@/types";

export interface IndustryCategoryPreset {
  id: string;
  name: string;
  color: string;
}

export interface IndustrySampleProduct {
  name: string;
  categoryName: string;
  costPrice: number;
  sellingPrice: number;
  stock: number;
  minStockAlert: number;
  unit: string;
  sku: string;
  description: string;
}

export interface IndustryOnboardingPreset {
  industry: IndustryPack;
  defaultPaperSize: "58mm" | "80mm";
  defaultTaxPercentage: number;
  supportsTables: boolean;
  defaultTableCount: number;
  defaultReceiptFooter: string;
  sampleShopPlaceholder: string;
  cashierRoleHint: string;
  categories: IndustryCategoryPreset[];
  sampleProducts: IndustrySampleProduct[];
}

export const INDUSTRY_ONBOARDING_PRESETS: Record<IndustryPack, IndustryOnboardingPreset> = {
  fnb: {
    industry: "fnb",
    defaultPaperSize: "58mm",
    defaultTaxPercentage: 0,
    supportsTables: true,
    defaultTableCount: 8,
    defaultReceiptFooter: "Terima kasih telah bersantap di tempat kami! Ditunggu kunjungan berikutnya.",
    sampleShopPlaceholder: "Contoh: Warung Nusantara Berkah",
    cashierRoleHint: "Kasir depan / pelayan yang menerima pesanan & pembayaran meja",
    categories: [
      { id: "cat_fnb_makanan", name: "Makanan Utama", color: "amber" },
      { id: "cat_fnb_minuman", name: "Minuman", color: "blue" },
      { id: "cat_fnb_cemilan", name: "Cemilan & Side Dish", color: "orange" },
      { id: "cat_fnb_paket", name: "Paket Hemat", color: "emerald" },
    ],
    sampleProducts: [
      {
        name: "Nasi Goreng Spesial",
        categoryName: "Makanan Utama",
        costPrice: 12000,
        sellingPrice: 25000,
        stock: 50,
        minStockAlert: 10,
        unit: "Porsi",
        sku: "FNB-001",
        description: "Nasi goreng dengan telur, ayam suwir, dan kerupuk",
      },
      {
        name: "Ayam Bakar Madu + Nasi",
        categoryName: "Makanan Utama",
        costPrice: 15000,
        sellingPrice: 30000,
        stock: 40,
        minStockAlert: 8,
        unit: "Porsi",
        sku: "FNB-002",
        description: "Ayam bakar bumbu madu lengkap dengan sambal & lalapan",
      },
      {
        name: "Es Teh Manis Jumbo",
        categoryName: "Minuman",
        costPrice: 2000,
        sellingPrice: 7000,
        stock: 100,
        minStockAlert: 15,
        unit: "Gelas",
        sku: "FNB-003",
        description: "Teh melati segar dengan es batu kristal",
      },
      {
        name: "Kentang Goreng Crispy",
        categoryName: "Cemilan & Side Dish",
        costPrice: 6500,
        sellingPrice: 15000,
        stock: 60,
        minStockAlert: 10,
        unit: "Porsi",
        sku: "FNB-004",
        description: "Kentang goreng renyah disajikan dengan saus sambal & mayo",
      },
    ],
  },

  coffeeshop: {
    industry: "coffeeshop",
    defaultPaperSize: "58mm",
    defaultTaxPercentage: 0,
    supportsTables: true,
    defaultTableCount: 6,
    defaultReceiptFooter: "Nikmati seduhan terbaik kami! Kumpulkan stempel & dapatkan 1 cup gratis.",
    sampleShopPlaceholder: "Contoh: Kopi Senja Roastery",
    cashierRoleHint: "Kasir / Barista yang mengelola pesanan & antrian minuman",
    categories: [
      { id: "cat_cs_kopi", name: "Espresso & Kopi", color: "amber" },
      { id: "cat_cs_nonkopi", name: "Non-Kopi & Matcha", color: "emerald" },
      { id: "cat_cs_pastry", name: "Pastry & Bakery", color: "orange" },
      { id: "cat_cs_addon", name: "Add-On / Topping", color: "purple" },
    ],
    sampleProducts: [
      {
        name: "Es Kopi Susu Gula Aren",
        categoryName: "Espresso & Kopi",
        costPrice: 8500,
        sellingPrice: 22000,
        stock: 80,
        minStockAlert: 15,
        unit: "Cup",
        sku: "COF-001",
        description: "Espresso house blend, susu segar, dan sirup gula aren asli",
      },
      {
        name: "Iced Americano",
        categoryName: "Espresso & Kopi",
        costPrice: 6000,
        sellingPrice: 18000,
        stock: 80,
        minStockAlert: 15,
        unit: "Cup",
        sku: "COF-002",
        description: "Double shot espresso dengan air dingin menyegarkan",
      },
      {
        name: "Matcha Oat Latte",
        categoryName: "Non-Kopi & Matcha",
        costPrice: 11000,
        sellingPrice: 28000,
        stock: 50,
        minStockAlert: 10,
        unit: "Cup",
        sku: "COF-003",
        description: "Bubuk matcha ceremonial dengan susu oat creamy",
      },
      {
        name: "Butter Croissant",
        categoryName: "Pastry & Bakery",
        costPrice: 9500,
        sellingPrice: 22000,
        stock: 25,
        minStockAlert: 5,
        unit: "Pcs",
        sku: "COF-004",
        description: "Croissant hangat renyah dengan mentega pilihan",
      },
    ],
  },

  retail: {
    industry: "retail",
    defaultPaperSize: "58mm",
    defaultTaxPercentage: 0,
    supportsTables: false,
    defaultTableCount: 0,
    defaultReceiptFooter: "Terima kasih telah berbelanja! Barang yang sudah dibeli dapat ditukar max 24 jam dengan struk.",
    sampleShopPlaceholder: "Contoh: Toko Sembako & Minimarket Berkah",
    cashierRoleHint: "Kasir loket penjualan yang melakukan scan barcode & terima pembayaran",
    categories: [
      { id: "cat_ret_sembako", name: "Sembako", color: "emerald" },
      { id: "cat_ret_minuman", name: "Minuman & Snack", color: "blue" },
      { id: "cat_ret_rt", name: "Kebutuhan Rumah Tangga", color: "purple" },
      { id: "cat_ret_lain", name: "Lain-lain", color: "slate" },
    ],
    sampleProducts: [
      {
        name: "Beras Premium 5 Kg",
        categoryName: "Sembako",
        costPrice: 68000,
        sellingPrice: 76000,
        stock: 30,
        minStockAlert: 5,
        unit: "Karung",
        sku: "RET-001",
        description: "Beras pulen kualitas premium kemasan 5 kg",
      },
      {
        name: "Minyak Goreng Pouch 1 Liter",
        categoryName: "Sembako",
        costPrice: 15500,
        sellingPrice: 18000,
        stock: 48,
        minStockAlert: 10,
        unit: "Pouch",
        sku: "RET-002",
        description: "Minyak goreng kelapa sawit jernih 1L",
      },
      {
        name: "Air Mineral Botol 600ml",
        categoryName: "Minuman & Snack",
        costPrice: 2200,
        sellingPrice: 4000,
        stock: 120,
        minStockAlert: 24,
        unit: "Botol",
        sku: "RET-003",
        description: "Air mineral pegunungan kemasan botol 600ml",
      },
      {
        name: "Deterjen Cair 750ml",
        categoryName: "Kebutuhan Rumah Tangga",
        costPrice: 16000,
        sellingPrice: 21000,
        stock: 35,
        minStockAlert: 6,
        unit: "Pouch",
        sku: "RET-004",
        description: "Deterjen cair konsentrat wangi tahan lama",
      },
    ],
  },

  salon: {
    industry: "salon",
    defaultPaperSize: "58mm",
    defaultTaxPercentage: 0,
    supportsTables: false,
    defaultTableCount: 0,
    defaultReceiptFooter: "Terima kasih atas kepercayaan Anda! Booking sesi berikutnya via WhatsApp kami.",
    sampleShopPlaceholder: "Contoh: Gentleman Barbershop & Studio",
    cashierRoleHint: "Resepsionis / kasir yang mengelola booking jadwal & pembayaran layanan",
    categories: [
      { id: "cat_sal_potong", name: "Potong & Styling", color: "purple" },
      { id: "cat_sal_treatment", name: "Perawatan Rambut", color: "amber" },
      { id: "cat_sal_beauty", name: "Nail & Beauty", color: "rose" },
      { id: "cat_sal_produk", name: "Produk Haircare", color: "blue" },
    ],
    sampleProducts: [
      {
        name: "Gentleman Haircut + Cuci",
        categoryName: "Potong & Styling",
        costPrice: 10000,
        sellingPrice: 45000,
        stock: 999,
        minStockAlert: 0,
        unit: "Sesi",
        sku: "SAL-001",
        description: "Potong rambut rapi, pijat kepala ringan, cuci & styling",
      },
      {
        name: "Creambath Spa Aromaterapi",
        categoryName: "Perawatan Rambut",
        costPrice: 25000,
        sellingPrice: 85000,
        stock: 999,
        minStockAlert: 0,
        unit: "Sesi",
        sku: "SAL-002",
        description: "Perawatan nutrisi rambut 45 menit + pijat bahu",
      },
      {
        name: "Hair Coloring Basic",
        categoryName: "Perawatan Rambut",
        costPrice: 55000,
        sellingPrice: 175000,
        stock: 999,
        minStockAlert: 0,
        unit: "Sesi",
        sku: "SAL-003",
        description: "Pewarnaan rambut natural dengan vitamin pelindung",
      },
      {
        name: "Waterbased Pomade 100g",
        categoryName: "Produk Haircare",
        costPrice: 35000,
        sellingPrice: 65000,
        stock: 20,
        minStockAlert: 5,
        unit: "Pcs",
        sku: "SAL-004",
        description: "Pomade strong hold mudah dibilas wangi segar",
      },
    ],
  },

  laundry: {
    industry: "laundry",
    defaultPaperSize: "58mm",
    defaultTaxPercentage: 0,
    supportsTables: false,
    defaultTableCount: 0,
    defaultReceiptFooter: "Simpan nota ini saat pengambilan cucian. Komplain maksimal 1x24 jam setelah diambil.",
    sampleShopPlaceholder: "Contoh: Clean & Fresh Laundry Kiloan",
    cashierRoleHint: "Admin kasir penerima cucian, timbangan & penyerahan nota",
    categories: [
      { id: "cat_lnd_kiloan", name: "Cuci Kiloan", color: "teal" },
      { id: "cat_lnd_satuan", name: "Cuci Satuan", color: "blue" },
      { id: "cat_lnd_sepatu", name: "Cuci Sepatu & Tas", color: "amber" },
      { id: "cat_lnd_karpet", name: "Karpet & Bedcover", color: "purple" },
    ],
    sampleProducts: [
      {
        name: "Cuci Kering Setrika Reguler (2 Hari)",
        categoryName: "Cuci Kiloan",
        costPrice: 3000,
        sellingPrice: 7000,
        stock: 999,
        minStockAlert: 0,
        unit: "Kg",
        sku: "LND-001",
        description: "Layanan cuci lipat setrika rapi wangi parfum premium",
      },
      {
        name: "Cuci Kering Setrika Express (6 Jam)",
        categoryName: "Cuci Kiloan",
        costPrice: 4500,
        sellingPrice: 12000,
        stock: 999,
        minStockAlert: 0,
        unit: "Kg",
        sku: "LND-002",
        description: "Proses kilat selesai di hari yang sama",
      },
      {
        name: "Cuci Bedcover Besar (King)",
        categoryName: "Karpet & Bedcover",
        costPrice: 12000,
        sellingPrice: 35000,
        stock: 999,
        minStockAlert: 0,
        unit: "Pcs",
        sku: "LND-003",
        description: "Cuci khusus bedcover ukuran besar anti apek",
      },
      {
        name: "Deep Clean Sepatu Sneakers",
        categoryName: "Cuci Sepatu & Tas",
        costPrice: 10000,
        sellingPrice: 35000,
        stock: 999,
        minStockAlert: 0,
        unit: "Pasang",
        sku: "LND-004",
        description: "Pembersihan menyeluruh upper, midsole & insole",
      },
    ],
  },

  universal: {
    industry: "universal",
    defaultPaperSize: "58mm",
    defaultTaxPercentage: 0,
    supportsTables: false,
    defaultTableCount: 0,
    defaultReceiptFooter: "Terima kasih atas kunjungan dan kepercayaan Anda!",
    sampleShopPlaceholder: "Contoh: Usaha Mandiri Jaya",
    cashierRoleHint: "Kasir / admin penjualan harian toko Anda",
    categories: [
      { id: "cat_uni_produk", name: "Produk Utama", color: "emerald" },
      { id: "cat_uni_jasa", name: "Jasa & Layanan", color: "purple" },
      { id: "cat_uni_paket", name: "Paket & Bundling", color: "amber" },
      { id: "cat_uni_lain", name: "Lain-lain", color: "slate" },
    ],
    sampleProducts: [
      {
        name: "Produk Unggulan A",
        categoryName: "Produk Utama",
        costPrice: 15000,
        sellingPrice: 25000,
        stock: 50,
        minStockAlert: 10,
        unit: "Pcs",
        sku: "UNI-001",
        description: "Contoh produk unggulan siap edit atau hapus kapan saja",
      },
      {
        name: "Produk Unggulan B",
        categoryName: "Produk Utama",
        costPrice: 30000,
        sellingPrice: 45000,
        stock: 30,
        minStockAlert: 5,
        unit: "Pcs",
        sku: "UNI-002",
        description: "Contoh produk kedua untuk tes transaksi POS",
      },
      {
        name: "Layanan Jasa Standar",
        categoryName: "Jasa & Layanan",
        costPrice: 10000,
        sellingPrice: 50000,
        stock: 999,
        minStockAlert: 0,
        unit: "Layanan",
        sku: "UNI-003",
        description: "Contoh layanan jasa usaha Anda",
      },
    ],
  },
};

export function generateDefaultPin(index: number): string {
  const presets = ["1234", "2580", "3690", "4567", "5678", "6789", "7890", "8520", "9630", "1470"];
  return presets[index % presets.length];
}
