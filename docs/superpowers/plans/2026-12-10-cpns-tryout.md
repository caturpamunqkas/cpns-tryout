# CPNS Tryout SaaS — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Platform tryout CPNS (simulasi CAT TWK/TIU/TKP) dengan import bank soal CSV oleh admin, panduan PDF kisi-kisi, telemetri per soal, dan analisis AI, digerbangi paket Lite/Basic/Pro.

**Architecture:** Next.js monolith (App Router, TypeScript): API route handlers + server components + client components untuk runner. Prisma ORM di atas SQLite (dev, server ini); schema dibuat portable ke Postgres. Logika inti (scoring, draw, gating, CSV import, attempt engine, AI) sebagai modul murni di `src/lib/` yang diuji Vitest; UI memanggil modul via route handlers.

**Tech Stack:** Next.js 15+ (App Router) · TypeScript · Prisma + SQLite · Tailwind v4 · jose (JWT cookie) · papaparse · jszip · react-markdown + remark-gfm · recharts · Vitest · Node 24.

**Spec:** `docs/superpowers/specs/2026-12-10-cpns-tryout-design.md` (baca dulu; plan ini memakai istilah dari sana).

## Global Constraints

- UI gelap-kartu: background slate `#0b1120`, aksen biru `#118eea`, badge status berwarna (hijau/amber/merah), panel konsol log untuk admin. Dilarang menempelkan warna/tema lain.
- Tanpa registrasi mandiri: akun peserta dibuat admin. Role hanya `ADMIN` dan `PESERTA`.
- Penilaian model SKD resmi: subtes berurutan TWK→TIU→TKP, timer per subtes terkunci (tidak bisa kembali), TKP dinilai per pilihan 1–5 poin, bobot final TWK 30% / TIU 40% / TKP 30%, passing grade per subtes TWK 65 / TIU 80 / TKP 166 (poin mentah, dari `lib/config.ts`, bukan hardcode di banyak tempat). Maks poin subtes: TWK 150, TIU 175, TKP 225.
- Soal ditarik acak per attempt sesuai config Exam; snapshot ke `AttemptQuestion` (pembahasan tetap reproducible).
- Konten terlindungi: `answerKey`, `optionScores`, `discussionMd` TIDAK PERNAH dikirim ke client untuk soal yang belum selesai; pembahasan/kunci hanya via endpoint hasil dengan cek fitur paket di server.
- Kuota attempt dihitung saat attempt DIMULAI; gagal start (bank kurang, kuota 0, paket expired) tidak boleh mengurangi kuota.
- Fitur per paket: Lite = `answer_key`; Basic = + `written_discussion`, `score_graph`; Pro = + `ai_analysis`. Kuota: lite 10, basic 20, pro 50.
- Port dev/service: 3450. Bind ke IP LAN (discover dulu, lihat Task 16). Tanpa domain/TLS fase 1.
- Env wajib: `AUTH_SECRET`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, `SEED_ADMIN_PASSWORD`. LLM via fetch ke endpoint OpenAI-compatible (tanpa SDK).
- Dilarang memakai bcrypt/native deps yang butuh compile; password hashing pakai `node:crypto` scrypt.

## Review Focus

1. **Submit setelah deadline** — durasi per subtes habis: server menolak jawaban/enter subtes baru, client menampilkan "waktu habis". → uji di Task 8 (`submitAnswer` & `enterSubtes` melempar `DeadlinePassedError`).
2. **Bank soal kurang dari config** — `startAttempt` gagal dengan pesan jelas per subtes, kuota tidak terpakai. → uji di Task 8 (`InsufficientBankError`, kuota tetap).
3. **Kebocoran kunci/pembahasan** — state runner & API jawaban tidak memuat `answerKey/optionScores/discussionMd`. → uji di Task 9 (sanitize assertion).
4. **Paket expired / kuota 0** — `canStartAttempt` menolak; riwayat, hasil, grafik, analisis lama tetap terbaca. → uji di Task 6.
5. **CSV buruk** — baris TKP tanpa `option_scores`, subtes tak dikenal, gambar tidak ada di zip → masuk `errors` per baris, tanpa insert parsial. → uji di Task 7.
6. **durationMs palsu dari client** — di-clamp ke waktu berjalan sejak enter subtes. → uji di Task 8.

---

### Task 1: Scaffold Next.js + tema dashboard gelap

**Files:**
- Create: repo `/root/project/cpns-tryout/` (app di root repo), `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `src/theme.css` (token), `.gitignore`

**Interfaces (Produces):**
- Token CSS global: `--bg:#0b1120; --surface:#111a2e; --accent:#118eea; --muted:#64748b; --border:#1e293b; --ok:#22c55e; --warn:#f59e0b; --danger:#ef4444` + utility classes `.card`, `.badge-ok/.badge-warn/.badge-danger`.
- Repo git dengan commit awal.

- [ ] **Step 1:** Scaffold: `cd /root/project/cpns-tryout && npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --skip-install` lalu `npm install`. Turunkan konfigurasi tailwind ke CSS-first (Tailwind v4).
- [ ] **Step 2:** Tulis `src/theme.css` berisi token & utility di atas; import di `globals.css`; buat `page.tsx` menampilkan satu kartu dashboard contoh (judul + badge).
- [ ] **Step 3:** Run: `npm run build` → Expected: sukses tanpa error.
- [ ] **Step 4:** `git init && git add -A && git commit -m "chore: scaffold next app with dark dashboard theme"`

### Task 2: Prisma schema + seed

**Files:**
- Create: `prisma/schema.prisma`, `prisma/seed.ts`, `src/lib/db.ts`, `src/lib/config.ts`
- Modify: `package.json` (scripts `db:push`, `db:seed`)

**Interfaces (Produces):**
- Models: `User(role: ADMIN|PESERTA, email @unique, passwordHash, name)`, `Package(code @unique, name, quota, durationDays?, features: String /*JSON array*/)`, `UserPackage(userId, packageId, quotaRemaining, expiresAt?, active)`, `Exam(slug @unique, title, description, config /*JSON*/, published)`, `Question(subtes: TWK|TIU|TKP, category, subcategory?, contentMd, images /*JSON array*/, options /*JSON [{key,text}]*/, answerKey?, optionScores? /*JSON {A:5..}*/, discussionMd?, active)`, `Attempt(userId, examId, status: IN_PROGRESS|FINISHED, startedAt, finishedAt?, subtesState /*JSON*/, scoreTwk?, scoreTiu?, scoreTkp?, scoreFinal?)`, `AttemptQuestion(attemptId, questionId, order, subtes, finalChoice?, changeCount @default(0), durationMs @default(0), @@unique([attemptId, order]))`, `AnswerEvent(attemptQuestionId, fromChoice?, toChoice?, at)`, `GuideDoc(title, filename @unique, sizeBytes, visible, uploadedAt)`.
- `src/lib/db.ts`: export `prisma` singleton + `PrismaTx` type alias.
- `src/lib/config.ts`: `SUBTES_MAX = {TWK:150, TIU:175, TKP:225}`, `WEIGHTS = {TWK:.3, TIU:.4, TKP:.3}`, `PASSING = {TWK:65, TIU:80, TKP:166}`, `DEFAULT_EXAM_CONFIG = {twk:{count:30,durationMin:30}, tiu:{count:35,durationMin:40}, tkp:{count:45,durationMin:40}}`, `FEATURES`, `PACKAGE_FEATURES = {lite:["answer_key"], basic:["answer_key","written_discussion","score_graph"], pro:[...4 fitur]}`.
- Seed: 1 admin (password dari `SEED_ADMIN_PASSWORD`), 3 Package (lite 10 / basic 20 / pro 50), 1 Exam published "Tryout SKD Simulasi 1" dengan `DEFAULT_EXAM_CONFIG`.

- [ ] **Step 1:** Tulis `prisma/schema.prisma` (provider sqlite; enum Prisma ok untuk sqlite). Run: `npx prisma db push` → Expected: sukses, `prisma/dev.db` ada.
- [ ] **Step 2:** Tulis `src/lib/db.ts` + `src/lib/config.ts` + `prisma/seed.ts`; daftarkan `prisma.seed` di package.json.
- [ ] **Step 3:** Run: `npm run db:seed` → Expected: output "seeded: admin, 3 packages, 1 exam"; verifikasi `npx prisma studio` tidak — pakai `npx tsx -e "import {prisma} from './src/lib/db'; console.log(await prisma.user.count())"` → `1`.
- [ ] **Step 4:** Commit: `feat: prisma schema, config constants, seed`

### Task 3: Auth — hash, session cookie, login API + halaman login

**Files:**
- Create: `src/lib/auth.ts`, `src/app/api/auth/login/route.ts`, `src/app/api/auth/logout/route.ts`, `src/app/login/page.tsx`
- Test: `src/lib/auth.test.ts`

**Interfaces:**
- Consumes: `db.ts`, model `User`.
- Produces: `hashPassword(pw: string): Promise<string>`, `verifyPassword(pw: string, hash: string): Promise<boolean>` (scrypt, format `salt:hash`), `createSession(user: {id:number; role:string}): Promise<string>` (jose HS256, payload `{uid, role}`, exp 7d, secret `AUTH_SECRET`), `getSessionFromRequest(req: Request): Promise<{uid:number; role:"ADMIN"|"PESERTA"}|null>`, `requireRole(req, role): Promise<Session>` (throw `AuthError`).

- [ ] **Step 1 (failing test):** `auth.test.ts`: (a) `verifyPassword` benar utk hash yang sama, salah utk password beda; (b) `createSession` → `getSessionFromRequest` (Request dengan Cookie header) mengembalikan uid/role sama; (c) cookie dipalsukan (secret beda) → null.
- [ ] **Step 2:** Run: `npx vitest run src/lib/auth.test.ts` → Expected: FAIL (modul belum ada).
- [ ] **Step 3:** Implement `src/lib/auth.ts` sesuai signature. Login route: POST `{email, password}` → cek user → `Set-Cookie` httpOnly `session=<jwt>`; 401 jika salah. Logout route: hapus cookie. Halaman `/login`: form email+password gaya kartu gelap, POST ke API, redirect ke `/admin` (ADMIN) atau `/app` (PESERTA).
- [ ] **Step 4:** Run: `npx vitest run src/lib/auth.test.ts` → PASS. Run: `npm run build` → sukses.
- [ ] **Step 5:** Commit: `feat: auth lib, login/logout API, login page`

### Task 4: Scoring (TDD murni)

**Files:**
- Create: `src/lib/scoring.ts`
- Test: `src/lib/scoring.test.ts`

**Interfaces:**
- Produces: `type Subtes="TWK"|"TIU"|"TKP"`; `scoreQuestion(q:{subtes:Subtes; answerKey?:string|null; optionScores?:Record<string,number>|null}, response:string|null): number` — TWK/TIU: `response===answerKey ? 5 : 0`; TKP: `optionScores?.[response] ?? 0`.
- `scoreAttempt(items:{subtes:Subtes; answerKey?:string|null; optionScores?:Record<string,number>|null}[], responses:Record<string,string|null>, cfg:{passing:Record<Subtes,number>; weights:Record<Subtes,number>}): AttemptScore` dengan `AttemptScore { raw: Record<Subtes,number>; normalized: Record<Subtes,number>; final:number; pass: Record<Subtes,boolean>; passedAll:boolean }`; normalized = `raw/SUBTES_MAX*100` (1 desimal), final = weighted (1 desimal), pass dibanding poin mentah.

- [ ] **Step 1 (failing test):** assertions: TWK benar→5 salah→0; TKP pilihan skor 4→4, tanpa jawaban→0; contoh end-to-end 6 soal (2 per subtes) menghasilkan raw/normalized/final/pass yang dihitung manual di komentar test (angka eksak ditulis di assertion); subtes tanpa jawaban → pass false.
- [ ] **Step 2:** Run: `npx vitest run src/lib/scoring.test.ts` → FAIL.
- [ ] **Step 3:** Implement sesuai signature.
- [ ] **Step 4:** Run: `npx vitest run src/lib/scoring.test.ts` → PASS. Commit: `feat: scoring module (SKD model)`

### Task 5: Random draw + snapshot (TDD)

**Files:**
- Create: `src/lib/draw.ts`
- Test: `src/lib/draw.test.ts` (vitest, db test terpisah `prisma/test.db` — set `DATABASE_URL` env di test setup)

**Interfaces:**
- Consumes: `PrismaTx`, `DEFAULT_EXAM_CONFIG`.
- Produces: `class InsufficientBankError extends Error` (message memuat subtes & kurang berapa); `drawAttemptQuestions(tx: PrismaTx, examConfig: ExamConfig, rng?: () => number): Promise<{questionId:number; subtes:Subtes; order:number}[]>` — ambil `count` soal `active` per subtes acak (shuffle Fisher-Yates dgn `rng` injectable, default Math.random), order berurutan blok TWK lalu TIU lalu TKP; throw `InsufficientBankError` jika bank < count (TANPA insert apapun).

- [ ] **Step 1 (failing test):** seed 5 soal TWK/5 TIU/5 TKP di test db; config count {2,2,2} → hasil 6 entri, order TWK blok awal (order 1-2), tidak duplikat, deterministik dgn rng stub. Bank 1 soal TWK + count 2 → throw `InsufficientBankError` dan `prisma.attemptQuestion.count()` tetap 0.
- [ ] **Step 2:** Run: `npx vitest run src/lib/draw.test.ts` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run → PASS. Commit: `feat: random draw with snapshot ordering`

### Task 6: Gating paket & kuota (TDD)

**Files:**
- Create: `src/lib/gating.ts`
- Test: `src/lib/gating.test.ts`

**Interfaces:**
- Consumes: `PACKAGE_FEATURES`, model `UserPackage`.
- Produces: `getActiveUserPackage(prisma|tx, userId): Promise<UserPackage|null>` (active && (expiresAt null || > now)); `canStartAttempt(db, userId): Promise<{ok:true}|{ok:false; reason:"no_package"|"expired"|"quota_zero"}>`; `canUseFeature(db, userId, f:Feature): Promise<boolean>` (fitur dari kode paket user aktif); `consumeQuota(tx, userPackageId): Promise<boolean>` (decrement atomic, false jika ≤0).

- [ ] **Step 1 (failing test):** (a) paket aktif kuota 1 → ok; setelah `consumeQuota` → quota_zero; (b) `expiresAt` kemarin → expired; (c) tanpa UserPackage → no_package; (d) `canUseFeature` lite+ai_analysis → false, pro+ai_analysis → true; (e) consumeQuota saat 0 → false dan nilai tetap 0.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. **Step 5:** Commit: `feat: package gating + quota`

### Task 7: CSV import + validasi (TDD)

**Files:**
- Create: `src/lib/csv-import.ts`, `docs/templates/questions-template.csv` (contoh 2 baris valid: 1 TWK, 1 TKP)
- Test: `src/lib/csv-import.test.ts`

**Interfaces:**
- Produces: `parseQuestionsCsv(csv: string): {rows: CsvRow[]; errors: RowError[]}` dengan `CsvRow {subtes; category; subcategory?; contentMd; images:string[]; options:{key,text}[]; answerKey?; optionScores?; discussionMd?}` dan `RowError {row:number; field:string; message:string}`; `importQuestions(db, csv: string, imageDir: string): Promise<{inserted:number; skipped:number; errors:RowError[]}>`.
- Aturan validasi (satu baris pesan eksplisit per pelanggaran): `subtes` ∈ TWK/TIU/TKP; `content_md` tidak kosong; 5 opsi A–E non-kosong; TWK/TIU wajib `answer_key` A–E; TKP wajib `option_scores` = 5 angka 1–5 koma (urut A..E); `images` (dipisah `;`) wajib ada di `imageDir`; duplikat (hash sha256 `contentMd+subtes+category`) → skipped tanpa error.
- Template kolom: `subtes,category,subcategory,content_md,images,option_a,option_b,option_c,option_d,option_e,answer_key,option_scores,discussion_md`.

- [ ] **Step 1 (failing test):** CSV valid 2 baris (dengan tabel markdown di content_md) → rows 2, errors 0; baris TKP tanpa option_scores → error field `option_scores`; subtes "ABC" → error; gambar `q1.png` tidak ada di temp dir → error; CSV sama diimport 2× → inserted pertama 2, kedua skipped 2.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement (papaparse; hash via `node:crypto`). **Step 4:** Run → PASS. **Step 5:** Commit: `feat: csv import with row-level validation`

### Task 8: Attempt engine (timer, telemetry, finish) — TDD

**Files:**
- Create: `src/lib/engine.ts`, `src/lib/engine-errors.ts`
- Test: `src/lib/engine.test.ts`

**Interfaces:**
- Consumes: `drawAttemptQuestions`, `gating`, `scoring`, `DEFAULT_EXAM_CONFIG`.
- Produces:
  - `class DeadlinePassedError extends Error {}`, `class SubtesOrderError extends Error {}`, `class AttemptStateError extends Error {}`.
  - `startAttempt(db, userId, examId, now=Date.now()): Promise<Attempt>` — cek `canStartAttempt` (throw dengan reason), draw dalam transaction, kurangi kuota dalam transaction yang sama (gagal draw/gating ⇒ kuota utuh), `subtesState` awal `[{subtes:"TWK",status:"LOCKED"},{...TIU},{...TKP}]`, semua `AttemptQuestion` dibuat.
  - `enterSubtes(db, attemptId, subtes, now)` — urutan wajib; subtes sebelumnya otomatus `DONE` (exitedAt), subtes aktif dapat `enteredAt=now`, `deadline=now+durationMin*60000`; pelanggaran urutan → `SubtesOrderError`.
  - `getRunnerState(db, attemptId, now)` — cek lazy timeout (deadline lewat → subtes DONE + auto next LOCKED), kembalikan `{attemptId, activeSubtes, deadlineMs, serverNow, questions:[{id, order, subtes, contentMd, images, options, finalChoice?, changeCount?}]}` — **tanpa** answerKey/optionScores/discussionMd.
  - `submitAnswer(db, attemptId, attemptQuestionId, choice, durationMs, now, changedFrom?)` — validasi subtes ACTIVE & now<deadline (else `DeadlinePassedError`), clamp `durationMs` ≤ now-enteredAt, upsert finalChoice, `changeCount++` + insert `AnswerEvent` jika `changedFrom` ada; jawaban `null` (ragu) diperbolehkan.
  - `finishAttempt(db, attemptId, now): Promise<AttemptScore & {attemptId}>` — semua subtes DONE (atau force), skor via `scoreAttempt`, simpan ke kolom skor Attempt, status FINISHED.

- [ ] **Step 1 (failing test):** setup db test + bank 30/35/45 mini (pakai count config kecil {2,2,2} lewat Exam custom): (a) startAttempt mengurangi kuota 1 dan membuat AttemptQuestion 6; (b) `enterSubtes("TIU")` sebelum TWK → `SubtesOrderError`; (c) enter TWK → deadline = enteredAt+duration; (d) submit dengan `now = deadline+1000` → `DeadlinePassedError`; (e) submit `durationMs=999999` → tersimpan = clamp ke elapsed; (f) `changedFrom` menaikkan changeCount + 1 AnswerEvent; (g) finishAttempt → skor kolom terisi dan `pass` benar; (h) bank kurang → startAttempt throw, kuota tetap.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. **Step 5:** Commit: `feat: attempt engine (timer, telemetry, scoring)`

### Task 9: API routes peserta (attempt lifecycle)

**Files:**
- Create: `src/app/api/attempts/route.ts` (POST start, GET list milik user), `src/app/api/attempts/[id]/state/route.ts`, `.../answer/route.ts`, `.../enter/route.ts`, `.../finish/route.ts`, `.../result/route.ts`
- Modify: `src/lib/api.ts` (helper `withAuth(req, role, handler)` + mapping error engine → status code 4xx/JSON)

**Interfaces:**
- Consumes: semua modul `lib/` di atas.
- Produces (JSON contract yang dipakai UI Task 10–12):
  - `POST /api/attempts {examId}` → `{attemptId}` | 402 reason kuota/paket | 409 bank kurang.
  - `GET .../state` → hasil `getRunnerState`.
  - `POST .../answer {attemptQuestionId, choice, durationMs, changedFrom?}` → `{ok:true}` | 403 deadline | 409 state.
  - `POST .../enter {subtes}`, `POST .../finish` → `{score}`.
  - `GET .../result` → `{scores, perQuestion:[{order, subtes, category, yourChoice, correct?, optionScoresIncluded?, answerKey?, discussionMd?}]}` — field kunci/pembahasan hanya muncul bila `canUseFeature` (lite→answerKey saja; basic→+discussionMd; telemetri per soal selalu ada utk peserta sendiri).

- [ ] **Step 1:** Implement routes + `api.ts` helper (auth: `getSessionFromRequest`; peserta hanya boleh akses attempt miliknya — 404 jika bukan).
- [ ] **Step 2 (failing test):** `src/app/api/attempts.test.ts`: panggil handler langsung dengan `NextRequest` palsu (cookie sesi valid dari `createSession`) — start tanpa kuota → 402; state tidak mengandung `answerKey`/`discussionMd` (assert string tidak ada di JSON.stringify); result untuk lite memuat answerKey tapi TIDAK discussionMd, pro memuat keduanya.
- [ ] **Step 3:** Run → PASS. `npm run build` sukses. **Step 4:** Commit: `feat: attempt API routes with feature gating`

### Task 10: UI peserta — katalog + runner CAT

**Files:**
- Create: `src/app/app/page.tsx` (katalog), `src/app/app/attempt/[id]/page.tsx`, `src/components/runner/Runner.tsx`, `src/components/runner/reducer.ts`, `src/components/Markdown.tsx` (react-markdown + remark-gfm + renderer gambar `images` → `/media/questions/<file>`)
- Test: `src/components/runner/reducer.test.ts`

**Interfaces:**
- Consumes: API Task 9, `Markdown.tsx`, tema Task 1.
- Produces: `runnerReducer(state, action)` — state `{activeSubtes, currentOrder, answers:Record<id,choice>, viewStartedAt:Record<id,number>}`; actions `{type:"GOTO", order}`, `{type:"ANSWER", id, choice}` (set + tandai changedFrom bila sebelumnya ada), `{type:"TICK", now}` (duration akumulasi per soal aktif), `{type:"SUBTES_DONE"}`. UI: header timer countdown (server deadline), nav nomor soal (grid, badge terjawab), kartu soal (Markdown + gambar), tombol "Selesai & Lanjut" per subtes dengan konfirmasi, layar "waktu habis"/hasil.

- [ ] **Step 1 (failing test):** reducer: GOTO valid; ANSWER dua kali pada soal sama menandai changed; TICK menambah durationMs hanya soal yang dilihat; SUBTES_DONE reset duration.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement reducer + Runner (client component, polling state tiap 15s utk sinkron serverNow; kirim answer saat pilih/pilih ulang). **Step 4:** Run → PASS; `npm run build` sukses.
- [ ] **Step 5:** Commit: `feat: peserta catalog + CAT runner UI`

### Task 11: UI hasil + grafik (gated)

**Files:**
- Create: `src/app/app/attempt/[id]/result/page.tsx`, `src/app/app/graph/page.tsx`, `src/components/ScoreBars.tsx`, `src/components/AttemptCharts.tsx` (recharts: LineChart tren final, BarChart akurasi per kategori)
- Modify: `src/app/app/page.tsx` (tambah ringkasan kuota + link)

**Interfaces:**
- Consumes: `GET .../result`, gating feature flags via endpoint `GET /api/me/features` (Create: `src/app/api/me/features/route.ts` → `{features:string[], quotaRemaining:number|null}`).

- [ ] **Step 1:** Implement `/api/me/features` + halaman hasil: skor per subtes (bar + badge LULUS/TIDAK vs passing), skor final, review per soal (jawabanmu, benar/salah, durasi, jumlah ganti jawaban; kunci & pembahasan sesuai fitur — bagian terkunci tampil kartu "Fitur paket X" bukan blank). Grafik: tren skor attempt FINISHED + akurasi per kategori; halaman graph menolak akses tanpa `score_graph` (redirect ke katalog dengan pesan).
- [ ] **Step 2:** Run: `npm run build` sukses; smoke manual: login peserta lite → lihat kunci, pembahasan terkunci; basic → pembahasan terbuka.
- [ ] **Step 3:** Commit: `feat: result page + score graphs with gating`

### Task 12: Analisis AI

**Files:**
- Create: `src/lib/ai-analysis.ts`, `src/app/api/me/analysis/route.ts`, `src/app/app/analysis/page.tsx`
- Test: `src/lib/ai-analysis.test.ts`

**Interfaces:**
- Consumes: `Attempt`+`AttemptQuestion`+`Question` (agregasi), gating `ai_analysis`.
- Produces: `buildTelemetrySummary(db, userId): Promise<Summary>` — per kategori `{category, subtes, attempts, accuracy, avgDurationMs, changeRate}` + tren antar attempt; `requestAnalysis(summary, cfg:{baseUrl, apiKey, model, fetchImpl?}): Promise<AnalysisResult>` — POST chat completions, `response_format:{type:"json_object"}`, prompt meminta output `{overview:string, categories:[{name, level:"kuat"|"sedang"|"lemah", note:string}], recommendations:string[]}` (analisis perilaku: lambat-vs-tidak-paham dari durasi vs akurasi); `GET/POST /api/me/analysis` — gating → 403; POST regenerate.

- [ ] **Step 1 (failing test):** `buildTelemetrySummary` dari attempt seeded menghasilkan angka akurasi & avgDuration benar (hitung manual di test); `requestAnalysis` dengan `fetchImpl` stub → parse JSON, throw saat API 500.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. **Step 5:** Commit: `feat: AI behavioral analysis from telemetry`

### Task 13: Admin — users, paket, aktivasi

**Files:**
- Create: `src/app/api/admin/users/route.ts` (GET list, POST create), `.../users/[id]/route.ts` (PATCH reset password/role), `.../users/[id]/activate/route.ts` (POST {packageCode, expiresAt?} → upsert UserPackage aktif, stack kuota: `quotaRemaining += package.quota`), `src/app/admin/layout.tsx` (guard ADMIN + sidebar), `src/app/admin/page.tsx`, `src/app/admin/users/page.tsx`, `src/app/admin/users/[id]/page.tsx`, `src/components/admin/ConsoleLog.tsx` (panel log aksi admin, gaya konsol)

**Interfaces:**
- Produces: aktivasi men-stack kuota (konstanta perilaku: re-aktivasi paket sama/beda menambah kuota), optional `expiresAt`.

- [ ] **Step 1:** Implement API (semua `requireRole ADMIN`; password temp acak 8 char dikembalikan sekali; ConsoleLog mencatat aksi ke localStorage per sesi — cukup fase 1).
- [ ] **Step 2:** Smoke: curl dengan cookie admin → create peserta, activate lite, cek `UserPackage.quotaRemaining=10`.
- [ ] **Step 3:** Commit: `feat: admin users + package activation`

### Task 14: Admin — exams & import soal

**Files:**
- Create: `src/app/api/admin/exams/route.ts` + `.../[id]/route.ts` (CRUD config JSON + publish toggle), `src/app/admin/exams/page.tsx`, `src/app/admin/exams/[id]/page.tsx`; `src/app/api/admin/questions/import/route.ts` (multipart: csv + zip; unzip via jszip ke `public/media/questions/`, lalu `importQuestions`), `src/app/admin/questions/page.tsx` (browser soal + form import + tampilan laporan per baris)

**Interfaces:**
- Consumes: `parseQuestionsCsv`/`importQuestions` (Task 7), `DEFAULT_EXAM_CONFIG`.

- [ ] **Step 1:** Implement API + halaman (form import drag-drop CSV+ZIP; tabel laporan: inserted/skipped/errors per baris dengan badge warna).
- [ ] **Step 2:** Smoke: curl import `docs/templates/questions-template.csv` (zip dummy berisi gambar) → inserted 2; browser soal menampilkan 2 baris; import ulang → skipped 2.
- [ ] **Step 3:** Commit: `feat: admin exams + question import`

### Task 15: Panduan PDF (upload admin + viewer peserta)

**Files:**
- Create: `src/app/api/admin/guides/route.ts` (POST multipart PDF → simpan `public/media/guides/` + record `GuideDoc`; size < 25 MB), `src/app/admin/guides/page.tsx`, `src/app/app/guides/page.tsx`, `src/app/app/guides/[id]/page.tsx` (viewer `<iframe src="/media/guides/<file>">` + judul)

- [ ] **Step 1:** Implement. **Step 2:** Smoke: upload PDF dummy → muncul di list admin & peserta; iframe render. **Step 3:** Commit: `feat: guide docs upload + viewer`

### Task 16: Deploy systemd + E2E smoke end-to-end

**Files:**
- Create: `deploy/cpns-tryout.service`, `deploy/README.md` (env, build, unit install)

**Interfaces:**
- Consumes: semua task sebelumnya.

- [ ] **Step 1:** Discover LAN IP: `ip -4 addr show scope global` (catat di README); tulis unit: `ExecStart=/usr/bin/npm run start -- -p 3450 -H <LAN_IP>`, `WorkingDirectory=/root/project/cpns-tryout`, `Environment=NODE_ENV=production`, `EnvironmentFile=/root/project/cpns-tryout/.env.production`; `npm run build` dulu di repo.
- [ ] **Step 2:** `cp deploy/cpns-tryout.service /etc/systemd/system/ && systemctl daemon-reload && systemctl enable --now cpns-tryout` → `ss -tlnp | grep 3450` menunjukkan bind ke LAN IP.
- [ ] **Step 3 (E2E smoke, curl + browser):** (a) login admin di `http://<LAN_IP>:3450/login` → 200 + cookie; (b) buat peserta + activate pro; (c) login peserta; (d) POST start attempt → enter TWK → submit jawaban (beberapa benar/salah + 1 ganti jawaban) → enter TIU → TKP → finish → GET result: skor & pass sesuai perhitungan manual; (e) grafik & analisis AI terbuka untuk pro; (f) tangkap screenshot dashboard peserta + admin, simpan `docs/screenshots/`.
- [ ] **Step 4:** Commit: `chore: systemd deploy + e2e smoke verified`; README berisi cara pakai admin (import CSV, buat akun, aktivasi).

---

## Self-Review

- **Spec coverage:** simulator CAT+timer (T8,9,10), telemetri (T8, T12), pembahasan+gating (T9,11), grafik (T11), AI (T12), paket & aktivasi manual (T6,13), admin import CSV+gambar (T7,14), PDF panduan (T15), auth admin-created (T3,13), deploy LAN systemd (T16). Payment, bimbel, ranking nasional, registrasi mandiri — sesengaja non-goal spec, tidak ada task.
- **Step scan:** setiap step satu aksi dengan hasil cekabel; tanpa "TBD"; signature & angka eksak (kuota 10/20/50, passing 65/80/166, bobot 30/40/30, port 3450) tertulis.
- **Type consistency:** `AttemptScore`, `Feature`, `Subtes`, `PrismaTx`, nama error class konsisten antar task (didefinisikan di T4/T5/T6/T8, dipakai di T8/T9/T12).
- **Review Focus:** tiap item punya test di task pemiliknya (T8 ×2, T9, T6, T7, T8-clamp).
- **Proporsi:** plan ±16 task; tiap task ringkas, kode hanya signature + assertion, tanpa transcript implementasi.
