# Adaptasi UI FigCraft ke Project Next.js `cpns-tryout`

**Tanggal:** 2026-12-11
**Status:** Disetujui User

## Tujuan
Menyelaraskan seluruh lapisan visual & UI project Next.js `/home/catur/Projects/Typescript/cpns-tryout` agar mengikuti desain baru di FigCraft (`cpns-landing.figcraft`), sambil mempertahankan **100% skema database Prisma, parser CSV+ZIP, aturan paket/gating, API backend, dan engine CAT existing**.

## Batasan Teknis
- `prisma/schema.prisma`, `src/lib/csv-import.ts`, `src/lib/engine.ts`, `src/lib/gating.ts`, `src/lib/config.ts`, dan seluruh route `/api/*` tidak diubah kontraknya.
- Tetap memakai `@base-ui/react` (`style: base-nova` shadcn) + Tailwind v4 + `lucide-react` sesuai `.agents/skills/shadcn/SKILL.md` (gunakan `render` prop, `flex flex-col gap-*`, `DialogTitle` wajib ada).
- Link WhatsApp memakai `process.env.NEXT_PUBLIC_WHATSAPP_URL ?? "https://wa.me/6281234567890"` melalui helper `src/lib/whatsapp.ts`.

## Cakupan Adaptasi per Lapisan
1. **Design Tokens (`src/theme.css`, `src/app/globals.css`, `src/app/layout.tsx`)**:
   - Latar `#F8FAFC`, surface `#FFFFFF`, raised `#F1F5F9`, teks `#0F172A` / `#475569` / `#64748B`, brand Royal Blue `#2563EB`, status `#10B981` / `#F59E0B` / `#EF4444`, border `#E2E8F0` (`rgba(15,23,42,0.08)`), tetap menjaga `--twk`, `--tiu`, `--tkp`, `.num`, `.reveal`.
2. **Landing Page (`src/app/page.tsx` + `src/components/landing/FaqSection.tsx`)**:
   - Navbar `CPNS.AI` (`Fitur`, `AI Analisis`, `Materi SKD`, `Paket`, `FAQ`, `Masuk`, `Hubungi via WhatsApp`).
   - Hero 2 kolom: ornamen SVG (dot grid, glow orb, kurva gelombang) + Headline + CTA WhatsApp & `Lihat Contoh Analisis` + Kartu Preview **Laporan AI Analisis · Simulasi SKD #1**.
   - Problem → Solution (3 kartu), 3 Pilar SKD (`TWK`, `TIU`, `TKP`) + Strip Simulasi CAT, Deep-Dive AI Analisis (`#ai-analisis`), Paket dari DB Prisma (`Basic`, `Lite`, `Pro` tanpa harga publik, CTA `Hubungi via WhatsApp`), FAQ interaktif, Final CTA Banner gelap berornamen SVG, dan Footer.
3. **Login (`src/app/login/page.tsx`)**:
   - Split-screen 50/50 (panel kiri gelap `#0F172A → #1E3A8A` + preview insight AI + ornamen SVG; panel kanan form `/api/auth/login` + toggle password + kotak info *Hubungi via WhatsApp*).
4. **Shell & Panel Peserta (`Shell.tsx`, `/app`, `/app/attempt/[id]/result`, `/app/analysis`, `/app/graph`, `/app/guides`, `/app/attempt/new`)**:
   - `Shell.tsx` mendukung `variant="peserta"` (sidebar terang + widget kuota opsional di bawah) dan `variant="admin"` (sidebar gelap `#0F172A`), responsif `Sheet` mobile.
   - `/app`: 3 KPI Cards (`Sisa Kuota`, `Skor SKD Terakhir`, `Fokus Saran AI`), Alert **Kuota Habis** (`quota_zero` / `expired` / `no_package`) dengan CTA WhatsApp, lanjutkan attempt berjalan, grid katalog tryout (`-1 Kuota`), dan tabel riwayat tryout langsung dari Prisma.
   - `ResultClient.tsx`: Header + 3 kartu pilar + `ScoreBars` + breakdown durasi rata-rata per sub-materi/subtes + filter `Semua` / `Salah` / `Lambat > 60s` / `Ragu` + pembahasan.
   - `AnalysisClient.tsx`: Layout 2 kolom (kartu analisis kategori + panel `Saran AI Terarah`).
5. **Quiz Tryout CAT (`src/components/runner/Runner.tsx`)**:
   - Top bar fokus gelap `#0F172A` (`TWK/TIU/TKP`, badge no. soal, **stopwatch soal aktif live**, **countdown subtes**, tombol `Selesai & Lanjut`).
   - Split 2 kolom: panel soal Markdown+gambar & kartu opsi `A–E` + bar bawah (`Sebelumnya`, `Tandai Ragu-ragu` lokal, `Simpan & Lanjutkan`), panel kanan grid navigasi nomor (hijau terjawab, amber ragu, biru aktif, putih belum) + drawer mobile `Sheet` + `Dialog` konfirmasi sebelum `advance()`.
6. **Panel Admin (`AdminUsersClient`, `AdminQuestionsClient`, `AdminExamsClient`, `AdminGuidesClient`, `/admin`)**:
   - `/admin`: 5 KPI cards bergaya FigCraft + quick actions ke Peserta, Tryout, Bank Soal, Panduan.
   - `AdminUsersClient`: 4 KPI paket (`Total`, `Basic`, `Lite`, `Pro`), toolbar filter & search client-side, tombol `+ Generate Akun Manual` membuka modal terpadu (buat user + pilih aktivasi paket awal opsional + `Salin Format Pesan WA`), tabel dengan progress bar kuota & tombol cepat `Salin WA`, `Aktivasi`, `Reset`, `Edit`, `Hapus`.
   - `AdminQuestionsClient`: Toolbar filter subtes (`Semua`, `TWK`, `TIU`, `TKP`) + search soal, tombol `Import CSV + ZIP` membuka Dialog dropzone drag-and-drop (memakai `/api/admin/questions/import` & `/templates/questions-template.csv` yang ada), tabel soal menampilkan skema skor (`Benar 5` / `Skala 1–5`) + modal Lihat/Edit/Hapus.
