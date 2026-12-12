# FigCraft UI Adaptation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mengadaptasi seluruh tampilan UI Next.js `cpns-tryout` ke desain FigCraft (`CPNS.AI`) menggunakan shadcn (`base-nova`) + Tailwind v4 tanpa mengubah skema database, CSV import, atau API backend.

**Architecture:** Token warna dan tipografi diperbarui di `src/theme.css` + `src/app/globals.css`, dilanjutkan dengan pembaruan `Shell`, halaman publik (`/` dan `/login`), modul Peserta (`/app/*` dan `Runner`), dan modul Admin (`/admin/*`), sambil memverifikasi dengan `npm run lint`, `npm run build`, dan `vitest` (unit + DB tests via DB sementara).

**Tech Stack:** Next.js 16.5.1, React 19, Tailwind CSS v4, `@base-ui/react` (`shadcn base-nova`), Lucide React, Prisma, Vitest.

**Spec:** `/home/catur/Projects/Typescript/cpns-tryout/docs/superpowers/specs/2026-12-11-figcraft-ui-adaptation-design.md`

---

### Task 1: Design Tokens, WhatsApp Helper, Metadata & Brand Logo
- **Files:** `src/lib/whatsapp.ts` (new), `src/components/BrandMark.tsx` (new), `src/theme.css`, `src/app/globals.css`, `src/app/layout.tsx`
- [ ] Update palette tokens in `src/theme.css` (`#F8FAFC`, `#FFFFFF`, `#F1F5F9`, `#0F172A`, `#2563EB`, `#10B981`, `#F59E0B`, `#EF4444`) and map semantic border/ring in `src/app/globals.css`.
- [ ] Create `src/lib/whatsapp.ts` (`getWhatsAppUrl`) and `src/components/BrandMark.tsx` (sparkle SVG tile + `CPNS.AI`).

### Task 2: Landing Page (`/`) & Login Page (`/login`)
- **Files:** `src/components/landing/FaqSection.tsx` (new), `src/app/page.tsx`, `src/app/login/page.tsx`
- [ ] Rebuild `src/app/page.tsx` following FigCraft Pendekatan A (Navbar, Hero + SVG ornaments + AI Analisis preview card, Problem→Solution, 3 Pilar SKD + CAT strip, Deep-Dive AI Analisis, Pricing table/cards reading Prisma `packages` with WhatsApp CTA, FAQ accordion, Dark gradient Final CTA Banner, Footer).
- [ ] Rebuild `src/app/login/page.tsx` as 50/50 split-screen (dark left AI insight panel + right `/api/auth/login` form with password visibility toggle and WhatsApp account info).

### Task 3: App Shell, Peserta Dashboard, Result & AI Analysis
- **Files:** `src/components/Shell.tsx`, `src/app/app/(main)/layout.tsx`, `src/app/admin/layout.tsx`, `src/app/app/(main)/page.tsx`, `src/components/ResultClient.tsx`, `src/components/AnalysisClient.tsx`, `src/components/ScoreBars.tsx`, `src/app/app/(main)/attempt/new/page.tsx`
- [ ] Upgrade `Shell.tsx` to support `variant="admin"` (dark `#0F172A` sidebar) and `variant="peserta"` (light sidebar + quota widget footer).
- [ ] Update `/app` (`page.tsx`) with 3 KPI cards, `Kuota Habis` / inactive package alert with WhatsApp CTA, available tryout cards (`-1 Kuota`), and recent attempts table.
- [ ] Upgrade `ResultClient.tsx` (pillar score cards + duration telemetry summary + integrated `Lambat > 60s` filter) and `AnalysisClient.tsx` (2-column time-analysis & AI recommendations layout) + `ScoreBars.tsx` & `attempt/new/page.tsx` styling.

### Task 4: Quiz Tryout CAT Runner (`src/components/runner/Runner.tsx`)
- **Files:** `src/components/runner/Runner.tsx`
- [ ] Apply dark focus header (`#0F172A`) with active subtes pill, live active-question stopwatch, countdown timer, and finish button.
- [ ] Upgrade 2-column workspace: question card + interactive A–E cards + bottom action bar (`Sebelumnya`, local `Tandai Ragu-ragu`, `Simpan & Lanjutkan`), right grid panel with emerald/amber/blue status legend, mobile `Sheet` drawer for grid, and shadcn `Dialog` confirmation before `advance()`.

### Task 5: Admin Panel (`AdminUsersClient`, `AdminQuestionsClient`, `AdminExamsClient`, `AdminGuidesClient`, `/admin`) & Verification
- **Files:** `src/app/admin/page.tsx`, `src/components/AdminUsersClient.tsx`, `src/components/AdminQuestionsClient.tsx`, `src/components/AdminExamsClient.tsx`, `src/components/AdminGuidesClient.tsx`
- [ ] Upgrade `/admin/page.tsx` KPI cards and quick links.
- [ ] Upgrade `AdminUsersClient.tsx` with 4 package KPI cards, search & package filter toolbar, `+ Generate Akun Manual` modal (create + activate optional package + copy WhatsApp message), and quota progress table.
- [ ] Upgrade `AdminQuestionsClient.tsx` with subtes filter + search toolbar, `Import CSV + ZIP` modal (dashed dropzone + `/templates/questions-template.csv`), and score-scheme badge (`Benar 5` / `Skala 1–5`), plus styling parity on `AdminExamsClient.tsx` & `AdminGuidesClient.tsx`.
- [ ] Run `npm run lint`, `npm run build`, and `vitest run` (with temporary test DB verification) and report exact results.
