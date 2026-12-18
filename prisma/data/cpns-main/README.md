# Bank soal

File CSV di folder ini diimpor otomatis setiap `cpns.exe` dijalankan.
Nama file menentukan subtes (`twk`, `tiu`, `tkp`) dan jenis (`kunci_*` = kunci jawaban).
Subfolder diabaikan, jadi file lama bisa dipindah ke `arsip/`.

## Soal

`twk.csv`, `tiu.csv`, `tkp.csv` — kolom: `No,Tema,Soal,Pilihan A..E`.
Nomor `No` adalah nomor global per subtes dan dipakai untuk upsert
(impor ulang memperbarui baris yang sama, tidak menduplikasi).

## Kunci

- `kunci_twk.csv` — `No,Tema,Jawaban`; `No` = nomor **dalam tema**.
- `kunci_tiu.csv` — kerangka kosong; isi kolom `Jawaban` (A–E) per baris.
  Selama kosong, TIU berstatus *menunggu kunci* dan startup mencetak
  `ERROR tidak ada kunci sah` — itu normal, bukan kerusakan data.
- `kunci_tkp.csv` — `No,Tema,Jawaban,Skor`; 5 baris berurutan per soal
  (satu baris per opsi, `Skor` 1–5, tepat satu opsi berskor 5).
  Bentuk ringkas `a=2, b=3, ...` juga diterima.

Impor kunci bersifat atomik: kunci lama satu subtes hanya diganti bila
seluruh baris baru sah.

## Catatan data

- `tiu.csv` No 274 belum punya `Pilihan E`, No 291 terpotong (tanpa pilihan).
  Keduanya dilewati saat impor sampai dilengkapi.
