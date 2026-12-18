# Bank Soal Kolaborasi + Log Login & 1 Akun 1 Perangkat — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Impor seluruh bank soal cpns-main (TWK/TIU/TKP + figural + kunci + pembahasan) ke project ini tanpa mengubah desain, lalu tambah pelacakan sesi login (IP, browser+versi, mobile/desktop), halaman log login di admin, cek sesi login, dan aturan 1 akun = 1 perangkat aktif.

**Architecture:** Tambah tabel Prisma `LoginSession` (token sesi aktif per user, unik per user lewat hapus-sesi-lama saat login) dan `LoginLog` (riwayat percobaan login). JWT sesi membawa klaim `sid`; `getSessionFromRequest` memvalidasi `sid` ke DB sehingga sesi lama otomatis tidak berlaku saat perangkat baru login. Metadata perangkat diurai dari User-Agent di server (`lib/ua.ts`). Bank soal diimpor lewat skrip `prisma/import-cpns-main.ts` yang memetakan CSV cpns-main ke model `Question`; soal figural dirender jadi file SVG di `storage/media/questions/`.

**Tech Stack:** Next.js 16 (App Router), Prisma 6 + SQLite, jose JWT, vitest, Tailwind v4, komponen shadcn lokal.

**Spec:** percakapan pengguna 2026-12-17 (fitur check login, log IP + browser/device di admin, 1 akun 1 device, impor soal cpns-main).

## Global Constraints

- Jangan hapus/ubah desain yang ada; hanya tambah komponen/halaman dengan komponen UI existing.
- Perilaku 1 akun = 1 perangkat mengikuti referensi cpns-main/web: login sukses di perangkat baru menghapus `login_session` lama user tersebut (device lama otomatis logout).
- Hash password tetap scrypt (`src/lib/auth.ts`), jangan ganti ke bcrypt.
- Semua test (`npm test`) harus lulus; `npx tsc --noEmit` bersih.
- Format kategori soal: `category = Tema` dari CSV cpns-main; TKP pakai `optionScores` 1–5; TWK/TIU pakai `answerKey`; `discussionMd` = pembahasan.

## Review Focus

- User-Agent kosong/asing saat login: parser tidak boleh melempar error; tampilkan "Lainnya"/"desktop".
- Login dari perangkat baru: cookie sesi lama harus langsung ditolak di request berikutnya (redirect 307 ke /login untuk halaman, 401 untuk API).
- Login gagal berulang: tetap tercatat di LoginLog tanpa membocorkan apakah email terdaftar.
- Import ulang CSV cpns-main: idempotent (skip berdasarkan contentHash), tidak menduplikasi soal.
- File SVG figural dengan `tipe=ketidaksamaan` (prompt kosong): tetap menghasilkan gambar opsi yang valid.

---

### Task 1: Skema Prisma `LoginSession` + `LoginLog`

**Files:**
- Modify: `prisma/schema.prisma`

- [ ] Tambah model `LoginSession` (id, token @unique, userId, ip?, userAgent?, browser?, browserVersion?, os?, deviceType default "desktop", createdAt, lastSeen, relasi User cascade, @@index([userId])).
- [ ] Tambah model `LoginLog` (id, userId?, email, ip?, userAgent?, browser?, browserVersion?, os?, deviceType?, success Boolean default false, reason?, createdAt, relasi User set null, @@index([email, createdAt]), @@index([createdAt])).
- [ ] Tambah relasi di `User`: `loginSessions LoginSession[]`, `loginLogs LoginLog[]`.
- [ ] `npx prisma db push` (dev.db + prisma/test.db) dan `npx prisma generate`.

### Task 2: Parser User-Agent

**Files:**
- Create: `src/lib/ua.ts`
- Create: `src/lib/ua.test.ts`

**Interfaces:**
- Produces: `parseUserAgent(ua?: string | null): { browser: string; browserVersion: string; os: string; deviceType: "mobile" | "tablet" | "desktop"; deviceLabel: string }`

- [ ] Tulis test: Chrome/Windows desktop → Chrome + versi + desktop; Chrome Android Mobile → mobile; iPad Safari → tablet; Edg/ → Edge; UA kosong → browser "Lainnya", deviceType "desktop".
- [ ] Implementasi `parseUserAgent` (Edge `Edg/`, Opera `OPR/`, Firefox, Chrome, Safari; OS Windows/Android/iOS/macOS/Linux; tablet = iPad atau Android tanpa "Mobile"; mobile = Mobi/iPhone/Android Mobile).
- [ ] Jalankan `npx vitest run src/lib/ua.test.ts` → PASS.

### Task 3: Sesi login + 1 akun 1 perangkat

**Files:**
- Create: `src/lib/login-session.ts`
- Modify: `src/lib/auth.ts`
- Modify: `src/app/api/auth/login/route.ts`
- Modify: `src/app/api/auth/logout/route.ts`

**Interfaces:**
- `src/lib/login-session.ts`: `clientIpFromRequest(req): string`, `startLoginSession(userId, req): Promise<{ token: string; ip: string; ua: UaInfo }>`, `endLoginSession(sid: string | undefined)`, `recordLoginLog({ userId?, email, success, reason?, req }): Promise<void>`
- `src/lib/auth.ts`: `Session { uid; role; sid? }`, `createSession(user, sid?)`, `getSessionFromRequest(req)` validasi `sid` ke `prisma.loginSession` bila ada.

- [ ] `createSession` tambah parameter opsional `sid` → klaim `sid` di JWT.
- [ ] `getSessionFromRequest`: jika payload.sid string → cari `loginSession` by token; tidak ada / userId beda → null; jika ada update `lastSeen` (non-blocking).
- [ ] Login route: setelah verifikasi password sukses, panggil `startLoginSession` (hapus sesi lama + buat `LoginSession` baru dengan IP/UA/browser/versi/OS/deviceType), `createSession(user, token)`, catat `LoginLog` sukses. Login gagal (email tidak ada / password salah) catat `LoginLog` gagal reason "Email atau password salah".
- [ ] Logout route terima `req`; ambil sesi lalu hapus `LoginSession` sesi tsb, clear cookie.
- [ ] Test manual curl: login UA A berhasil; login UA B akun sama → cookie A ditolak (`/api/auth/check` authenticated false), cookie B valid.

### Task 4: Endpoint cek login + admin log

**Files:**
- Create: `src/app/api/auth/check/route.ts`
- Create: `src/app/api/admin/logins/route.ts`

- [ ] `GET /api/auth/check` → `{ authenticated: false }` bila tidak ada sesi; bila ada `{ authenticated: true, user: { id, name, email, role }, session: { ip, browser, browserVersion, os, deviceType, deviceLabel, createdAt, lastSeen } | null }`.
- [ ] `GET /api/admin/logins` (withAuth ADMIN) → `{ sessions: [...], logs: [...], stats: { activeSessions, totalLogs } }`; sessions join user (name/email/role); logs 100 terbaru.
- [ ] `DELETE /api/admin/logins?uid=N` → hapus semua `LoginSession` milik user N (kick device), tolak uid sendiri? (boleh tolak), return `{ ok: true }`.

### Task 5: UI Admin "Log Login"

**Files:**
- Create: `src/app/admin/logins/page.tsx`
- Create: `src/components/AdminLoginsClient.tsx`
- Modify: `src/components/Shell.tsx` (ikon `login` → `LogIn` lucide)
- Modify: `src/app/admin/layout.tsx` (link nav `{ href: "/admin/logins", label: "Log Login", icon: "login" }`)

- [ ] Halaman client: header "Log Login & Perangkat", KPI card (sesi aktif, total log, gagal), tabel Sesi Login Aktif (user/email, peran, IP, browser+versi, perangkat badge Mobile/Tablet/Desktop, login, terakhir aktif, tombol Keluarkan), tabel Riwayat Login (waktu, email, IP, browser+versi, perangkat, status).
- [ ] Refresh otomatis 15 detik + tombol refresh manual.
- [ ] Verifikasi halaman `/admin/logins` 200 setelah login admin.

### Task 6: Cek sesi di profil peserta

**Files:**
- Modify: `src/components/ProfileClient.tsx`

- [ ] Fetch `/api/auth/check`, tampilkan Card "Sesi & Perangkat Aktif" (IP, Browser + versi, Perangkat, Login sejak, Terakhir aktif) + catatan 1 akun 1 perangkat. Tidak mengubah Card/form existing.

### Task 7: Impor bank soal cpns-main + figural SVG

**Files:**
- Create: `prisma/data/cpns-main/` (copy CSV sumber twk/tiu/tkp/kunci pembahasan/figural)
- Create: `src/lib/figural-svg.ts` (generate SVG string dari GambarSoal)
- Create: `prisma/import-cpns-main.ts`
- Modify: `package.json` (script `db:import-cpns-main`: `tsx prisma/import-cpns-main.ts`)

- [ ] Salin CSV sumber dari `C:\Users\ANDI\Documents\Newfolder\cpns-main\cpns-main\bank_soal` ke `prisma/data/cpns-main/`.
- [ ] `src/lib/figural-svg.ts`: render FiguralBox tunggal (triangle/square/pentagon/hexagon/circle/flag, fill none/solid/striped, rotation, dots, flipX) dengan warna statis terang (ink #0f172a, surface #ffffff) → SVG; `renderFiguralPrompt(data)` untuk matriks_3x3 / serial / analogi / ketidaksamaan.
- [ ] `prisma/import-cpns-main.ts`: baca twk/tiu/tkp + kunci_*_pembahasan + tiu_figural + kunci_tiu_figural; map ke `Question`; untuk figural tulis 6 file SVG per soal (prompt soal + opsi A–E) ke `storage/media/questions/`; skip duplikat by contentHash; cetak ringkasan jumlah.
- [ ] Jalankan `npm run db:import-cpns-main` → cek count: TWK 210, TIU teks 306 + figural 100, TKP 113.
- [ ] Jalankan ulang → inserted 0, skipped semua (idempotent).

### Task 8: Verifikasi menyeluruh

- [ ] `prisma db push` untuk dev.db dan prisma/test.db, generate.
- [ ] `npm test` → semua lulus.
- [ ] `npx tsc --noEmit` → bersih.
- [ ] Restart dev server, uji `/admin/logins`, `/api/admin/logins`, `/api/auth/check`, login ganti perangkat via curl.
- [ ] Cek `/api/media/questions/<svg figural>` 200 saat login dan soal figural masuk bank.
