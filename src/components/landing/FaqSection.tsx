"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const FAQS = [
  {
    q: "Apa bedanya paket yang tersedia?",
    a: "Setiap paket memberi akses simulasi CAT SKD 110 soal (TWK, TIU, TKP) beserta kuota kesempatan tryout sesuai paketnya—mulai dari latihan reguler hingga analisis AI dan pembahasan lengkap.",
  },
  {
    q: "Bagaimana cara mendapatkan akun dan mulai tryout?",
    a: "Klik tombol Hubungi via WhatsApp di paket yang Anda pilih. Admin kami akan membantu konfirmasi dan membuatkan akun login secara manual untuk Anda.",
  },
  {
    q: "Ada berapa mode tryout dan apa bedanya?",
    a: "Tiga mode: Kasual (timer per subtes berurutan, pengawasan ringan, cocok untuk latihan harian), Ketat (sama seperti Kasual tetapi wajib layar penuh dan ujian otomatis selesai pada pelanggaran ke-3), dan Resmi (aturan SKD terbaru: 110 soal dalam satu blok 100 menit, semua subtes bebas dijawab dan ditinjau ulang, nilai kumulatif maks 550).",
  },
  {
    q: "Evaluasi kelemahan saya dengan AI — apakah data pribadi saya dikirim?",
    a: "Tidak. AI hanya menerima ringkasan agregat anonim (pola waktu, akurasi per kategori, dan riwayat tryout) tanpa nama, email, atau identitas lainnya.",
  },
  {
    q: "Bagaimana cara kerja AI Analisis membaca kelemahan saya?",
    a: "Selama tryout berlangsung, sistem mencatat waktu pengerjaan di setiap nomor soal. Setelah selesai, AI memetakan sub-materi yang terlalu lambat atau akurasinya rendah lalu memberi saran perbaikan spesifik.",
  },
  {
    q: "Apakah kisi-kisi TWK, TIU, dan TKP mengikuti standar CAT BKN?",
    a: "Ya, simulasi mengikuti komposisi resmi SKD (30 TWK ambang 65, 35 TIU ambang 80, 45 TKP ambang 166) dengan nilai kumulatif maksimum 550. Mode Resmi menjalankannya dalam satu blok 100 menit sesuai KepmenPANRB 674/2026.",
  },
];

export default function FaqSection() {
  const [openIdx, setOpenIdx] = useState<number>(0);

  return (
    <div className="flex flex-col gap-4">
      {FAQS.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div
            key={item.q}
            className={cn(
              "rounded-xl border bg-card transition-colors",
              isOpen ? "border-primary/40 shadow-xs" : "border-border"
            )}
          >
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? -1 : idx)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
            >
              <span className="text-base font-semibold text-foreground">{item.q}</span>
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full transition-colors",
                  isOpen ? "bg-accent text-primary" : "bg-secondary text-muted-foreground"
                )}
              >
                <ChevronDown
                  className={cn("size-4 transition-transform duration-200", isOpen && "rotate-180")}
                  aria-hidden
                />
              </span>
            </button>
            {isOpen && (
              <div className="px-5 pb-5 text-sm leading-relaxed text-muted-foreground">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
