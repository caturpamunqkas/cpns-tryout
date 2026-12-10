# Design Doc — SaaS Tryout CPNS

Tanggal: 2026-12-10
Status: menunggu approval

## Intent & Why

Membangun SaaS latihan soal CPNS berbasis web. Peserta mengerjakan tryout simulasi CAT (TWK/TIU/TKP), membaca panduan PDF berisi kisi-kisi, dan mendapat analisis AI atas cara mereka menjawab (bukan cuma skor). Pemilik konten (user) adalah administrator tunggal yang meng-import bank soal CSV, gambar soal, dan PDF panduan yang sudah disiapkan.

Pembeda dari kompetitor (ayocpns dkk.): telemetri perilaku per soal (durasi jawab, pola ganti jawaban, akurasi per kategori) yang dianalisis AI menjadi insight seperti "kamu lambat di soal logic karena kecepatan, bukan konsep".

## Goals

- Simulator CAT: soal satu per satu, timer per sesi, navigasi antar soal, passing grade per subtes (TWK/TIU/TKP) sesuai KepmenPANRB.
- Telemetri per soal: waktu jawab per soal, jumlah perubahan jawaban, urutan pengerjaan.
- Pembahasan setelah sesi: kunci jawaban + pembahasan tertulis per soal.
- Grafik skor: tren skor antar tryout, akurasi per kategori/subtopik.
- AI analysis: ringkasan perilaku peserta dari telemetri (dipanggil on-demand per peserta).
- Paket akses berlapis: Lite (10 tryout), Basic (20), Pro (50) dengan fitur bertingkat (kunci jawaban / pembahasan / grafik skor / AI analysis).
- Dashboard admin: import CSV soal + folder gambar + upload PDF panduan, kelola paket & user, aktivasi paket manual.
- Pembaca PDF panduan (kisi-kisi) di sisi peserta.
- Auth: email + password (peserta), satu akun admin.

## Non-Goals (fase 1)

- Payment gateway — paket diaktifkan manual oleh admin dari dashboard.
- Bimbel live, video series, komunitas/Telegram, ranking nasional realtime.
- Import soal bergambar otomatis dari PDF (gambar disiapkan terpisah oleh admin).
- Mobile app.

## Anti-Goals (gagal walau "jadi")

- Tryout tanpa timer/telemetri yang benar — simulator CAT yang tidak presisi waktunya merusak kredibilitas analisis AI.
- Konten soal bisa dilihat sebelum dibayar (inspeksi network harus tidak membocorkan soal paket yang belum dibeli).
- AI analysis yang generik (tidak dibaca dari data telemetri peserta itu sendiri).

## Constraints

- Development & runtime awal di server existing (2 vCPU, 2 GB RAM, sudah jalan systemd unit lain). Harus hemat RAM.
- Bank soal: CSV text-only dengan markdown tabel di kolom teks + kolom `images` berisi referensi nama file gambar terpisah.
- UI style: dashboard gelap-kartu — slate `#0b1120`, aksen biru `#118eea`, badge status berwarna (preferensi user, dipertahankan dari project sebelumnya).

## Approaches (cara membangun)

| Opsi | Trade-off | Hasil |
|---|---|---|
| A. FastAPI + React SPA | Cocok simulator interaktif, pola sudah familiar di server ini | dipertimbangkan |
| B. **Next.js monolith** (App Router + Prisma + SQLite di dev) | Satu codebase satu deploy, SSR untuk halaman marketing, user sudah terbiasa | **DIPILIH (user)** |
| C. LMS jadi (Moodle) | Cepat tapi tidak cocok untuk CAT + telemetri + paket akses; berat (±1 GB RAM) | dibuang |

User memilih Next.js karena sudah terbiasa. Next.js menang atas opsi A dari preferensi user, bukan teknis murni.

## Keputusan yang sudah diputuskan

- **Stack**: Next.js (App Router, TypeScript) + Prisma + SQLite untuk dev; desain schema agar mudah migrasi ke Postgres saat pindah VPS.
- **Deploy dev**: satu systemd unit `nextjs cpns-tryout`, bind ke IP LAN sesuai preferensi user, port tetap.
- **Auth**: email + password, **tanpa registrasi mandiri** — akun peserta dibuat/diinvite oleh admin dari dashboard; role `admin` dan `peserta`.
- **Model data inti**: `User`, `Package` (lite/basic/pro, kuota tryout, fitur), `UserPackage` (sisa kuota, aktif), `Exam` (paket tryout), `Question` (subtes, kategori/subtopik, teks markdown, images[], opsi, kunci, pembahasan), `Attempt` (sesi tryout + skor per subtes), `AnswerEvent` (soal, durasi, jawaban akhir, jumlah ganti jawaban), `GuideDoc` (PDF panduan).
- **Proteksi konten**: soal/pembahasan hanya dikirim via server API setelah cek hak akses; soal paket yang belum dibeli tidak pernah sampai ke client.
- **AI analysis**: panggilan ke LLM API (provider OpenAI-compatible, API key via env) yang diberi ringkasan telemetri peserta; output insight per kategori + rekomendasi latihan. Fitur terkunci kecuali paket mengizinkan.
- **Komposisi tryout: acak per attempt** (keputusan user): tiap attempt menarik soal secara acak dari bank sesuai konfigurasi Exam (jumlah per subtes/kategori); dua peserta pada tryout yang sama bisa melihat soal berbeda. Set soal yang terdraw di-**snapshot** ke dalam attempt (tabel join attempt↔question berisi urutan) agar pembahasan dan telemetri tetap reproducible meski bank soal berubah.
- **Timer & penilaian: model SKD resmi** (keputusan user): waktu terpisah per subtes dengan kunci berurutan (keluar dari TWK tidak bisa kembali); TKP dinilai per pilihan 1–5 poin; skor akhir tertimbang TWK 30% / TIU 40% / TKP 30%; passing grade per subtes sesuai KepmenPANRB sebagai konfigurasi. Konsekuensi: CSV TKP wajib memuat poin per pilihan jawaban (bukan satu kunci tunggal), dan opsi soal non-TKP berbentuk benar/salah.
- **Deploy fase 1: LAN/internal saja** (keputusan user) — bind ke IP LAN, tanpa domain/TLS/reverse proxy; domain publik + HTTPS + reverse proxy ditambahkan saat go-public.

- **Paket & akses** (keputusan saya, reviewer check): semua Exam bisa dikerjakan siapa pun yang punya paket aktif — kuota tryout yang membatasi, bukan mapping exam→paket. GuideDoc (PDF kisi-kisi) gratis untuk semua user terdaftar (berfungsi juga sebagai materi pemasaran).
- **Paket lifecycle** (keputusan saya): kuota berkurang per attempt; re-aktivasi menambah kuota (stack); ada field masa berlaku opsional; saat kuota 0 peserta tetap bisa melihat riwayat attempt, pembahasan, grafik, dan analisis AI lama — yang terkunci hanya attempt baru.
- **DB di server ini**: hanya ada Redis (tanpa Postgres). SQLite untuk dev di sini; Postgres dipasang saat pindah ke VPS produksi. Skala awal diasumsikan pilot kecil (belasan–puluhan peserta).
- **Diserahkan ke builder**

- Detail UI/UX halaman (layout dashboard peserta & admin, komponen grafik).
- Skema validasi import CSV (template kolom, error report per baris).
- Pilihan chart library (recharts dsb), styling solution (Tailwind dsb) — asalkan warna sesuai constraint.
- Pola penanganan timer client yang anti-cheat ringan (waktu autoritatif di server, client hanya display + heartbeat).
- Struktur repo & script migrasi.
