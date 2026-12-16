# Papan Peringkat per Tryout — Design

Tanggal: 2026-12-16
Status: menunggu persetujuan

## Tujuan

Peserta tahu posisi kemampuannya di sebuah tryout: peringkat dirinya dibanding peserta lain,
plus pembanding (rata-rata, median, nilai tertinggi, persentase lulus ambang) — tanpa membuka
identitas peserta lain.

## Keputusan produk (dari diskusi)

- **Satu exam = satu mode.** Papan per tryout otomatis satu mode. Bila admin mengubah mode exam
  setelah ada attempt lama, attempt dengan `mode` berbeda dari mode exam saat ini tidak
  dimasukkan ke papan (mencegah Kasual dibandingkan Resmi).
- **Terbuka untuk semua peserta yang login**, termasuk yang belum mengerjakan tryout.
- **Satu baris per peserta = attempt terbaik** (kumulatif tertinggi). Attempt lain tidak tampil.
- **Tampilkan maksimal 20 peringkat.** Bila peserta yang login berada di peringkat > 20, barisnya
  ditambahkan di posisi tabel ke-21 dengan **nomor peringkat aslinya** (bukan "21").
- Pendekatan: **A — hitung langsung saat request** dari tabel `Attempt` FINISHED. Tidak ada tabel
  atau cache baru.

## Non-goals

- Papan lintas tryout / all-time.
- Riwayat semua attempt peserta di papan publik.
- Indikator efisiensi (detik/soal, akurasi, ganti jawaban) di papan publik — tetap di halaman
  hasil pribadi.
- Export / share gambar papan.

## Perhitungan

Ambil `Attempt` dengan `examId`, `status = FINISHED`, `mode = examMode(exam.config)`.

Per attempt: `kumulatif = scoreTwk + scoreTiu + scoreTkp`, `durasiMs = finishedAt - startedAt`,
`lulus = scoreTwk ≥ passing.TWK && scoreTiu ≥ passing.TIU && scoreTkp ≥ passing.TKP`
(passing dari `exam.config.passing`).

1. **Best per peserta**: untuk setiap `userId`, pilih attempt dengan kumulatif tertinggi;
   tie-break durasi tercepat.
2. **Urutan peringkat** (maks 1 baris per peserta): kumulatif ↓ → durasi ↑ → `scoreTwk` ↓ →
   `finishedAt` ↑. Nomor peringkat 1..N berurutan (tidak ada peringkat kembar).
3. **Statistik papan**: jumlah peserta, rata-rata kumulatif (1 desimal), median, kumulatif
   tertinggi, jumlah & persentase lulus ambang.
4. **Persentil peserta**: `di atas X% peserta` = `round((N − peringkat) / N × 100)`.
5. **Nama**: disamarkan — kata pertama + inisial kata berikutnya ("Budi Santoso" → "Budi S.").
   Email tidak pernah dikirim ke klien.

## Bagian yang dibangun

| Bagian | Isi |
|---|---|
| `src/lib/leaderboard.ts` | Fungsi murni: `bestPerUser`, `rankEntries`, `summarize`, `maskName`, `buildLeaderboard(attempts, viewerId, passing)` — gampang dites tanpa DB |
| `GET /api/exams/[id]/leaderboard` | Wajib login (session). Ambil attempt FINISHED exam tsb, panggil `buildLeaderboard`, kembalikan `{ total, stats, rows (≤20), me (atau null) }` |
| `/app/tryout/[id]/leaderboard` | Halaman papan: ringkasan statistik di atas, tabel peringkat (peringkat, nama, kumulatif, TWK, TIU, TKP, durasi, badge Lulus/Belum), baris "Kamu" di-highlight; bila peringkat > 20 baris ke-21 berisi peserta itu dengan nomor peringkat aslinya. Empty state bila belum ada yang selesai |
| Tautan | Kartu tryout di dashboard → "Papan Peringkat"; halaman mulai (`/app/attempt/new`) → tautan papan |
| Kartu hasil | Di halaman hasil attempt: "Posisi kamu: #12 dari 340 · di atas 86%" (pakai `buildLeaderboard` langsung di server) |
| `src/lib/leaderboard.test.ts` | Tes: best attempt per user, tie-break, masking nama, pemotongan 20 + baris ke-21 dengan peringkat asli, empty state, persentil |

## Kontrak API

`GET /api/exams/:id/leaderboard` (sesi login; 401 bila belum)

```json
{
  "total": 340,
  "stats": { "avg": 298.4, "median": 301, "max": 412, "passCount": 27, "passPercent": 8 },
  "rows": [
    { "rank": 1, "name": "Budi S.", "cumulative": 412, "twk": 95, "tiu": 125, "tkp": 192, "durationMs": 4980000, "passedAll": true, "isMe": false }
  ],
  "me": { "rank": 34, "name": "Ani P.", "cumulative": 287, "twk": 70, "tiu": 85, "tkp": 132, "durationMs": 5400000, "passedAll": false, "isMe": true }
}
```

`rows` berisi top 20; `me` diisi hanya bila peserta login punya attempt FINISHED di mode exam
saat ini, dan `me.rank > 20` (bila `me.rank ≤ 20`, barisnya sudah ada di `rows`).

## Kasus tepi

- Belum ada attempt selesai → `total 0`, tabel kosong, pesan "Belum ada peserta yang
  menyelesaikan tryout ini".
- Peserta belum mengerjakan → papan tetap tampil, tanpa baris "Kamu"; ada info "Kerjakan tryout
  ini untuk melihat posisimu".
- Exam tidak ada / belum publish → 404 / redirect `/app`.
- Peserta non-PESERTA (admin) → papan tetap bisa dilihat, tanpa baris "Kamu".

## Ukuran pekerjaan

Sedang: 1 lib + tes, 1 endpoint, 1 halaman, 2 tautan + 1 kartu hasil. Tidak ada perubahan
schema Prisma.
