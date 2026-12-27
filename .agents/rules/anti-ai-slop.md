# Rule: Anti-AI-Slop & Codebase Hygiene Standards

Aturan ini **WAJIB** dipatuhi pada seluruh perubahan kode, UI, copywriting, dan arsitektur di `POS UMKM Pro` (diadaptasi dari `miqdadbadjuber/anti-slop`, `dmmulroy/anti-slop`, `pbakaus/impeccable`, dan `knip`).

---

## S1. Nol Dead Code & Nol Dependensi Menganggur
- **DILARANG** menginstal paket npm baru tanpa pemakaian nyata di `src/`.
- **DILARANG** membuat komponen/utilitas duplikat dari modul yang sudah ada (mis. jangan buat `MetricCard` baru jika `StatCard` sudah dipakai, jangan buat 2 `PageHeader`).
- Jalankan `npx knip` sebelum menganggap pekerjaan refactor besar selesai untuk memastikan tidak ada file/export/dependency yatim (*orphan*).

## S2. Batas Ukuran File & Modularitas
- File baru di `src/` ditargetkan **≤ 400 baris** (maksimal keras **500 baris**).
- Jika menyentuh file monolitik lama (> 800 baris seperti `firestore.ts`, `pos/page.tsx`, `hpp/page.tsx`), wajib mengekstrak logika/komponen baru ke file terpisah di domain-nya — **JANGAN** terus memperbesar file monolitik.

## S3. Anti-Slop Copywriting & UI
- **DILARANG** menambahkan badge dekoratif non-fungsional di menu/kartu (*"Cerdas"*, *"Visioner"*, *"Utama"*, *"Auto"*). Badge hanya boleh menampilkan **data hidup** (mis. jumlah pesanan masuk `3`) atau **status akses nyata** (`PRO` terkunci).
- **DILARANG** menulis sub-deskripsi 2–3 kalimat berulang di `PageHeader`, dropdown profil, atau footer form yang hanya mengulang judul.
- Label menu navigasi wajib **1–2 kata tegas**; utamakan ruang data (*above the fold*) pada layar smartphone dan tablet.

## S4. Anti-Slop Logika & Komentar Kode
- **DILARANG** menulis komentar narasi dangkal yang hanya menerjemahkan sintaks (*`// Set loading to true`*, *`// Loop through items`*). Komentar hanya boleh menjelaskan **alasan bisnis, batasan keamanan, atau trade-off arsitektur**.
- **DILARANG** menulis `catch {}` kosong pada operasi finansial, autentikasi, atau mutasi stok (kecuali secara eksplisit non-blocking telemetry dengan catatan alasan).
- **DILARANG** menyisipkan data dummy/placeholder, `TODO` tanpa tiket, atau fungsi stub kosong di kode produksi.
- Gunakan tipe TypeScript eksplisit dan skema `zod` — hindari `any` baru tanpa alasan valid.

## S5. Spec-First Sebelum Fitur Besar
- Setiap fitur baru (Fase 4–7) wajib mengacu pada `docs/PRD.md` (atau spec delta di `openspec/changes/`) dan dilengkapi unit test (`vitest`) untuk logika bisnis/keamanan inti.

## S6. Kontrak Visual "Tactile Commercial Craft" (Anti-AI-Slop UI)
- **Palet 60-30-10:** Kanvas `#F6F7F9`, permukaan putih `#FFFFFF` dengan *hairline border* `#E5E7EB`, dan 1 warna brand dinamis (`--primary`). **DILARANG** memakai `indigo-*`, `purple-*`, `violet-*`, *rainbow KPI cards*, atau `bg-gradient-to-*` dekoratif di dalam halaman aplikasi.
- **Lantai Tipografi & `tabular-nums`:** **DILARANG** memakai teks mikro `text-[7px]`–`text-[10px]`. Lantai minimum adalah `11px` (`text-[11px]`) untuk metadata halus dan `12px` (`text-xs`) untuk badge/label. Seluruh nominal uang, stok, dan jam **WAJIB** menggunakan `tabular-nums`.
- **Nol Emoji UI:** **DILARANG** memakai emoji (`🎉`, `🔔`, `✨`, `⚠️`, `🎁`) di judul, tombol, empty state, atau toast — gunakan ikon Lucide monoline konsisten.
- **Ergonomi Kasir (Fitts's Law):** Tombol stepper POS minimal `36×36px` (`h-9 w-9`), CTA Bayar minimal `48px` (`h-12`), radius terkunci (`rounded-lg` kontrol, `rounded-xl` panel — tanpa `rounded-3xl` di dalam app), dan hindari `backdrop-blur` berat / `animate-pulse` permanen di tablet kasir.
- **7 Archetype Zona Terdiferensiasi:** Bedakan ritme visual sesuai peran: `/pos` (*Tactile Split Register*), `/dashboard` & `/reports` (*Quiet Financial Ledger*), `/products` & `/inventory` (*Merchant Data Workspace*), `/tables` & antrean KDS (*Live Dispatch Board*), `/debts` (*Master-Detail Ledger*), `/settings` (*2-Column Vertical Rail*), dan `/` & `/menu/[code]` (*Editorial Clean SaaS / GoFood-Familiar Menu*).
