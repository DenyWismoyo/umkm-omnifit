# 📋 Master Product Requirements Document (PRD v2.0) — POS UMKM Pro

> **Dokumen:** Single Source of Truth — Penyempurnaan Tahap Lanjutan (Fase 4–7)  
> **Produk:** POS UMKM Pro (Cloud Multi-Industri & White-Label SaaS)  
> **Repositori:** `DenyWismoyo/umkm-omnifit` (`D:\Project\pos-umkm`)  
> **Stack Utama:** Next.js 16 (App Router + Turbopack), React 19, TypeScript 5, Tailwind CSS 4, Firebase Auth/Firestore/Storage, Cloud Functions v2, App Hosting, Mayar API V2, Gemini Flash Lite.

---

## 🎯 Ringkasan Eksekutif

- **Baseline v2.0 Sudah Live & Hardened:** Seluruh 6 paket industri (F&B, Coffee Shop, Retail, Salon, Laundry, Universal), White-Label Custom Domain, Sprint 1–3 Security Hardening (Custom Token Kasir, isolasi `public_storefronts`, fail-closed Mayar Webhook, HMAC `__plan`, scrypt PIN, reset sandi HP Opsi A & B, Idle Auto-Lock, Vitest + CI), dan penyederhanaan navigasi 3 perangkat (`Ctrl+K` + bottom bar khusus kasir) sudah rilis di produksi.
- **Temuan Audit Codebase Nyata (Knip & Kompleksitas):** Ditemukan **11 unused dependencies**, **4 file orphan/duplikat di `src/`**, **41 unused exports**, serta **8 file monolitik berukuran > 1.000 baris** (terbesar `src/services/firestore.ts`: 2.338 baris).
- **Fokus Tahap Lanjutan (v2.1 – v3.0):** Mengubah `pos-umkm` dari aplikasi kaya fitur menjadi produk komersial **anti-slop, tahan offline di lapangan, siap multi-cabang (outlet), dan teruji E2E otomatis**.
- **Guardrail Pengembangan:** Seluruh iterasi wajib mematuhi `.agents/rules/anti-ai-slop.md`, `.agents/rules/pos-umkm-business-rules.md`, dan `.agents/rules/mobile-first-borderless-ui.md`.

---

## 1. Status Baseline Saat Ini (v2.0 — Terverifikasi di Produksi)

| Modul / Domain | Status | Cakupan yang Sudah Live |
| :--- | :---: | :--- |
| **Core POS & Kasir** | ✅ Live | Keranjang, varian/modifier, grosir, diskon, pajak inclusive/exclusive, service charge, pembulatan, open bill/split bill, shift laci kas, cetak thermal Bluetooth 58/80mm, QRIS dinamis |
| **6 Paket Industri** | ✅ Live | F&B (Pesanan Dapur, Meja & QR Self-Order, Bahan Baku, HPP), Coffee Shop (Barista, Resep, Loyalty Stamp), Retail (Barcode, PO, Stok), Salon (Booking, Kapster, Servis), Laundry (Antrean, Timbang, Kurir, Public Tracking), Universal |
| **Keamanan & Multi-Tenant (Sprint 1)** | ✅ Live | Custom Token Kasir (`tenantOwnerUid` + `cashierId` + brute-force lockout), Storage ownership & MIME guard, `public_storefronts` non-PII, fail-closed `paymentWebhook` (GCP Secret Manager), HMAC-SHA256 `__plan` cookie, verified API auth |
| **Auth & RBAC Standar OWASP (Sprint 2)** | ✅ Live | Login Google / Email / No. HP+Sandi / SMS OTP, Reset Sandi HP (Opsi A SMS OTP & Opsi B Email Pemulihan + Super Admin), email verification, scrypt PIN, guard `ownerPin`, role `supervisor`, Idle Auto-Lock Kasir, Tab Keamanan Akun |
| **Quality Gate & UX 3 Perangkat (Sprint 3+)** | ✅ Live | Error boundaries (`global-error`, `(app)/error`, `not-found`), CSP/HSTS, Vitest (11 unit tests), Playwright config, GitHub Actions CI + Gitleaks, navigasi ringkas 3 perangkat + `Ctrl+K` Quick Jump |

---

## 2. Diagnosa Teknis & Hutang "AI Slop" Saat Ini (Hasil Audit Knip)

Data faktual berikut menjadi target langsung **Fase 4**:

### 2.1 Dependensi Menganggur (`package.json`) — 11 Paket (+1 DevDep)
- **Drag & Drop tidak terpakai:** `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`
- **Radix Primitives tidak terpakai:** `@radix-ui/react-dropdown-menu`, `@radix-ui/react-popover`, `@radix-ui/react-select`, `@radix-ui/react-tooltip`
- **Query / Util tidak terpakai:** `@tanstack/react-query`, `@tanstack/react-query-devtools`, `date-fns`, `qrcode`, `@types/qrcode`
- **Dampak:** Membebani waktu `npm ci`, menambah *attack surface* (CVE npm audit), dan membingungkan agen AI saat memilih library.

### 2.2 File Orphan / Duplikat di `src/` — 4 File
- `src/components/shared/data-display/MetricCard.tsx` (duplikat `StatCard.tsx`)
- `src/components/shared/layout/PageHeader.tsx` (duplikat `components/common/PageHeader.tsx`)
- `src/data/academy/articles.ts` (digantikan folder modular `src/data/academy/categories/`)
- `src/data/hppRecipeTemplates.ts` (digantikan folder modular `src/data/hpp/categories/`)

### 2.3 File Monolitik Terbesar (> 950 Baris)
| File | Baris | Risiko & Target Pecah Modul |
| :--- | :---: | :--- |
| `src/services/firestore.ts` | **2.338** | Pecah per domain di `src/services/firestore/` (`shop.ts`, `products.ts`, `transactions.ts`, `shifts.ts`, `customers.ts`, `industries/*.ts`) + barrel `index.ts` agar import lama tidak pecah |
| `src/app/(app)/hpp/page.tsx` | **1.561** | Ekstrak kalkulator BEP, form bahan, dan daftar resep ke `src/components/hpp/` |
| `src/app/(app)/pos/page.tsx` | **1.515** | Ekstrak `PosProductGrid`, `PosCartPanel`, `PosToolbar`, dan hook `usePosCheckout` |
| `src/app/(public)/login/page.tsx` | **1.327** | Ekstrak `OwnerAuthForm`, `PhoneResetPanel`, `CashierPinPad`, `LoginShowcasePanel` |
| `src/app/(app)/(fnb)/tables/page.tsx` | **1.140** | Ekstrak floor plan & editor meja ke komponen terpisah |
| `src/app/(app)/reports/page.tsx` | **1.120** | Ekstrak tab Laba/Rugi, Analisa AI, Rekap Shift, dan Export Excel |
| `src/context/AuthContext.tsx` | **1.092** | Ekstrak helper auth methods & subscription derivation ke hook terpisah |
| `src/app/(app)/products/page.tsx` | **1.084** | Ekstrak modal restok, kategori, dan filter toolbar |

### 2.4 Export Legacy Berisiko di Client (`src/services/firestore.ts`)
- Fungsi client lama (`initTrialSubscription`, `activateProSubscription`, `updateUserIndustry`, `updatePaymentTransaction`) sudah tidak boleh dipanggil dari client karena proteksi `firestore.rules` — wajib dihapus agar tidak membingungkan developer/agen.

---

## 3. Roadmap Penyempurnaan Tahap Lanjutan (Fase 4 – Fase 7)

```mermaid
flowchart LR
    F4["Fase 4 (v2.1)<br/>Codebase Deslopping<br/>& Modular Refactor"] --> F5["Fase 5 (v2.2)<br/>Offline-First POS<br/>& Hardware Reliability"]
    F5 --> F6["Fase 6 (v2.5)<br/>Multi-Outlet / Cabang<br/>& Transfer Stok"]
    F6 --> F7["Fase 7 (v3.0)<br/>Observability, Full E2E<br/>& Enterprise API"]
```

---

### 🔧 Fase 4 (v2.1): Codebase Deslopping, Pembersihan Dependensi & Modularisasi
**Tujuan:** Menurunkan *bundle size*, menihilkan *dead code*, dan membuat seluruh kode mudah dirawat agen AI maupun tim engineer manusia.

- **Scope Pekerjaan:**
  1. Hapus **11 unused dependencies** + `@types/qrcode` dari `package.json` dan jalankan `npm audit` cleanup.
  2. Hapus **4 file orphan/duplikat** (`MetricCard.tsx`, `shared/layout/PageHeader.tsx`, `articles.ts`, `hppRecipeTemplates.ts`) serta **export legacy** di `firestore.ts`.
  3. Tambahkan step `npx knip` ke `.github/workflows/ci.yml` dan `lefthook.yml` agar nol slop baru di setiap PR.
  4. Pecah 4 file monolitik paling kritis terlebih dahulu: `src/services/firestore.ts`, `pos/page.tsx`, `login/page.tsx`, dan `reports/page.tsx` (masing-masing target ≤ 450 baris per file).
  5. Audit teks & komponen UI tersisa di halaman sekunder (`hpp`, `tables`, `orders`, `inventory`, `onboarding`, `pricing`) memakai aturan `.agents/rules/anti-ai-slop.md`.
- **Acceptance Criteria (DoD):**
  - `npx knip` melaporkan **0 unused files** & **0 unused dependencies**.
  - Tidak ada file baru/hasil refactor melebihi **500 baris**.
  - `npm run typecheck`, `npm test`, dan `npm run build` lulus 100%.

---

### 📡 Fase 5 (v2.2): Offline-First POS & Ketahanan Operasional Lapangan
**Tujuan:** Kasir UMKM tetap bisa melayani antrean pelanggan dengan lancar meski koneksi WiFi/seluler toko terputus 10–60 menit.

- **Scope Pekerjaan:**
  1. Aktifkan **Firestore IndexedDB Persistent Cache** (`persistentLocalCache` + `persistentMultipleTabManager`) pada `src/lib/firebase.ts`.
  2. Buat **Offline Transaction Queue Indicator** di `AppNavbar` / `pos/page.tsx`: menampilkan jumlah transaksi menunggu sinkronisasi (mis. badge fungsional `2 Menunggu Sync`) + tombol retry manual.
  3. Pastikan **Auto-Lock (`IdleLockOverlay`)** dan **Switch Kasir** memiliki mode *graceful offline fallback* yang aman (tidak mengunci kasir di tengah mati internet).
  4. Tambahkan **Test Cetak & Reconnect Status** yang ringkas di toolbar POS untuk printer thermal Bluetooth 58mm/80mm dan cetak browser USB/LAN.
  5. Tambahkan unit test untuk simulasi offline queue & idempotensi `invoiceNumber` (mencegah duplikasi transaksi saat koneksi kembali).
- **Acceptance Criteria (DoD):**
  - Saat DevTools disetel *Offline*, kasir tetap bisa memilih produk, checkout tunai, mencetak struk, dan transaksi otomatis tersinkron ke Firestore begitu *Online* tanpa duplikasi stok.
  - Skor Lighthouse PWA & Performance halaman `/pos` ≥ **85**.

---

### 🏪 Fase 6 (v2.5): Multi-Outlet (Cabang) & Manajemen Stok Terpusat
**Tujuan:** Membuka segmen UMKM naik kelas & paket **Enterprise** (pemilik dengan 2–20 cabang toko).

- **Scope Pekerjaan:**
  1. **Skema Data Multi-Outlet (Backwards-Compatible):**
     - Tambah koleksi `users/{ownerUid}/outlets/{outletId}` (nama cabang, alamat, kode toko cabang, `isDefault`, `isActive`).
     - Outlet default (`default`) memetakan data toko eksisting agar **nol migrasi paksa** untuk toko 1-cabang.
     - Tambah `outletId` opsional pada `transactions`, `shifts`, `cashiers`, `products` (stok per outlet), dan Custom Token claim kasir (`outletId`).
  2. **UI Switcher Cabang:** Dropdown kompak di `AppNavbar` / `AppSidebar` khusus paket Enterprise (tersembunyi untuk toko 1-cabang agar tidak menambah clutter!).
  3. **Transfer Stok Antar Cabang:** Form mutasi keluar/masuk antar outlet dengan jejak `stock_logs` atomik.
  4. **Laporan Konsolidasi:** Filter per outlet atau "Semua Cabang" di `/dashboard` dan `/reports`.
  5. **Hardening Rules:** Pembaruan `firestore.rules` (wajib lewat `firestore-rules-author`) untuk mengisolasi kasir cabang A agar tidak bisa menulis transaksi ke cabang B.
- **Acceptance Criteria (DoD):**
  - Kasir cabang A terkunci secara kriptografis (Custom Token `outletId`) hanya pada transaksi & shift cabang A.
  - Toko 1-cabang tidak mengalami perubahan tampilan maupun performa.

---

### 📊 Fase 7 (v3.0): Observability, Full E2E Coverage & Enterprise Readiness
**Tujuan:** Memastikan stabilitas skala ratusan–ribuan tenant UMKM dengan pemantauan error otomatis dan migrasi bersih.

- **Scope Pekerjaan:**
  1. **Error Telemetry & Structured Logging:** Integrasi pelaporan error runtime (Sentry / Cloud Logging) pada `global-error.tsx`, `(app)/error.tsx`, dan seluruh API Routes + Cloud Functions.
  2. **Playwright E2E Suite di CI:** Otomatiskan pengujian 5 alur bisnis inti terhadap Firebase Emulator Suite di GitHub Actions:
     - Register Owner → Onboarding → Buat Produk
     - Login Kasir (Kode Toko + PIN) → Cek blokir `/reports` & `/settings`
     - Buka Shift → Checkout Tunai/Kasbon → Cek pengurangan stok & rekap shift
     - Void Transaksi dengan `ownerPin` → Cek stok kembali
     - QR Menu publik (`/menu/[storeCode]`) → Pesanan masuk di POS tanpa bocor PII
  3. **Migrasi & Penghapusan Koleksi Legacy:** Pindahkan sisa data `storeCodes` → `store_codes`, selaraskan `payment_transactions` vs `paymentTransactions`, dan hapus fallback legacy.
  4. **Rate Limiting Terdistribusi:** Pindahkan rate limiter in-memory di `/api/ai/*` ke Firestore TTL / Redis agar konsisten antar instance App Hosting.
  5. **Audit Keamanan Berkala:** Integrasikan `Semgrep` (`p/owasp-top-ten`, `p/nextjs`) & `Trivy` di `.github/workflows/ci.yml`.
- **Acceptance Criteria (DoD):**
  - 5/5 E2E critical flow hijau otomatis di GitHub Actions.
  - 0 temuan *Critical/High* pada `npm audit`, `Gitleaks`, dan `Semgrep`.
  - Waktu pemulihan insiden (MTTR) < 15 menit berkat structured logging & error digest.

---

## 4. Non-Goals & Anti-Goals (Batasan Ketat Anti-Slop)
- ❌ **Tidak** membuat tampilan "open price" bebas oleh kasir (melanggar Business Rule `R1`).
- ❌ **Tidak** menambahkan fitur akuntansi pembukuan ganda (jurnal debit/kredit penuh) di luar kebutuhan praktis UMKM (omset, HPP, pengeluaran, laba bersih, kasbon).
- ❌ **Tidak** mengorbankan kecepatan layar Kasir (`/pos`) demi animasi berat atau widget marketing yang tidak membantu transaksi.

---

## 5. Matriks Prioritas Eksekusi

| Fase | Target Versi | Status | Dampak Bisnis & Teknis |
| :--- | :---: | :---: | :--- |
| **Fase 4: Deslopping & Modularisasi** | `v2.1` | ✅ Selesai | Repo bersih 0 unused deps/files, `firestore.ts` dipecah 7 domain, `knip` di CI |
| **Fase 5: Offline-First POS** | `v2.2` | ✅ Selesai | IndexedDB persistence, antrean offline idempoten, auto-sync banner, offline unlock |
| **Fase 6: Multi-Outlet Enterprise** | `v2.5` | ✅ Selesai | `outlets` + `stock_transfers` atomik, Custom Token `outletId`, switcher adaptif |
| **Fase 7: Observability & E2E CI** | `v3.0` | ✅ Selesai | Distributed Firestore rate-limit AI, error telemetry, Semgrep/Trivy CI, 15 unit tests + E2E |
