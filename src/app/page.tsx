"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useBrand } from "@/context/BrandContext";
import {
  Store,
  Coffee,
  UtensilsCrossed,
  ShoppingBag,
  Scissors,
  Shirt,
  CheckCircle2,
  ArrowRight,
  ChevronRight,
  ShieldCheck,
  TrendingUp,
  Printer,
  Calculator,
  Users,
  QrCode,
  Smartphone,
  ChevronDown,
  Receipt,
  Check,
  Share2,
  WifiOff,
  Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SocialShareSection } from "@/components/common/SocialShareSection";

interface IndustryFeature {
  id: string;
  name: string;
  badge: string;
  icon: React.ReactNode;
  headline: string;
  description: string;
  highlights: string[];
  previewCard: {
    title: string;
    metrics: string;
    tag: string;
    sampleItem: string;
  };
}

const INDUSTRIES: IndustryFeature[] = [
  {
    id: "fnb",
    name: "Kuliner & Resto",
    badge: "F&B Pack",
    icon: <UtensilsCrossed className="h-4 w-4" />,
    headline: "Kelola Meja, Dapur & Transaksi Makan di Tempat",
    description:
      "Didesain khusus untuk restoran, rumah makan, warung makan, dan kafe keluarga. Cetak struk pesanan langsung ke dapur dan kasir.",
    highlights: [
      "Manajemen Meja & QR Dine-in Pelanggan",
      "Split Bill & Pemisahan Struk Dapur / Bar",
      "Pilihan Layanan Dine-in, Takeaway & Delivery",
      "Kalkulator HPP Porsi Makanan Otomatis",
    ],
    previewCard: {
      title: "Resto Sate Khas Solo",
      metrics: "32 Meja Terisi (88%)",
      tag: "Meja 08 • Dine-in",
      sampleItem: "1x Nasi Goreng Spesial + 1x Es Teh Manis",
    },
  },
  {
    id: "coffeeshop",
    name: "Kedai Kopi & Cafe",
    badge: "Coffee Pack",
    icon: <Coffee className="h-4 w-4" />,
    headline: "Antrian Barista Live & Kartu Stempel Digital",
    description:
      "Pantau pesanan racikan kopi secara real-time. Bangun pelanggan loyal lewat kartu stempel digital tanpa kertas.",
    highlights: [
      "Layar Antrian Barista Live (Less Sugar, Ice, Topping)",
      "Kartu Stempel Loyalty Digital Berbasis Scan QR",
      "Kalkulator HPP Kopi Presisi (Gram Espresso & Sirup)",
      "Peringatan Stok Biji Kopi & Susu Menipis",
    ],
    previewCard: {
      title: "Kopi Senja Utama",
      metrics: "Antrian 12 Cup Live",
      tag: "Barista Display • #ORD-104",
      sampleItem: "2x Aren Latte (Less Ice, 50% Sugar, Oatmilk)",
    },
  },
  {
    id: "retail",
    name: "Retail & Minimarket",
    badge: "Retail Pack",
    icon: <ShoppingBag className="h-4 w-4" />,
    headline: "Scan Barcode Cepat & Harga Grosir Bertingkat",
    description:
      "Transaksi kilat untuk minimarket, toko kelontong, frozen food, dan sembako dengan kamera HP atau barcode scanner USB.",
    highlights: [
      "Barcode Scanner Kilat (Kamera HP & Scanner Laser)",
      "Harga Grosir Bertingkat Berdasarkan Jumlah Beli",
      "Peringatan Stok Minimum & Tanggal Kadaluarsa",
      "Cetak Label Rak & Manajemen Supplier PO",
    ],
    previewCard: {
      title: "Toko Sembako Berkah",
      metrics: "542 SKU Aktif",
      tag: "Scan Cepat • Kasir 1",
      sampleItem: "3x Beras Premium 5kg (Diskon Grosir Aktif)",
    },
  },
  {
    id: "salon",
    name: "Salon & Barbershop",
    badge: "Salon Pack",
    icon: <Scissors className="h-4 w-4" />,
    headline: "Booking Stylist, Jadwal & Perhitungan Komisi",
    description:
      "Atur jadwal kapster, antrian pelanggan salon, dan hitung bagi hasil jasa staf secara otomatis serta transparan.",
    highlights: [
      "Manajemen Booking & Antrian Stylist / Kapster",
      "Kalkulator Komisi Staf & Tips Kasir Otomatis",
      "Paket Layanan Treatment & Penjualan Produk Haircare",
      "Riwayat Perawatan & Preferensi Pelanggan",
    ],
    previewCard: {
      title: "Gentleman Barbershop",
      metrics: "8 Booking Hari Ini",
      tag: "Slot 14:00 • Kapster Dimas",
      sampleItem: "1x Gentleman Cut + Pomade Styling",
    },
  },
  {
    id: "laundry",
    name: "Laundry Kiloan",
    badge: "Laundry Pack",
    icon: <Shirt className="h-4 w-4" />,
    headline: "Timbangan Desimal Presisi & Tracking Status Cuci",
    description:
      "Hitung tarif kiloan akurat (misal 3,75 kg) dan pantau status cucian mulai dari cuci, kering, setrika hingga siap antar.",
    highlights: [
      "Kalkulator Timbangan Desimal (Tarif per 0,1 kg)",
      "Pelacakan Status Publik: Cuci → Kering → Setrika → Siap",
      "Cetak Nota Struk Mini & Label Rak Penyimpanan",
      "Catatan Parfum & Layanan Antar-Jemput Kurir",
    ],
    previewCard: {
      title: "Clean & Fresh Laundry",
      metrics: "18 Nota Proses Cuci",
      tag: "Rak A3 • Kiloan Ekspres",
      sampleItem: "3.85 Kg Cuci Setrika (Parfum Lavender)",
    },
  },
  {
    id: "universal",
    name: "Universal UMKM",
    badge: "Universal Pack",
    icon: <Store className="h-4 w-4" />,
    headline: "Kasir Serbaguna untuk Segala Jenis Toko & Jasa",
    description:
      "Solusi kasir lengkap dengan pembukuan kasbon pelanggan, cetak struk thermal, laporan laba rugi, dan transaksi QRIS instan.",
    highlights: [
      "Buku Kasbon & Catatan Piutang Pelanggan",
      "Cetak Struk Thermal Bluetooth 58mm & 80mm",
      "Laporan Omzet, Laba Bersih & Pengeluaran Harian",
      "Tetap Jalan Saat Offline & Auto-Sync Cloud",
    ],
    previewCard: {
      title: "Usaha Mandiri Jaya",
      metrics: "Omzet Rp 3.450.000 Hari Ini",
      tag: "Sesi Kasir Aktif",
      sampleItem: "Pembayaran QRIS Terverifikasi Instan",
    },
  },
];

const CORE_CAPABILITIES = [
  {
    icon: Calculator,
    title: "Kalkulator HPP & Resep",
    description:
      "Hitung modal bahan baku per porsi hingga satuan gram atau mililiter agar harga jual dan margin tetap terkontrol.",
  },
  {
    icon: Receipt,
    title: "Buku Kasbon & Cicilan",
    description:
      "Catat piutang pelanggan tetap, terima pembayaran bertahap, dan kirim pengingat tagihan langsung via WhatsApp.",
  },
  {
    icon: Printer,
    title: "Struk Thermal & QRIS",
    description:
      "Mendukung printer Bluetooth 58mm & 80mm dengan QRIS langsung pada struk kasir untuk transaksi non-tunai.",
  },
  {
    icon: WifiOff,
    title: "Kasir Tahan Offline",
    description:
      "Saat internet toko putus, transaksi tetap tercatat aman di perangkat dan tersinkronisasi otomatis begitu online.",
  },
  {
    icon: Building2,
    title: "Staf PIN & Multi-Cabang",
    description:
      "Kasir masuk memakai Kode Toko & PIN 6-digit terisolasi per cabang, lengkap dengan serah terima shift dan transfer stok.",
  },
  {
    icon: Smartphone,
    title: "Satu Akun di HP, Tablet & PC",
    description:
      "Berjalan ringan sebagai PWA di Android, iOS, tablet kasir, maupun desktop tanpa perlu instalasi rumit.",
  },
];

const FAQS = [
  {
    q: "Apakah POS UMKM Pro bisa digunakan di HP / Smartphone?",
    a: "Ya. POS UMKM Pro dirancang sebagai Progressive Web App (PWA) responsif untuk smartphone Android, iPhone, tablet kasir, hingga laptop dan PC desktop.",
  },
  {
    q: "Apakah printer struk thermal Bluetooth didukung?",
    a: "Ya. Anda dapat mencetak struk kasir ke printer thermal Bluetooth maupun USB ukuran kertas standar 58mm dan 80mm.",
  },
  {
    q: "Bagaimana cara kerja Trial 30 Hari Gratis?",
    a: "Setiap akun baru langsung memperoleh akses penuh selama 30 hari tanpa kartu kredit untuk mencoba kasir, kalkulator HPP, modul industri, dan kasbon.",
  },
  {
    q: "Bisakah saya mengganti jenis industri usaha nanti?",
    a: "Bisa kapan saja melalui menu profil atau pengaturan toko, tanpa kehilangan data transaksi sebelumnya.",
  },
  {
    q: "Apakah kasir staf bisa login tanpa mengetahui password pemilik?",
    a: "Ya. Pemilik cukup membagikan Kode Toko dan PIN 6-digit kasir. Sesi kasir terisolasi ketat sehingga tidak dapat membuka laporan laba bersih atau pengaturan pemilik.",
  },
];

export default function LandingPage() {
  const { user, loading } = useAuth();
  const brand = useBrand();
  const router = useRouter();
  const [activeIndustryId, setActiveIndustryId] = useState("fnb");
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [isYearlyBilling, setIsYearlyBilling] = useState(false);

  const isBrandLandingRedirect =
    brand.mode === "custom_domain" || brand.mode === "dedicated";

  useEffect(() => {
    if (!isBrandLandingRedirect) return;
    if (brand.landingMode === "menu" && brand.storeCode) {
      router.replace(`/menu/${encodeURIComponent(brand.storeCode)}`);
    } else {
      router.replace("/login");
    }
  }, [isBrandLandingRedirect, brand.landingMode, brand.storeCode, router]);

  if (isBrandLandingRedirect) {
    return (
      <div className="min-h-screen bg-[#FAFAF8] text-slate-900 flex flex-col items-center justify-center p-6 text-center gap-4">
        {brand.logoUrl ? (
          <img
            src={brand.logoUrl}
            alt={brand.appName}
            className="h-14 w-14 rounded-xl object-contain bg-white p-2 border border-slate-200"
          />
        ) : (
          <div
            className="flex h-14 w-14 items-center justify-center rounded-xl text-white"
            style={{ backgroundColor: brand.primaryColor }}
          >
            <Store className="h-7 w-7" />
          </div>
        )}
        <div className="space-y-1">
          <h1 className="text-lg font-bold tracking-tight">{brand.appName}</h1>
          <p className="text-xs text-slate-500">Menyiapkan portal aplikasi...</p>
        </div>
      </div>
    );
  }

  const activeIndustry =
    INDUSTRIES.find((ind) => ind.id === activeIndustryId) || INDUSTRIES[0];

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-slate-900 selection:bg-emerald-600 selection:text-white font-sans overflow-x-hidden">
      {/* 1. CLEAN EDITORIAL TOP NAVBAR */}
      <header className="sticky top-0 z-50 bg-[#FAFAF8]/95 border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-emerald-600 flex items-center justify-center text-white">
              <Store className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <span className="text-base font-bold tracking-tight text-slate-900 block">
                POS UMKM <span className="text-emerald-700">Pro</span>
              </span>
              <span className="text-[11px] text-slate-500 font-medium">
                by Omnifit Cloud
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#industri" className="hover:text-slate-950 transition-colors">
              Modul Usaha
            </a>
            <a href="#fitur" className="hover:text-slate-950 transition-colors">
              Fitur
            </a>
            <a href="#harga" className="hover:text-slate-950 transition-colors">
              Harga
            </a>
            <a href="#share" className="hover:text-slate-950 transition-colors inline-flex items-center gap-1">
              <Share2 className="h-3.5 w-3.5 text-slate-400" />
              <span>Bagikan</span>
            </a>
            <a href="#faq" className="hover:text-slate-950 transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2">
            {!loading && user ? (
              <Link href="/dashboard">
                <Button size="default" className="gap-1.5 font-semibold">
                  <span>Ke Dashboard</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="default" className="text-slate-700 font-medium">
                    Masuk
                  </Button>
                </Link>
                <Link href="/onboarding?mode=trial">
                  <Button size="default" className="gap-1 font-semibold">
                    <span>Coba 30 Hari</span>
                    <ChevronRight className="h-4 w-4 hidden sm:inline" />
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* 2. EDITORIAL HERO SECTION (Warm Paper, Zero Glow Orbs) */}
      <section className="pt-12 sm:pt-20 pb-14 sm:pb-20 border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="max-w-3xl mx-auto text-center space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-slate-200 text-slate-700 text-xs font-medium">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              <span>Sistem Kasir Cloud & Offline-Ready untuk UMKM Indonesia</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-bold text-slate-950 tracking-tight leading-[1.12]">
              Mesin kasir cepat, stok presisi, dan laporan laba rugi dalam satu layar.
            </h1>

            <p className="text-slate-600 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed">
              Dirancang untuk kuliner, kedai kopi, retail, salon, dan laundry. Dilengkapi kalkulator HPP resep, buku kasbon, cetak struk thermal QRIS, dan mode offline.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link href="/onboarding?mode=trial" className="w-full sm:w-auto">
                <Button size="lg" className="w-full sm:w-auto h-12 px-6 text-sm font-semibold gap-2">
                  <span>Mulai Trial 30 Hari Gratis</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/login?tab=cashier" className="w-full sm:w-auto">
                <Button
                  size="lg"
                  variant="outline"
                  className="w-full sm:w-auto h-12 px-6 text-sm font-semibold bg-white gap-2"
                >
                  <QrCode className="h-4 w-4 text-emerald-700" />
                  <span>Masuk dengan Kode Toko</span>
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Tanpa kartu kredit
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Siap pakai kurang dari 1 menit
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                HP, Tablet & Desktop
              </span>
            </div>
          </div>

          {/* Crisp Product Preview Card (Stripe / Square Clean Ledger Style) */}
          <div className="max-w-5xl mx-auto rounded-xl border border-slate-200 bg-white shadow-[0_4px_20px_rgba(15,23,42,0.06)] overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs">
              <div className="flex items-center gap-2 text-slate-500 font-mono">
                <Store className="h-3.5 w-3.5 text-emerald-700" />
                <span>umkm.omnifit.cloud/dashboard</span>
              </div>
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                <span className="h-2 w-2 rounded-full bg-emerald-600" />
                Sinkron Cloud Aktif
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
              <div className="p-5 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Omzet Hari Ini</span>
                  <TrendingUp className="h-4 w-4 text-emerald-700" />
                </div>
                <div className="text-2xl font-bold text-slate-950 num-tabular">
                  Rp 4.850.000
                </div>
                <p className="text-xs text-emerald-700 font-medium num-tabular">
                  +18,4% dibanding kemarin • 48 transaksi
                </p>
              </div>

              <div className="p-5 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Antrian & Pesanan Live</span>
                  <Coffee className="h-4 w-4 text-amber-600" />
                </div>
                <div className="text-2xl font-bold text-slate-950 num-tabular">
                  6 Pesanan Aktif
                </div>
                <p className="text-xs text-slate-500">
                  2x Kopi Susu Aren • 1x Croissant Butter
                </p>
              </div>

              <div className="p-5 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Perangkat Kasir</span>
                  <Printer className="h-4 w-4 text-slate-500" />
                </div>
                <div className="text-2xl font-bold text-slate-950">
                  Thermal 58mm
                </div>
                <p className="text-xs text-slate-500">
                  Auto-print struk & QRIS siap digunakan
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. MULTI-INDUSTRY SECTION */}
      <section id="industri" className="py-16 sm:py-20 bg-white border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              6 Modul Industri
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
              Alur kerja kasir yang menyesuaikan jenis usaha Anda.
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Pilih profil bisnis saat pendaftaran; navigasi, formulir, dan layar operasional langsung menyesuaikan secara otomatis.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {INDUSTRIES.map((ind) => {
              const isActive = ind.id === activeIndustryId;
              return (
                <button
                  key={ind.id}
                  type="button"
                  onClick={() => setActiveIndustryId(ind.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                    isActive
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-slate-950"
                  }`}
                >
                  {ind.icon}
                  <span>{ind.name}</span>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#FAFAF8] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <span className="inline-block text-xs font-semibold px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                {activeIndustry.badge}
              </span>
              <h3 className="text-xl sm:text-2xl font-bold text-slate-950 leading-snug">
                {activeIndustry.headline}
              </h3>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {activeIndustry.description}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {activeIndustry.highlights.map((h, i) => (
                  <div key={i} className="flex items-start gap-2 text-sm text-slate-700">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{h}</span>
                  </div>
                ))}
              </div>

              <div className="pt-2">
                <Link href={`/onboarding?mode=trial&industry=${activeIndustry.id}`}>
                  <Button size="lg" className="gap-2">
                    <span>Coba Modul {activeIndustry.name}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 text-xs">
                  <span className="font-semibold text-slate-800">{activeIndustry.previewCard.title}</span>
                  <span className="text-emerald-700 font-mono font-semibold">{activeIndustry.previewCard.tag}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Status Operasional</span>
                  <div className="text-lg font-bold text-slate-950 mt-0.5 num-tabular">
                    {activeIndustry.previewCard.metrics}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-3 text-xs text-slate-700 border border-slate-200/80">
                  <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 block mb-1">
                    Contoh Transaksi
                  </span>
                  {activeIndustry.previewCard.sampleItem}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. CORE CAPABILITIES (Structured Editorial Grid, Hairline Dividers) */}
      <section id="fitur" className="py-16 sm:py-20 border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Fondasi Operasional
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
              Fokus pada hal yang benar-benar dipakai kasir dan pemilik setiap hari.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {CORE_CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.title}
                  className="rounded-xl bg-white border border-slate-200 p-5 space-y-3"
                >
                  <div className="h-10 w-10 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-950">{cap.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{cap.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. TRANSPARENT PRICING */}
      <section id="harga" className="py-16 sm:py-20 bg-white border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                Harga Transparan
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
                Mulai gratis 30 hari, lanjutkan hanya jika cocok.
              </h2>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 border border-slate-200 self-start">
              <button
                type="button"
                onClick={() => setIsYearlyBilling(false)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  !isYearlyBilling ? "bg-white text-slate-950 shadow-2xs" : "text-slate-600"
                }`}
              >
                Bulanan
              </button>
              <button
                type="button"
                onClick={() => setIsYearlyBilling(true)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  isYearlyBilling ? "bg-white text-slate-950 shadow-2xs" : "text-slate-600"
                }`}
              >
                <span>Tahunan</span>
                <span className="text-[11px] text-emerald-700 font-semibold">-20%</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Trial */}
            <div className="rounded-xl bg-[#FAFAF8] border border-slate-200 p-6 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div>
                  <span className="text-xs font-semibold text-slate-500">Mulai Sekarang</span>
                  <h3 className="text-lg font-bold text-slate-950 mt-0.5">Trial 30 Hari</h3>
                </div>
                <div className="text-3xl font-bold text-slate-950 num-tabular">
                  Rp 0 <span className="text-xs font-normal text-slate-500">/ 30 hari</span>
                </div>
                <p className="text-sm text-slate-600">
                  Akses penuh seluruh fitur modul industri tanpa kartu kredit.
                </p>
                <ul className="space-y-2 text-sm text-slate-700 pt-2">
                  <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600 shrink-0" /><span>6 Modul Industri Lengkap</span></li>
                  <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600 shrink-0" /><span>Cetak Struk Thermal & QRIS</span></li>
                  <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600 shrink-0" /><span>Kalkulator HPP & Kasbon</span></li>
                  <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600 shrink-0" /><span>Mode Offline + Auto-Sync</span></li>
                </ul>
              </div>
              <Link href="/onboarding?mode=trial" className="block">
                <Button variant="outline" size="lg" className="w-full bg-white">
                  Coba Gratis 30 Hari
                </Button>
              </Link>
            </div>

            {/* PRO */}
            <div className="rounded-xl bg-white border-2 border-emerald-600 p-6 flex flex-col justify-between space-y-6 relative">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-semibold text-emerald-700">Paling Populer</span>
                    <h3 className="text-lg font-bold text-slate-950 mt-0.5">PRO UMKM</h3>
                  </div>
                </div>
                <div className="text-3xl font-bold text-slate-950 num-tabular">
                  {isYearlyBilling ? "Rp 39.000" : "Rp 49.000"}
                  <span className="text-xs font-normal text-slate-500"> / bulan</span>
                </div>
                <p className="text-sm text-slate-600">
                  Tanpa batas produk dan transaksi untuk operasional harian toko.
                </p>
                <ul className="space-y-2 text-sm text-slate-700 pt-2">
                  <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600 shrink-0" /><span>Semua Fitur Trial 30 Hari</span></li>
                  <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600 shrink-0" /><span>Produk & Transaksi Tanpa Batas</span></li>
                  <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600 shrink-0" /><span>Hingga 5 Akun Staf Kasir Terisolasi</span></li>
                  <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600 shrink-0" /><span>Laporan Keuangan & Ekspor Excel/CSV</span></li>
                  <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600 shrink-0" /><span>Dukungan Prioritas WhatsApp</span></li>
                </ul>
              </div>
              <Link href="/login" className="block">
                <Button size="lg" className="w-full">
                  Pilih Paket PRO
                </Button>
              </Link>
            </div>

            {/* Enterprise */}
            <div className="rounded-xl bg-[#FAFAF8] border border-slate-200 p-6 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div>
                  <span className="text-xs font-semibold text-slate-500">Multi-Cabang</span>
                  <h3 className="text-lg font-bold text-slate-950 mt-0.5">Enterprise / Cabang</h3>
                </div>
                <div className="text-3xl font-bold text-slate-950 num-tabular">
                  Rp 149.000 <span className="text-xs font-normal text-slate-500">/ bulan</span>
                </div>
                <p className="text-sm text-slate-600">
                  Untuk bisnis multi-outlet dan waralaba yang butuh kontrol cabang terpusat.
                </p>
                <ul className="space-y-2 text-sm text-slate-700 pt-2">
                  <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600 shrink-0" /><span>Semua Fitur Paket PRO</span></li>
                  <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600 shrink-0" /><span>Multi-Outlet & Transfer Stok Atomik</span></li>
                  <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600 shrink-0" /><span>Kasir & Staf Tanpa Batas</span></li>
                  <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600 shrink-0" /><span>White-Label Branding & Custom Domain</span></li>
                </ul>
              </div>
              <Link href="/login" className="block">
                <Button variant="outline" size="lg" className="w-full bg-white">
                  Hubungi Tim Enterprise
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 6. FAQ */}
      <section id="faq" className="py-16 sm:py-20 border-b border-slate-200/80">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">FAQ</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
              Pertanyaan yang sering diajukan
            </h2>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={idx}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-semibold text-sm sm:text-base text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-slate-400 shrink-0 transition-transform ${
                        isOpen ? "rotate-180 text-emerald-700" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. SOCIAL SHARE */}
      <SocialShareSection />

      {/* 8. FINAL CTA STRIP */}
      <section className="py-16 max-w-6xl mx-auto px-4 sm:px-6">
        <div className="rounded-xl bg-slate-900 text-white p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Siap merapikan kasir, stok, dan laba usaha Anda?
            </h2>
            <p className="text-sm sm:text-base text-slate-300">
              Coba penuh selama 30 hari gratis. Setup kurang dari 1 menit langsung dari browser.
            </p>
          </div>
          <div className="shrink-0">
            <Link href="/onboarding?mode=trial">
              <Button size="lg" className="h-12 px-6 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold gap-2">
                <span>Daftar Gratis 30 Hari</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* 9. FOOTER */}
      <footer className="border-t border-slate-200 bg-white py-10 text-slate-500 text-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-md bg-emerald-600 flex items-center justify-center text-white">
              <Store className="h-4 w-4" />
            </div>
            <span className="font-semibold text-slate-900">POS UMKM Pro</span>
            <span className="text-slate-400">• umkm.omnifit.cloud</span>
          </div>

          <div className="flex flex-wrap items-center gap-5 font-medium text-slate-600">
            <a href="#industri" className="hover:text-slate-950">Modul Usaha</a>
            <a href="#fitur" className="hover:text-slate-950">Fitur</a>
            <a href="#harga" className="hover:text-slate-950">Harga</a>
            <a href="#share" className="hover:text-slate-950">Bagikan</a>
            <Link href="/login" className="hover:text-slate-950">Login Kasir</Link>
          </div>

          <div className="text-slate-400">
            © 2026 POS UMKM Pro • Omnifit Cloud
          </div>
        </div>
      </footer>
    </div>
  );
}
