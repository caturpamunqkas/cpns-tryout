# Papan Peringkat per Tryout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Papan peringkat per tryout (top 20 + baris "Kamu" di posisi 21 dengan peringkat asli), dihitung langsung dari `Attempt` FINISHED.

**Architecture:** Fungsi murni di `src/lib/leaderboard.ts` (select best attempt per peserta, ranking, statistik, masking nama) → dipakai API `GET /api/exams/[id]/leaderboard` dan kartu posisi di hasil. Halaman papan di `/app/tryout/[id]/leaderboard` fetch API.

**Tech Stack:** Next.js App Router, Prisma (SQLite), Vitest, shadcn/ui + lucide.

**Spec:** `docs/superpowers/specs/2026-12-16-leaderboard-design.md`

## Global Constraints

- Satu baris per peserta = attempt terbaik (kumulatif tertinggi, tie-break durasi tercepat).
- Hanya `Attempt.status = FINISHED`, `examId` sama, `mode` = `examMode(exam.config)`.
- Tampilkan maks 20 baris; bila peringkat viewer > 20, baris ke-21 berisi peserta itu dengan nomor peringkat aslinya.
- Nama disamarkan `maskName` (kata pertama + inisial), email tidak pernah dikirim ke klien.
- Papan boleh dilihat semua peserta login (dan admin), termasuk sebelum mengerjakan.
- Tanpa perubahan schema Prisma. Tanpa gradien (preferensi UI user), ikon lucide, tanpa emoji.

## Review Focus

- Attempt dengan skor `null` (data lama) tidak boleh bikin `NaN` di kumulatif/statistik → anggap 0.
- `finishedAt` null pada attempt FINISHED (data anomali) → durasi 0, tidak crash.
- Viewer belum punya attempt FINISHED di mode exam ini → `me = null`, papan tetap tampil.
- Nama kosong / satu kata → `maskName` tetap menghasilkan string layak ("Peserta" atau "Budi").
- Ranking dengan nilai & durasi identik → urutan deterministik (finishedAt, lalu userId).

---

### Task 1: Lib`leaderboard.ts` + tes

**Files:**
- Create: `src/lib/leaderboard.ts`
- Test: `src/lib/leaderboard.test.ts`

**Interfaces:**
- Consumes: `type Subtes` dari `@/lib/config`.
- Produces:
```ts
export interface AttemptLite {
  userId: number;
  name: string;
  scoreTwk: number | null;
  scoreTiu: number | null;
  scoreTkp: number | null;
  finishedAt: Date | null;
}
export interface LeaderboardRow {
  rank: number; name: string; cumulative: number;
  twk: number; tiu: number; tkp: number;
  durationMs: number; passedAll: boolean; isMe: boolean;
}
export interface LeaderboardStats {
  avg: number; median: number; max: number; passCount: number; passPercent: number;
}
export interface LeaderboardResult {
  total: number;
  stats: LeaderboardStats;
  rows: LeaderboardRow[];              // top 20
  me: LeaderboardRow | null;           // hanya bila viewer peringkat > 20
  viewerRank: number | null;
  viewerPercentile: number | null;     // "di atas X% peserta"
}
export function maskName(full: string): string
export function buildLeaderboard(
  attempts: (AttemptLite & { durationMs: number })[],
  viewerId: number | null,
  passing: Record<Subtes, number>
): LeaderboardResult
```
`durationMs` dihitung pemanggil (API) dari `finishedAt - startedAt` (0 bila null), agar fungsi murni & mudah dites.

- [ ] **Step 1: Tulis tes gagal** `src/lib/leaderboard.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { buildLeaderboard, maskName, type AttemptLite } from "./leaderboard";

const PASSING = { TWK: 65, TIU: 80, TKP: 166 };
const mk = (over: Partial<AttemptLite & { durationMs: number }> = {}) => ({
  userId: 1, name: "Budi Santoso", scoreTwk: 70, scoreTiu: 90, scoreTkp: 170,
  finishedAt: new Date("2026-12-01T10:00:00Z"), durationMs: 5_000_000, ...over,
});

describe("maskName", () => {
  it("kata pertama + inisial", () => {
    expect(maskName("Budi Santoso")).toBe("Budi S.");
    expect(maskName("Ani Putri Lestari")).toBe("Ani P. L.");
    expect(maskName("Budi")).toBe("Budi");
    expect(maskName("  ")).toBe("Peserta");
  });
});

describe("buildLeaderboard", () => {
  it("satu baris per peserta pakai kumulatif tertinggi", () => {
    const r = buildLeaderboard([
      mk({ userId: 1, scoreTwk: 60, scoreTiu: 80, scoreTkp: 150 }), // 290
      mk({ userId: 1, scoreTwk: 80, scoreTiu: 100, scoreTkp: 180 }), // 360
      mk({ userId: 2, name: "Ani", scoreTwk: 100, scoreTiu: 120, scoreTkp: 200 }), // 420
    ], null, PASSING);
    expect(r.total).toBe(2);
    expect(r.rows.map((x) => [x.name, x.cumulative, x.rank])).toEqual([
      ["Ani", 420, 1], ["Budi S.", 360, 2],
    ]);
  });

  it("tie-break durasi lebih cepat menang; skor null dianggap 0", () => {
    const r = buildLeaderboard([
      mk({ userId: 1, name: "Lambat", scoreTwk: 100, scoreTiu: 100, scoreTkp: 200, durationMs: 9_000 }),
      mk({ userId: 2, name: "Cepat", scoreTwk: 100, scoreTiu: 100, scoreTkp: 200, durationMs: 4_000 }),
      mk({ userId: 3, name: "Null", scoreTwk: null, scoreTiu: null, scoreTkp: null, durationMs: 1_000 }),
    ], null, PASSING);
    expect(r.rows.map((x) => x.name)).toEqual(["Cepat", "Lambat", "Null"]);
    expect(r.rows[2].cumulative).toBe(0);
  });

  it("statistik & lulus ambang", () => {
    const r = buildLeaderboard([
      mk({ userId: 1, scoreTwk: 65, scoreTiu: 80, scoreTkp: 166 }),  // lulus, 311
      mk({ userId: 2, scoreTwk: 50, scoreTiu: 60, scoreTkp: 120 }),   // gagal, 230
    ], null, PASSING);
    expect(r.stats).toEqual({ avg: 270.5, median: 270.5, max: 311, passCount: 1, passPercent: 50 });
    expect(r.rows[0].passedAll).toBe(true);
    expect(r.rows[1].passedAll).toBe(false);
  });

  it("kosong", () => {
    const r = buildLeaderboard([], 7, PASSING);
    expect(r).toMatchObject({ total: 0, rows: [], me: null, viewerRank: null, viewerPercentile: null });
  });

  it("top 20; viewer > 20 dikembalikan di me dengan peringkat asli", () => {
    const many = Array.from({ length: 30 }, (_, i) =>
      mk({ userId: i + 1, name: `Peserta ${i + 1}`, scoreTwk: 100 - i, scoreTiu: 100, scoreTkp: 100 })
    );
    const r = buildLeaderboard(many, 25, PASSING);
    expect(r.rows).toHaveLength(20);
    expect(r.me).toMatchObject({ rank: 25, isMe: true, name: "Peserta 25." }); // "Peserta 25" -> "Peserta 2."? lihat Step 3
    expect(r.viewerRank).toBe(25);
    expect(r.viewerPercentile).toBe(17); // (30-25)/30 = 16.67 -> 17
  });

  it("viewer di 20 besar → me null, baris isMe true", () => {
    const many = Array.from({ length: 25 }, (_, i) =>
      mk({ userId: i + 1, name: `Peserta ${i + 1}`, scoreTwk: 100 - i, scoreTiu: 100, scoreTkp: 100 })
    );
    const r = buildLeaderboard(many, 3, PASSING);
    expect(r.me).toBeNull();
    expect(r.rows.find((x) => x.isMe)?.rank).toBe(3);
    expect(r.viewerRank).toBe(3);
  });

  it("viewer tanpa attempt FINISHED → me null, viewerRank null", () => {
    const r = buildLeaderboard([mk({ userId: 1 })], 99, PASSING);
    expect(r.me).toBeNull();
    expect(r.viewerRank).toBeNull();
    expect(r.viewerPercentile).toBeNull();
  });
});
```

Catatan Step 1: nama `Peserta 25` → `maskName` = "Peserta 2." (kata pertama "Peserta", inisial "2.").

- [ ] **Step 2: Jalankan tes, pastikan gagal**

Run: `npx vitest run src/lib/leaderboard.test.ts`
Expected: FAIL — module `./leaderboard` belum ada.

- [ ] **Step 3: Implementasi `src/lib/leaderboard.ts`**

`maskName`: trim; pisah spasi; bila kata pertama kosong → "Peserta"; kata ke-2 dst jadi huruf awal + "."; join spasi.

`buildLeaderboard`:
1. Kelompokkan per `userId`, simpan attempt dengan kumulatif tertinggi (tie: durasi terkecil, lalu `finishedAt` paling awal, lalu `userId` terkecil).
2. Urutkan: cumulative ↓, durationMs ↑, twk ↓, finishedAt ↑ (null = paling akhir), userId ↑.
3. Map ke `LeaderboardRow` dengan rank 1..N, `isMe: userId === viewerId`, `name: maskName`.
4. Statistik: `avg = round1(sum/N)`, `median` (rata-rata dua tengah bila genap, 1 desimal), `max`, `passCount` (passedAll), `passPercent = round(passCount/N*100)`; N=0 → semua 0.
5. `viewerRank` = rank bila viewer ada di papan; `viewerPercentile = Math.round((N - rank) / N * 100)`; `rows = semua.slice(0, 20)`; `me = viewerRank > 20 ? row viewer : null`.
Kumulatif = `(scoreTwk ?? 0) + (scoreTiu ?? 0) + (scoreTkp ?? 0)`; passedAll = ketiganya ≥ passing.

- [ ] **Step 4: Jalankan tes, pastikan lulus**

Run: `npx vitest run src/lib/leaderboard.test.ts`
Expected: all tests passed.

- [ ] **Step 5: Commit**

```bash
git add src/lib/leaderboard.ts src/lib/leaderboard.test.ts
git commit -m "feat(leaderboard): fungsi perhitungan papan peringkat + tes"
```

---

### Task 2: API `GET /api/exams/[id]/leaderboard`

**Files:**
- Create: `src/app/api/exams/[id]/leaderboard/route.ts`

**Interfaces:**
- Consumes: `buildLeaderboard` (Task 1), `withAuth`/`json`/`err` dari `@/lib/api`, `prisma` dari `@/lib/db`, `examMode` dari `@/lib/config`, `type ExamConfig`.
- Produces: `GET` → `{ total, stats, rows, me, viewerRank, viewerPercentile }` (401 bila belum login; 404 exam tidak ada).

- [ ] **Step 1: Implementasi route**

```ts
export const GET = withAuth("PESERTA", async (_req, { session, params }) => {
  const examId = Number(params.id);
  if (!Number.isInteger(examId)) return err("id tidak valid", 400);
  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam) return err("Tryout tidak ditemukan", 404);
  const cfg = JSON.parse(exam.config) as ExamConfig;
  const attempts = await prisma.attempt.findMany({
    where: { examId, status: "FINISHED", mode: examMode(cfg) },
    select: { userId: true, scoreTwk: true, scoreTiu: true, scoreTkp: true, startedAt: true, finishedAt: true, user: { select: { name: true } } },
  });
  const lite = attempts.map((a) => ({
    userId: a.userId, name: a.user.name,
    scoreTwk: a.scoreTwk, scoreTiu: a.scoreTiu, scoreTkp: a.scoreTkp,
    finishedAt: a.finishedAt,
    durationMs: a.finishedAt ? Math.max(0, a.finishedAt.getTime() - a.startedAt.getTime()) : 0,
  }));
  return json(buildLeaderboard(lite, session.uid, cfg.passing ?? PASSING));
});
```
`cfg.passing` fallback `PASSING` (config `ExamConfig` punya field passing). Tanpa `export` helper lain.

- [ ] **Step 2: Verifikasi tsc + tes manual**

Run: `npx tsc --noEmit -p tsconfig.json` → bersih.
Uji live setelah dev restart: `GET /api/exams/<id>/leaderboard` tanpa cookie → 401; dengan cookie peserta → 200 berisi `total`,`stats`,`rows`.

- [ ] **Step 3: Commit**

```bash
git add "src/app/api/exams/[id]/leaderboard/route.ts"
git commit -m "feat(leaderboard): endpoint GET /api/exams/[id]/leaderboard"
```

---

### Task 3: Halaman `/app/tryout/[id]/leaderboard`

**Files:**
- Create: `src/app/app/tryout/[id]/leaderboard/page.tsx`
- Create: `src/components/LeaderboardClient.tsx`

**Interfaces:**
- Consumes: API Task 2, `Table`/`Card`/`Badge` shadcn, `buttonVariants`, `formatDuration` jika ada (kalau tidak, format `mm:ss` lokal).
- Produces: halaman papan; `LeaderboardClient({ examId, examTitle }: { examId: number; examTitle: string })`.

- [ ] **Step 1: Page server**

Server component: auth sesi (pola `attempt/new/page.tsx`: `getSessionFromRequest` via cookies; belum login → `redirect("/login")`); ambil exam (`prisma.exam.findUnique`), tidak ada / belum `published` → `redirect("/app")`; render heading (judul exam + badge mode) + `<LeaderboardClient examId={exam.id} examTitle={exam.title} />`.

- [ ] **Step 2: `LeaderboardClient`**

Fetch `/api/exams/{examId}/leaderboard` saat mount (loading skeleton teks "Memuat papan peringkat…"). Layout (light, kartu, tanpa gradien):
1. Kartu ringkasan: 4 stat (Peserta, Rata-rata, Median, Tertinggi) + teks lulus ambang "27 dari 340 peserta lulus ambang (8%)".
2. Kartu "Posisi kamu": bila `viewerRank != null` → "Peringkat #12 dari 340 · di atas 86% peserta"; bila belum mengerjakan → teks "Kamu belum menyelesaikan tryout ini di mode ini — kerjakan untuk melihat posisimu." + tombol "Mulai Tryout" (`/app/attempt/new?examId=`).
3. Tabel peringkat (shadcn Table): kolom `#`, `Peserta`, `Kumulatif`, `TWK`, `TIU`, `TKP`, `Durasi`, `Status`. `rows` (≤20); bila `me !== null`, render pemisah baris "⋯" + baris `me` dengan `rank` aslinya. Baris `isMe` / `me` ber-highlight `bg-accent`. Badge Status: `Lulus` (bg-ok-soft text-ok) / `Belum` (bg-secondary text-muted-foreground). Durasi format `mm:ss` atau `jm mm`.
4. `total === 0`: empty state "Belum ada peserta yang menyelesaikan tryout ini."
5. Header: tombol kembali ke `/app` (`variant outline`) dan "Mulai Tryout" (`/app/attempt/new?examId=`).

- [ ] **Step 3: Verifikasi**

`npx tsc --noEmit -p tsconfig.json` bersih; buka halaman di dev dengan akun yang punya attempt FINISHED → tabel & baris "Kamu" tampil; cek lebar mobile 390px tidak overflow.

- [ ] **Step 4: Commit**

```bash
git add src/app/app/tryout src/components/LeaderboardClient.tsx
git commit -m "feat(leaderboard): halaman papan peringkat tryout"
```

---

### Task 4: Tautan & kartu posisi di hasil

**Files:**
- Modify: `src/app/app/(main)/page.tsx` (kartu exam → tautan "Papan Peringkat")
- Modify: `src/app/app/(main)/attempt/new/page.tsx` (tautan papan)
- Modify: `src/app/api/attempts/[id]/result/route.ts` (tambah `examId` di response)
- Modify: `src/components/ResultClient.tsx` (kartu "Posisi kamu" + tautan papan)

**Interfaces:**
- Consumes: `LeaderboardResult` via fetch `GET /api/exams/{examId}/leaderboard`; `ResultData` ditambah `examId: number`.

- [ ] **Step 1: Tautan kartu exam dashboard**

Di daftar `exams.map(...)` pada `src/app/app/(main)/page.tsx`, di area aksi kartu tambah Link outline kecil `Papan Peringkat` → `/app/tryout/${exam.id}/leaderboard` (lucide `Trophy`, `aria-hidden`), sejajar dengan tombol yang ada.

- [ ] **Step 2: Tautan di halaman mulai**

`src/app/app/(main)/attempt/new/page.tsx`: tautan teks `Trophy` "Lihat Papan Peringkat" → `/app/tryout/${exam.id}/leaderboard` di area info mode/aturan.

- [ ] **Step 3: `examId` di response hasil**

`src/app/api/attempts/[id]/result/route.ts`: tambah `examId: attempt.examId` di objek response JSON; `ResultData` di `ResultClient.tsx` tambah `examId: number`.

- [ ] **Step 4: Kartu "Posisi kamu" di hasil**

`ResultClient.tsx`: setelah `data` ada, `fetch(`/api/exams/${data.examId}/leaderboard`)`; simpan state `lb` (`{ total, viewerRank, viewerPercentile } | null`). Tampilkan Card di dekat hero bila `lb?.viewerRank`:
"Peringkat #12 dari 340 · di atas 86% peserta" + Link "Lihat Papan Peringkat" → `/app/tryout/${data.examId}/leaderboard`. Gagal fetch → diem (tidak blokir hasil).

- [ ] **Step 5: Verifikasi & commit**

`npx tsc --noEmit -p tsconfig.json` bersih; `npm run build` exit 0; live dev: hasil attempt menampilkan kartu posisi & tautan papan; dashboard punya tautan Papan Peringkat.
```bash
git add -A && git commit -m "feat(leaderboard): tautan papan dari dashboard/tryout + kartu posisi di hasil"
```
