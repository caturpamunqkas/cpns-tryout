import Link from "next/link";
import {
  AlertTriangle,
  BarChart3,
  Check,
  Clock,
  LayoutGrid,
  Lightbulb,
  MessageSquare,
  Monitor,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { PACKAGE_FEATURES } from "@/lib/config";
import { formatRupiah } from "@/lib/format";
import { getWhatsAppUrl } from "@/lib/whatsapp";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import BrandMark from "@/components/BrandMark";
import Reveal from "@/components/landing/Reveal";
import FaqSection from "@/components/landing/FaqSection";

const FEATURE_LABEL: Record<string, string> = {
  answer_key: "Kunci jawaban & skor otomatis",
  written_discussion: "Pembahasan soal tertulis",
  score_graph: "Grafik perkembangan skor SKD",
  ai_analysis: "AI Analisis waktu & saran belajar",
};

export const instant = false;

export default async function Home() {
  interface LandingPackage {
    code: string;
    name: string;
    quota: number;
    price: number;
    durationDays: number | null;
    tagline: string | null;
    highlights: string[];
    badge: string | null;
    features: string[];
  }
  const FALLBACK_PACKAGES: LandingPackage[] = [
    { code: "lite", name: "Lite", quota: 10, price: 0, durationDays: null, tagline: null, highlights: [], badge: null, features: PACKAGE_FEATURES.lite },
    { code: "basic", name: "Basic", quota: 20, price: 0, durationDays: null, tagline: null, highlights: [], badge: null, features: PACKAGE_FEATURES.basic },
    { code: "pro", name: "Pro", quota: 50, price: 0, durationDays: null, tagline: null, highlights: [], badge: null, features: PACKAGE_FEATURES.pro },
  ];
  let packages: LandingPackage[] = [];
  try {
    const rows = await prisma.package.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }, { quota: "asc" }, { id: "asc" }],
      select: {
        code: true,
        name: true,
        quota: true,
        price: true,
        durationDays: true,
        tagline: true,
        highlights: true,
        badge: true,
        features: true,
      },
    });
    packages = rows.map((p) => ({
      code: p.code,
      name: p.name,
      quota: p.quota,
      price: p.price,
      durationDays: p.durationDays,
      tagline: p.tagline,
      highlights: JSON.parse(p.highlights || "[]") as string[],
      badge: p.badge,
      features: (JSON.parse(p.features || "[]") as string[]).length ? (JSON.parse(p.features) as string[]) : (PACKAGE_FEATURES[p.code] ?? []),
    }));
  } catch {
    packages = FALLBACK_PACKAGES;
  }
  if (packages.length === 0) packages = FALLBACK_PACKAGES;

  const featureOrder = PACKAGE_FEATURES.pro;
  const waGeneral = await getWhatsAppUrl("Halo Admin LulusCPNS, saya ingin tanya paket tryout CPNS.");
  // Precompute link per paket (server component tidak bisa await di dalam map).
  const waByCode: Record<string, string> = {};
  for (const p of packages) {
    waByCode[p.code] = await getWhatsAppUrl(`Halo Admin LulusCPNS, saya ingin pesan ${p.name} (${p.quota}x Tryout).`);
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* ── Navbar ───────────────────────────────────── */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex h-[72px] max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="shrink-0">
            <BrandMark label="LulusCPNS" />
          </Link>

          <nav className="hidden items-center gap-5 md:flex lg:gap-6" aria-label="Navigasi utama">
            <Link href="#fitur" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
              Fitur
            </Link>
            <Link href="#mode" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
              Mode Tryout
            </Link>
            <Link href="#ai-analisis" className="hidden text-sm font-medium text-muted-foreground transition-colors hover:text-foreground xl:inline">
              AI Analisis
            </Link>
            <Link href="#skd" className="hidden text-sm font-medium text-muted-foreground transition-colors hover:text-foreground xl:inline">
              Materi SKD
            </Link>
            <Link href="#paket" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
              Paket
            </Link>
            <Link href="#faq" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
              FAQ
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm", className: "h-9 px-3 font-semibold" })}>
              Masuk
            </Link>
            <a
              href={waGeneral}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ size: "sm", className: "h-9 gap-2 px-3.5 font-semibold" })}
            >
              <MessageSquare data-icon="inline-start" aria-hidden />
              <span className="hidden sm:inline">Hubungi via WhatsApp</span>
              <span className="sm:hidden">WhatsApp</span>
            </a>
          </div>
        </div>
      </header>

      {/* ── Hero Section ─────────────────────────────── */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#F8FAFC] to-[#EFF6FF] py-12 sm:py-16 lg:py-20">
        {/* Ornamen dekoratif SVG */}
        <div className="pointer-events-none absolute inset-0 mx-auto max-w-[1440px]" aria-hidden>
          <div className="absolute top-4 right-[6%] size-[360px] rounded-full bg-[#DBEAFE]/60 blur-2xl" />
          <div className="absolute top-28 right-[18%] size-[260px] rounded-full bg-[#E0E7FF]/50 blur-2xl" />
          <svg className="absolute top-8 right-10 hidden h-20 w-28 text-[#93C5FD]/60 lg:block" viewBox="0 0 112 80" fill="none">
            {Array.from({ length: 20 }).map((_, i) => (
              <circle key={i} cx={(i % 5) * 20 + 6} cy={Math.floor(i / 5) * 20 + 6} r="2" fill="currentColor" />
            ))}
          </svg>
          <svg className="absolute right-4 bottom-4 hidden h-[360px] w-[620px] text-[#93C5FD]/50 lg:block" viewBox="0 0 620 360" fill="none">
            <path d="M0 300 C140 210 250 320 390 180 C490 80 560 110 620 30" stroke="currentColor" strokeWidth="2" strokeDasharray="8 8" />
          </svg>
        </div>

        <div className="relative mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12">
          <Reveal className="flex flex-col gap-6 lg:col-span-6">
            <Badge variant="outline" className="h-8 gap-2 border-[#BFDBFE] bg-card px-3 text-xs font-semibold text-[#1D4ED8]">
              <Sparkles className="size-3.5 text-primary" aria-hidden />
              Simulasi CAT SKD · 3 Mode: Kasual, Ketat, Resmi
            </Badge>

            <h1 className="text-[32px] leading-[1.15] font-semibold tracking-tight text-foreground sm:text-[42px]">
              Ukur Kesiapan TWK, TIU & TKP—Dengan AI yang Tahu Kenapa Kamu Lambat
            </h1>

            <p className="max-w-[52ch] text-base leading-relaxed text-muted-foreground">
              Bukan sekadar melihat skor akhir. AI kami mencatat durasi pengerjaan di setiap sub-materi dan memberi saran latihan yang tepat sasaran.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={waGeneral}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ size: "lg", className: "h-11 gap-2 px-5 font-semibold shadow-sm" })}
              >
                <MessageSquare data-icon="inline-start" aria-hidden />
                Hubungi via WhatsApp
              </a>
              <Link
                href="#ai-analisis"
                className={buttonVariants({ variant: "outline", size: "lg", className: "h-11 gap-2 bg-card px-5 font-semibold" })}
              >
                <BarChart3 data-icon="inline-start" aria-hidden />
                Lihat Contoh Analisis
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground">
              {["CAT BKN 110 Soal", "Mode Resmi SKD 2026", "Pembahasan Lengkap"].map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <span className="flex size-4 items-center justify-center rounded-full bg-ok-soft text-ok">
                    <Check className="size-2.5" aria-hidden />
                  </span>
                  {item}
                </span>
              ))}
            </div>
          </Reveal>

          {/* Hero Right: Preview Kartu Laporan AI Analisis */}
          <Reveal delay={80} className="lg:col-span-6">
            <Card className="rounded-2xl border border-border bg-card p-6 shadow-lg">
              <CardContent className="flex flex-col gap-5 p-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-primary">
                      <Sparkles className="size-4" aria-hidden />
                    </span>
                    <span className="text-sm font-semibold text-foreground">Laporan AI Analisis · Simulasi SKD #1</span>
                  </div>
                  <Badge variant="secondary" className="num text-xs text-muted-foreground">
                    110 Soal · CAT BKN
                  </Badge>
                </div>

                <div className="flex flex-col gap-3">
                  {[
                    { label: "TWK · 95 (Ambang 65)", pct: "63%", bar: "bg-[#10B981]", tag: "Lulus", tagCls: "bg-ok-soft text-ok" },
                    { label: "TIU · 75 (Ambang 80)", pct: "43%", bar: "bg-[#F59E0B]", tag: "Di Bawah Ambang", tagCls: "bg-warn-soft text-warn" },
                    { label: "TKP · 182 (Ambang 166)", pct: "81%", bar: "bg-[#10B981]", tag: "Lulus", tagCls: "bg-ok-soft text-ok" },
                  ].map((r) => (
                    <div key={r.label} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="num font-semibold text-foreground">{r.label}</span>
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${r.tagCls}`}>
                          {r.tag}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                        <div className={`h-full rounded-full ${r.bar}`} style={{ width: r.pct }} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col gap-2 rounded-xl border border-[#FDE68A] bg-warn-tint p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                      <Clock className="size-4 text-warn" aria-hidden />
                      TIU · Tes Logika (Silogisme)
                    </span>
                    <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-semibold text-warn">
                      Terlalu Lama · Target &lt; 54d
                    </span>
                  </div>
                  <p className="num text-xs font-medium text-warn">
                    Rata-rata waktu: 1m 42d / soal · Akurasi: 40%
                  </p>
                </div>

                <div className="flex flex-col gap-1.5 rounded-xl border border-[#BFDBFE] bg-accent-tint p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8]">
                    <Lightbulb className="size-4" aria-hidden />
                    Saran AI untuk Tryout Berikutnya
                  </div>
                  <p className="text-xs leading-relaxed text-foreground">
                    Anda menghabiskan 42% waktu TIU di soal Silogisme. Latih teknik diagram Venn &amp; eliminasi 2 langkah sebelum lanjut ke soal figural.
                  </p>
                </div>
              </CardContent>
            </Card>
          </Reveal>
        </div>
      </section>

      {/* ── Problem -> Solution ──────────────────────── */}
      <section id="fitur" className="scroll-mt-20 bg-card py-16">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-4 sm:px-6">
          <Reveal className="flex flex-col gap-2">
            <span className="text-xs font-semibold tracking-wider text-primary uppercase">Kenapa Skor Saja Tidak Cukup</span>
            <h2 className="max-w-[34ch] text-2xl font-semibold text-foreground sm:text-3xl">
              Tahu Nilai Akhir Tidak Membantu Jika Kamu Tidak Tahu Di Mana Waktumu Habis
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                title: "Cara Lama: Sekadar Skor",
                badge: "Masalah Umum",
                badgeCls: "bg-danger-soft text-danger",
                iconBg: "bg-danger-soft text-danger",
                Icon: AlertTriangle,
                desc: "Hanya melihat total nilai TWK, TIU, TKP. Tidak tahu sub-materi mana yang membuat waktu ujian habis.",
              },
              {
                title: "Pelacak Durasi per Soal",
                badge: "Solusi Kami",
                badgeCls: "bg-accent text-[#1D4ED8]",
                iconBg: "bg-accent text-primary",
                Icon: Clock,
                desc: "Setiap detik di tiap nomor soal dicatat otomatis saat simulasi CAT berjalan, sehingga titik lambat langsung terlihat.",
              },
              {
                title: "Saran Perbaikan dari AI",
                badge: "Aksi Nyata",
                badgeCls: "bg-ok-soft text-ok",
                iconBg: "bg-ok-soft text-ok",
                Icon: TrendingUp,
                desc: "AI merangkum pola kesalahan dan durasi tinggi—lalu memberi saran strategi belajar yang spesifik untuk tryout berikutnya.",
              },
            ].map((item, idx) => {
              const Icon = item.Icon;
              return (
                <Reveal key={item.title} delay={idx * 60}>
                  <Card className="h-full rounded-2xl border border-border bg-card p-6 shadow-xs">
                    <CardContent className="flex h-full flex-col gap-4 p-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`flex size-10 items-center justify-center rounded-xl ${item.iconBg}`}>
                          <Icon className="size-5" aria-hidden />
                        </span>
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${item.badgeCls}`}>
                          {item.badge}
                        </span>
                      </div>
                      <div className="flex flex-col gap-2">
                        <h3 className="text-lg font-semibold text-foreground">{item.title}</h3>
                        <p className="text-sm leading-relaxed text-muted-foreground">{item.desc}</p>
                      </div>
                    </CardContent>
                  </Card>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── 3 Pilar SKD + Strip CAT ──────────────────── */}
      <section id="skd" className="scroll-mt-20 bg-background py-16">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-4 sm:px-6">
          <Reveal className="flex flex-col gap-2">
            <span className="text-xs font-semibold tracking-wider text-primary uppercase">Cakupan Materi SKD</span>
            <h2 className="max-w-[34ch] text-2xl font-semibold text-foreground sm:text-3xl">
              Mengukur Tepat 3 Pilar SKD CPNS Sesuai Kisi-Kisi BKN
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                title: "TWK · Tes Wawasan Kebangsaan",
                tag: "30 Soal · Ambang 65",
                Icon: ShieldCheck,
                desc: "Mengukur pemahaman Nasionalisme, Integritas, Bela Negara, Pilar Negara, dan Bahasa Indonesia beserta analisis ketepatan konsep.",
              },
              {
                title: "TIU · Tes Inteligensi Umum",
                tag: "35 Soal · Ambang 80",
                Icon: LayoutGrid,
                desc: "Verbal (Analogi, Silogisme, Analitis), Numerik, dan Figural—dengan deteksi soal yang memakan waktu lama.",
              },
              {
                title: "TKP · Tes Karakteristik Pribadi",
                tag: "45 Soal · Ambang 166",
                Icon: Users,
                desc: "Mengukur Pelayanan Publik, Jejaring Kerja, Sosial Budaya, TIK, Profesionalisme, dan Anti Radikalisme dengan pembobotan 1–5.",
              },
            ].map((pilar, idx) => {
              const Icon = pilar.Icon;
              return (
                <Reveal key={pilar.title} delay={idx * 60}>
                  <Card className="h-full rounded-2xl border border-border bg-card p-6 shadow-xs">
                    <CardContent className="flex h-full flex-col gap-4 p-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex size-10 items-center justify-center rounded-xl bg-accent text-primary">
                          <Icon className="size-5" aria-hidden />
                        </span>
                        <Badge variant="secondary" className="num bg-accent text-xs font-semibold text-[#1D4ED8]">
                          {pilar.tag}
                        </Badge>
                      </div>
                      <div className="flex flex-col gap-2">
                        <h3 className="text-lg font-semibold text-foreground">{pilar.title}</h3>
                        <p className="text-sm leading-relaxed text-muted-foreground">{pilar.desc}</p>
                      </div>
                    </CardContent>
                  </Card>
                </Reveal>
              );
            })}
          </div>

          <Reveal>
            <Card className="rounded-2xl border border-border bg-card p-6 shadow-xs">
              <CardContent className="flex flex-col items-start justify-between gap-4 p-0 lg:flex-row lg:items-center">
                <div className="flex items-start gap-4">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
                    <Monitor className="size-5" aria-hidden />
                  </span>
                  <div className="flex flex-col gap-1">
                    <h3 className="text-base font-semibold text-foreground">
                      Simulasi CAT Realistis — 3 Mode: Kasual, Ketat, dan Resmi
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Antarmuka tryout dirancang menyerupai CAT BKN. Mode Resmi memakai aturan SKD 2026: 110 soal dalam
                      satu blok 100 menit yang bebas dijawab urutan apa pun.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {["Timer Otomatis", "Navigasi Nomor", "Pencatat Waktu per Soal"].map((pill) => (
                    <span
                      key={pill}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground"
                    >
                      <Check className="size-3.5 text-primary" aria-hidden />
                      {pill}
                    </span>
                  ))}
                </div>
              </CardContent>
            </Card>
          </Reveal>
        </div>
      </section>

      {/* ── 3 Mode Tryout ────────────────────────────── */}
      <section id="mode" className="scroll-mt-20 bg-background py-16">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-4 sm:px-6">
          <Reveal className="flex flex-col gap-2">
            <span className="text-xs font-semibold tracking-wider text-primary uppercase">Tiga Mode Tryout</span>
            <h2 className="max-w-[36ch] text-2xl font-semibold text-foreground sm:text-3xl">
              Pilih Suasana Ujian Sesuai Tahap Latihanmu — Kasual, Ketat, atau Resmi
            </h2>
            <p className="max-w-[64ch] text-sm leading-relaxed text-muted-foreground">
              Setiap tryout punya mode sendiri. Mulai dari latihan santai untuk membangun kebiasaan, simulasi
              pengawasan penuh, sampai mode Resmi yang mengikuti aturan SKD terbaru.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                key: "Kasual",
                tag: "Untuk Latihan Harian",
                Icon: Clock,
                accent: "bg-accent text-primary",
                tagCls: "bg-accent text-[#1D4ED8]",
                desc: "Fokus pada pemahaman materi tanpa tekanan pengawasan. Cocok untuk membangun ritme belajar.",
                points: [
                  "Timer per subtes, urutan TWK → TIU → TKP",
                  "Pengawasan ringan: anti-copy & catatan pindah tab",
                  "Tidak ada auto-selesai saat pindah tab",
                ],
                highlight: false,
              },
              {
                key: "Ketat",
                tag: "Simulasi Pengawasan",
                Icon: ShieldAlert,
                accent: "bg-danger-soft text-danger",
                tagCls: "bg-danger-soft text-danger",
                desc: "Latih ketenangan di bawah pengawasan ketat, seperti kondisi ruang ujian sesungguhnya.",
                points: [
                  "Aturan waktu & urutan sama dengan mode Kasual",
                  "Wajib layar penuh (fullscreen) selama ujian",
                  "Pelanggaran ke-3 (pindah tab/keluar layar) = ujian otomatis selesai",
                ],
                highlight: false,
              },
              {
                key: "Resmi",
                tag: "Sesuai SKD 2026",
                Icon: ShieldCheck,
                accent: "bg-[#0F172A] text-white",
                tagCls: "bg-[#0F172A] text-white",
                desc: "Meniru aturan Seleksi Kompetensi Dasar terbaru: satu blok waktu untuk 110 soal yang bebas dijawab urutan apa pun.",
                points: [
                  "110 soal (TWK 30 · TIU 35 · TKP 45), total 100 menit satu blok",
                  "Semua soal terbuka sejak awal — bebas lompat & meninjau ulang",
                  "Nilai kumulatif maks 550, ambang TWK 65 · TIU 80 · TKP 166",
                  "Pengawasan ketat & jawaban otomatis dikumpulkan saat waktu habis",
                ],
                highlight: true,
              },
            ].map((m, idx) => {
              const Icon = m.Icon;
              return (
                <Reveal key={m.key} delay={idx * 60}>
                  <Card
                    className={
                      m.highlight
                        ? "relative h-full rounded-2xl border-2 border-[#0F172A] bg-card p-6 shadow-sm"
                        : "h-full rounded-2xl border border-border bg-card p-6 shadow-xs"
                    }
                  >
                    <CardContent className="flex h-full flex-col gap-4 p-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`flex size-10 items-center justify-center rounded-xl ${m.accent}`}>
                          <Icon className="size-5" aria-hidden />
                        </span>
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${m.tagCls}`}>{m.tag}</span>
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                          Mode
                        </span>
                        <h3 className="text-xl font-semibold text-foreground">{m.key}</h3>
                      </div>
                      <p className="text-sm leading-relaxed text-muted-foreground">{m.desc}</p>
                      <ul className="flex flex-1 flex-col gap-2">
                        {m.points.map((pt) => (
                          <li key={pt} className="flex items-start gap-2 text-xs leading-relaxed text-foreground">
                            <Check className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                </Reveal>
              );
            })}
          </div>

          <Reveal>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Mode ditentukan oleh admin saat membuat tryout — kamu cukup memilih tryout yang tersedia di dashboard
              dan melihat label modenya sebelum mulai.
            </p>
          </Reveal>
        </div>
      </section>

      {/* ── Deep-Dive AI Analisis ────────────────────── */}
      <section id="ai-analisis" className="scroll-mt-20 bg-card py-16">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12">
          <Reveal className="flex flex-col gap-6 lg:col-span-6">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold tracking-wider text-primary uppercase">Cara Kerja AI Analisis</span>
              <h2 className="text-2xl font-semibold text-foreground sm:text-3xl">
                Dari Rekaman Waktu Pengerjaan Menjadi Saran Belajar yang Nyata
              </h2>
            </div>

            <div className="flex flex-col gap-5">
              {[
                {
                  num: "1",
                  title: "Kerjakan Simulasi CAT SKD",
                  desc: "Sistem mencatat jawaban dan durasi pengerjaan per nomor soal secara otomatis.",
                },
                {
                  num: "2",
                  title: "AI Memetakan Pola & Bottleneck Waktu",
                  desc: "AI mendeteksi sub-topik yang menghabiskan waktu terlalu lama (contoh: Tes Logika) atau akurasi rendah.",
                },
                {
                  num: "3",
                  title: "Terima Saran Perbaikan Spesifik",
                  desc: "Dapatkan rekomendasi teknik pengerjaan dan materi prioritas untuk dikejar sebelum tes berikutnya.",
                },
              ].map((step) => (
                <div key={step.num} className="flex items-start gap-4">
                  <span className="num flex size-9 shrink-0 items-center justify-center rounded-full border border-[#BFDBFE] bg-accent text-sm font-semibold text-[#1D4ED8]">
                    {step.num}
                  </span>
                  <div className="flex flex-col gap-1">
                    <h3 className="text-base font-semibold text-foreground">{step.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal delay={80} className="lg:col-span-6">
            <Card className="rounded-2xl border border-border bg-card p-6 shadow-md">
              <CardContent className="flex flex-col gap-5 p-0">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-primary">
                    <BarChart3 className="size-4" aria-hidden />
                  </span>
                  <span className="text-sm font-semibold text-foreground">Breakdown Waktu Rata-Rata per Sub-Materi</span>
                </div>

                <div className="flex flex-col gap-4">
                  {[
                    { topic: "TWK · Pilar Negara", dur: "38d / soal · Cepat & Tepat", pct: "38%", bar: "bg-[#10B981]", txtCls: "text-ok" },
                    { topic: "TIU · Numerik Berhitung", dur: "49d / soal · Ideal", pct: "49%", bar: "bg-[#10B981]", txtCls: "text-ok" },
                    { topic: "TIU · Tes Logika (Silogisme)", dur: "1m 42d / soal · Terlalu Lama", pct: "86%", bar: "bg-[#F59E0B]", txtCls: "text-warn" },
                    { topic: "TKP · Pelayanan Publik", dur: "44d / soal · Stabil", pct: "44%", bar: "bg-[#10B981]", txtCls: "text-ok" },
                  ].map((item) => (
                    <div key={item.topic} className="flex flex-col gap-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-foreground">{item.topic}</span>
                        <span className={`num font-semibold ${item.txtCls}`}>{item.dur}</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                        <div className={`h-full rounded-full ${item.bar}`} style={{ width: item.pct }} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2.5 rounded-xl bg-accent-tint p-3.5 text-xs font-medium text-[#1E3A8A]">
                  <TrendingUp className="size-4 shrink-0 text-primary" aria-hidden />
                  <span>Potensi hemat ±12 menit di sesi TIU jika soal Silogisme dipercepat di bawah 54 detik.</span>
                </div>
              </CardContent>
            </Card>
          </Reveal>
        </div>
      </section>

      {/* ── Paket & Akses (WhatsApp) ─────────────────── */}
      <section id="paket" className="scroll-mt-20 bg-background py-16">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-4 sm:px-6">
          <Reveal className="flex flex-col gap-2">
            <span className="text-xs font-semibold tracking-wider text-primary uppercase">Pilihan Paket Tryout</span>
            <h2 className="text-2xl font-semibold text-foreground sm:text-3xl">
              Pilih Kuota Tryout Sesuai Target Persiapan Anda
            </h2>
            <p className="max-w-[66ch] text-base text-muted-foreground">
              Akun dibuatkan langsung oleh tim kami setelah konfirmasi. Pilih paket yang Anda butuhkan lalu hubungi admin via WhatsApp.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {packages.map((p, idx) => {
              const title = p.name;
              const isPopular = Boolean(p.badge);
              const included = p.features ?? [];
              const waUrl = waByCode[p.code] ?? waGeneral;

              return (
                <Reveal key={p.code} delay={idx * 60}>
                  <Card
                    className={
                      isPopular
                        ? "flex h-full flex-col justify-between rounded-2xl border-2 border-primary bg-card p-6 shadow-lg"
                        : "flex h-full flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-xs"
                    }
                  >
                    <CardContent className="flex flex-col gap-4 p-0">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xl font-semibold text-foreground">{title}</h3>
                        {p.badge ? (
                          <Badge variant="outline" className="border-[#BFDBFE] bg-accent text-xs font-semibold text-[#1D4ED8]">
                            {p.badge}
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-xs text-muted-foreground">
                            Paket Tryout
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-col gap-1">
                        <div className="num text-3xl font-semibold text-primary">{formatRupiah(p.price)}</div>
                        <div className="num text-xs font-medium text-muted-foreground">
                          {p.quota}x Tryout
                          {p.durationDays ? ` · berlaku ${p.durationDays} hari` : ""}
                        </div>
                        {p.tagline && <div className="text-xs text-muted-foreground">{p.tagline}</div>}
                      </div>

                      <div className="h-px w-full bg-border" />

                      <ul className="flex flex-col gap-3">
                        <li className="flex items-center gap-2.5 text-sm text-foreground">
                          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
                            <Check className="size-3" aria-hidden />
                          </span>
                          <span>Simulasi CAT SKD 110 Soal (TWK, TIU, TKP)</span>
                        </li>
                        {(p.highlights ?? []).map((h) => (
                          <li key={h} className="flex items-start gap-2.5 text-sm text-foreground">
                            <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
                              <Check className="size-3" aria-hidden />
                            </span>
                            <span>{h}</span>
                          </li>
                        ))}
                        {featureOrder.map((fKey) => {
                          const has = included.includes(fKey);
                          return (
                            <li
                              key={fKey}
                              className={`flex items-center gap-2.5 text-sm ${has ? "text-foreground" : "text-muted-foreground/70 line-through"}`}
                            >
                              <span
                                className={`flex size-5 shrink-0 items-center justify-center rounded-full ${
                                  has ? "bg-accent text-primary" : "bg-secondary text-muted-foreground"
                                }`}
                              >
                                <Check className="size-3" aria-hidden />
                              </span>
                              <span>{FEATURE_LABEL[fKey] ?? fKey}</span>
                            </li>
                          );
                        })}
                        <li className="flex items-center gap-2.5 text-sm text-foreground">
                          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
                            <Check className="size-3" aria-hidden />
                          </span>
                          <span>Akun Dibuatkan Manual oleh Admin</span>
                        </li>
                      </ul>
                    </CardContent>

                    <div className="pt-6">
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={
                          isPopular
                            ? "inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0B6FBF] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                            : "inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0F172A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1E293B] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        }
                      >
                        <MessageSquare className="size-4" aria-hidden />
                        Hubungi via WhatsApp
                      </a>
                    </div>
                  </Card>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── FAQ Section ──────────────────────────────── */}
      <section id="faq" className="scroll-mt-20 bg-card py-16">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 sm:px-6">
          <Reveal>
            <h2 className="text-2xl font-semibold text-foreground sm:text-3xl">Pertanyaan yang Sering Diajukan</h2>
          </Reveal>
          <FaqSection />
        </div>
      </section>

      {/* ── Final CTA Banner + Footer ────────────────── */}
      <footer className="bg-[#0F172A] pt-14 pb-10 text-white">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-10 px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-2xl border border-[#334155] bg-gradient-to-r from-[#1E293B] to-[#1E3A8A] p-8 sm:p-10">
            <div className="pointer-events-none absolute -top-10 right-16 size-48 rounded-full bg-[#3B82F6]/20 blur-2xl" aria-hidden />
            <svg className="pointer-events-none absolute right-0 bottom-0 h-36 w-[520px] text-[#60A5FA]/30" viewBox="0 0 520 144" fill="none" aria-hidden>
              <path d="M0 120 C140 30 280 140 420 45 C470 15 500 8 520 0" stroke="currentColor" strokeWidth="2" />
            </svg>

            <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div className="flex flex-col gap-2">
                <h2 className="text-xl font-semibold text-white sm:text-2xl">
                  Siap Ukur Kesiapan CPNS dengan AI Analisis?
                </h2>
                <p className="text-sm text-[#CBD5E1]">
                  Pilih kuota tryout Anda dan pesan akun langsung via WhatsApp bersama admin kami.
                </p>
              </div>
              <a
                href={waGeneral}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ size: "lg", className: "h-11 shrink-0 gap-2 px-6 font-semibold shadow-md" })}
              >
                <MessageSquare data-icon="inline-start" aria-hidden />
                Hubungi via WhatsApp
              </a>
            </div>
          </div>

          <div className="flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs text-[#94A3B8] sm:flex-row sm:items-center">
            <span>© {new Date().getFullYear()} LulusCPNS · Platform Simulasi Tryout CAT CPNS + AI Analisis</span>
            <span className="num">TWK 65 · TIU 80 · TKP 166 (KepmenPANRB)</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
