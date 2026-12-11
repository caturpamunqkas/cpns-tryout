import Link from "next/link";
import {
  ClipboardList,
  Timer,
  BarChart3,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  FileText,
  LineChart,
  Brain,
  Target,
  ShieldCheck,
  ListChecks,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PACKAGE_FEATURES } from "@/lib/config";

const FEATURE_LABEL: Record<string, string> = {
  answer_key: "Kunci jawaban",
  written_discussion: "Pembahasan tertulis",
  score_graph: "Grafik perkembangan skor",
  ai_analysis: "Analisis AI",
};

const SUBTES_IDENT = [
  { code: "TWK", nama: "Tes Wawasan Kebangsaan", passing: 65, color: "bg-twk text-primary-foreground", dot: "bg-twk", soals: "30 soal · 30 menit" },
  { code: "TIU", nama: "Tes Intelegensi Umum", passing: 80, color: "bg-tiu text-primary-foreground", dot: "bg-tiu", soals: "35 soal · 40 menit" },
  { code: "TKP", nama: "Tes Karakteristik Pribadi", passing: 166, color: "bg-tkp text-primary-foreground", dot: "bg-tkp", soals: "45 soal · 40 menit" },
] as const;

export const instant = false;

export default async function Home() {
  const packages = await prisma.package.findMany({ orderBy: { quota: "asc" } });

  return (
    <div className="flex flex-col min-h-full">
      {/* ── Nav ─────────────────────────────────────── */}
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <ClipboardList className="size-4" aria-hidden />
            </span>
            <span className="text-sm font-bold tracking-tight">CPNS Tryout</span>
          </div>
          <nav className="flex items-center gap-2">
            <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              Masuk
            </Link>
            <Link href="/login" className={buttonVariants({ size: "sm" })}>
              Mulai Sekarang
            </Link>
          </nav>
        </div>
      </header>

      {/* ── Hero ────────────────────────────────────── */}
      <section className="mx-auto w-full max-w-6xl px-4 pt-16 pb-12 sm:pt-20">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl flex flex-col gap-5">
            <Badge className="w-fit bg-primary/10 text-primary ring-0">
              Simulasi CAT SKD · TWK · TIU · TKP
            </Badge>
            <h1 className="text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl">
              Persiapkan SKD-mu dengan tryout yang{" "}
              <span className="text-primary">mirip aslinya</span>.
            </h1>
            <p className="text-base text-muted-foreground sm:text-lg">
              Latihan CAT dengan timer per subtes, passing grade resmi KepmenPANRB, dan review
              kunci + pembahasan. Ukur perkembanganmu dari grafik skor.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/login" className={buttonVariants({ size: "lg", className: "h-11" })}>
                Mulai Tryout <ArrowRight className="size-4" aria-hidden />
              </Link>
              <a href="#paket" className={buttonVariants({ variant: "outline", size: "lg", className: "h-11" })}>
                Lihat Paket
              </a>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="size-4 text-ok" aria-hidden /> Passing grade resmi
              </span>
              <span className="flex items-center gap-1.5">
                <Timer className="size-4 text-ok" aria-hidden /> Timer per subtes
              </span>
              <span className="flex items-center gap-1.5">
                <BarChart3 className="size-4 text-ok" aria-hidden /> Grafik skor
              </span>
            </div>
          </div>

          {/* Panel simulasi */}
          <Card className="w-full max-w-md">
            <CardContent className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">Tryout SKD Simulasi 1</span>
                <Badge variant="secondary" className="num ring-0">110 soal</Badge>
              </div>
              {SUBTES_IDENT.map((s) => (
                <div key={s.code} className="flex items-center gap-3">
                  <span className={`flex w-12 shrink-0 items-center justify-center rounded-md py-1.5 text-xs font-bold ${s.color}`}>
                    {s.code}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">{s.nama}</div>
                    <div className="text-xs num text-muted-foreground">{s.soals}</div>
                  </div>
                  <span className="num text-sm font-semibold">{s.passing}</span>
                </div>
              ))}
              <div className="border-t pt-3 text-xs text-muted-foreground">
                <div>Passing grade per subtes: <span className="num whitespace-nowrap">65 / 80 / 166</span></div>
                <div className="mt-0.5">Bobot: <span className="num whitespace-nowrap">0,3 / 0,4 / 0,3</span></div>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* ── Cara kerja ──────────────────────────────── */}
      <section className="border-y bg-secondary/40">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-2xl font-bold tracking-tight">Cara kerja</h2>
          <p className="mt-1 text-sm text-muted-foreground">Tiga langkah menuju skor SKD terbaikmu.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              { icon: ListChecks, t: "Pilih paket & tryout", d: "Aktivasi paket Lite, Basic, atau Pro sesuai kebutuhan latihanmu." },
              { icon: Timer, t: "Kerjakan seperti CAT asli", d: "Soal per subtes dengan timer, bisa tandai ragu dan lompat soal." },
              { icon: BarChart3, t: "Review hasil & pembahasan", d: "Lihat kunci, pembahasan, dan grafik perkembangan skor per subtes." },
            ].map((s, i) => {
              const Icon = s.icon;
              return (
                <Card key={s.t}>
                  <CardContent className="flex flex-col gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex size-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
                        <Icon className="size-4" aria-hidden />
                      </span>
                      <span className="num text-xs font-semibold text-muted-foreground">0{i + 1}</span>
                    </div>
                    <div className="text-sm font-semibold">{s.t}</div>
                    <div className="text-sm text-muted-foreground">{s.d}</div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Fitur ───────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="text-2xl font-bold tracking-tight">Fitur utama</h2>
        <p className="mt-1 text-sm text-muted-foreground">Semua yang kamu butuhkan untuk mengukur kesiapan SKD.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { icon: Timer, t: "CAT & timer per subtes", d: "Format CAT dengan timer terpisah tiap subtes dan urutan TWK → TIU → TKP." },
            { icon: Target, t: "Passing grade resmi", d: "Batas lulus TWK 65, TIU 80, TKP 166 sesuai KepmenPANRB, tampil di grafik." },
            { icon: CheckCircle2, t: "Kunci & pembahasan", d: "Review jawabanmu, kunci yang benar, dan pembahasan tertulis tiap soal." },
            { icon: LineChart, t: "Grafik skor & akurasi", d: "Perkembangan skor antar-tryout dan akurasi per kategori materi." },
            { icon: Brain, t: "Analisis AI", d: "Rangkuman kelemahanmu per subtes dan saran fokus belajar (paket Pro)." },
            { icon: FileText, t: "Panduan & kisi-kisi", d: "Dokumen panduan dan kisi-kisi resmi yang bisa diunduh." },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <Card key={f.t}>
                <CardContent className="flex flex-col gap-2.5">
                  <span className="flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <div className="text-sm font-semibold">{f.t}</div>
                  <div className="text-sm text-muted-foreground">{f.d}</div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* ── Paket ───────────────────────────────────── */}
      <section id="paket" className="border-y bg-secondary/40">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-2xl font-bold tracking-tight">Pilih paket</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Kuota attempt sesuai paket. Harga dikelola admin saat aktivasi akun.
          </p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {packages.map((p) => {
              const isPro = p.code === "pro";
              const feats = PACKAGE_FEATURES[p.code] ?? [];
              return (
                <Card key={p.code} className={cn("h-full", isPro && "ring-2 ring-primary ring-offset-2")}>
                  <CardContent className="flex flex-1 flex-col gap-4">
                    <div className="flex items-center justify-between">
                      <div className="text-base font-bold">{p.name}</div>
                      {isPro && <Badge className="bg-primary text-primary-foreground ring-0">Terpopuler</Badge>}
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="num text-3xl font-bold">{p.quota}</span>
                      <span className="text-sm text-muted-foreground">attempt</span>
                    </div>
                    <ul className="flex flex-1 flex-col gap-2">
                      {feats.map((f) => (
                        <li key={f} className="flex items-center gap-2 text-sm">
                          <CheckCircle2 className="size-4 shrink-0 text-ok" aria-hidden />
                          {FEATURE_LABEL[f] ?? f}
                        </li>
                      ))}
                    </ul>
                    <Link
                      href="/login"
                      className={buttonVariants({ variant: isPro ? "default" : "outline", className: "w-full" })}
                    >
                      Pilih {p.name}
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── CTA + footer ────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 py-12">
        <Card>
          <CardContent className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1">
              <div className="text-lg font-bold">Siap uji kesiapanmu?</div>
              <div className="text-sm text-muted-foreground">Mulai tryout pertamamu sekarang.</div>
            </div>
            <Link href="/login" className={buttonVariants({ size: "lg", className: "h-11" })}>
              <Sparkles className="size-4" aria-hidden /> Mulai Sekarang
            </Link>
          </CardContent>
        </Card>
      </section>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-muted-foreground sm:flex-row">
          <span>© {new Date().getFullYear()} CPNS Tryout</span>
          <span className="num">Passing grade TWK 65 · TIU 80 · TKP 166 (KepmenPANRB)</span>
        </div>
      </footer>
    </div>
  );
}
