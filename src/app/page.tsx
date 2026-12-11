import Link from "next/link";
import { prisma } from "@/lib/db";
import { buttonVariants } from "@/components/ui/button";
import { PACKAGE_FEATURES } from "@/lib/config";
import Reveal from "@/components/landing/Reveal";
import HeroQuestion from "@/components/landing/HeroQuestion";
import HowItWorks from "@/components/landing/HowItWorks";

const FEATURE_LABEL: Record<string, string> = {
  answer_key: "Kunci jawaban",
  written_discussion: "Pembahasan tertulis",
  score_graph: "Grafik perkembangan skor",
  ai_analysis: "Analisis AI",
};

const PACKAGE_NAME: Record<string, string> = { lite: "Lite", basic: "Basic", pro: "Pro" };

export const instant = false;

export default async function Home() {
  const packages = await prisma.package.findMany({ orderBy: { quota: "asc" } });

  const heroQ = await prisma.question.findFirst({
    where: { active: true, subtes: "TWK" },
    orderBy: { id: "asc" },
  });

  const soalCount = await prisma.question.count({ where: { active: true } });

  const heroQuestion = heroQ
    ? {
        id: heroQ.id,
        subtes: heroQ.subtes,
        category: heroQ.category,
        contentMd: heroQ.contentMd,
        options: JSON.parse(heroQ.options) as { key: string; text: string }[],
        answerKey: heroQ.answerKey,
      }
    : null;

  const featureRows = PACKAGE_FEATURES.pro;

  return (
    <div className="flex min-h-full flex-col bg-background text-foreground">
      {/* ── Nav ─────────────────────────────────────── */}
      <header className="sticky top-0 z-20 bg-background">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex size-7 items-center justify-center rounded bg-primary text-white">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path d="M9 6h11M9 12h11M9 18h11" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M4 6h1M4 12h1M4 18h1" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
              </svg>
            </span>
            <span className="text-[16px] font-bold tracking-tight">CPNS Tryout</span>
          </div>
          <nav className="flex items-center gap-1">
            <Link href="#cara" className="hidden px-3 py-2 text-[16px] text-foreground transition-colors hover:text-primary sm:block">
              Cara kerja
            </Link>
            <Link href="#paket" className="hidden px-3 py-2 text-[16px] text-foreground transition-colors hover:text-primary sm:block">
              Paket
            </Link>
            <Link href="/login" className="px-3 py-2 text-[16px] text-foreground transition-colors hover:text-primary">
              Masuk
            </Link>
            <Link href="/login" className={buttonVariants({ size: "sm", className: "ml-1 h-8" })}>
              Mulai
            </Link>
          </nav>
        </div>
      </header>

      {/* ── Hero: sentence split by a frame ─────────── */}
      <section className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-6 pt-8 pb-12 lg:pt-12">
        <Reveal className="flex flex-col justify-between gap-3 lg:flex-row lg:items-end">
          <h1 className="text-[clamp(32px,5vw,64px)] font-bold leading-[1.05] tracking-[-0.02em]">
            Coba satu soal,
            <br />
            <span className="text-primary">rasakan CAT-nya.</span>
          </h1>
          <p className="max-w-[34ch] text-[20px] leading-relaxed text-foreground">
            Simulasi CAT SKD CPNS: TWK, TIU, TKP. Timer per subtes, passing grade resmi KepmenPANRB,
            dan review kunci + pembahasan.
          </p>
        </Reveal>

        <Reveal delay={90}>
          {heroQuestion ? (
            <HeroQuestion {...heroQuestion} />
          ) : (
            <div className="rounded-xl bg-card p-8 text-[16px] text-foreground">
              Belum ada soal TWK. Import soal lewat admin.
            </div>
          )}
        </Reveal>
      </section>

      {/* ── stats: bars standing on the edge ────────── */}
      <section className="bg-secondary/40">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-10 px-6 py-16">
          <Reveal>
            <h2 className="text-[clamp(40px,5vw,64px)] font-bold leading-none tracking-[-0.03em] num">
              {soalCount}
            </h2>
            <p className="mt-2 text-[20px] font-medium text-foreground">soal aktif siap dikerjakan.</p>
          </Reveal>

          <Reveal delay={80} className="flex items-end gap-2 sm:gap-3">
            {[
              { label: "TWK", value: 65, max: 80, color: "bg-twk" },
              { label: "TIU", value: 80, max: 100, color: "bg-tiu" },
              { label: "TKP", value: 166, max: 225, color: "bg-tkp" },
            ].map((b) => {
              const h = Math.round((b.value / b.max) * 100);
              return (
                <div key={b.label} className="flex flex-1 flex-col items-center gap-2">
                  <span className="num text-[16px] font-semibold text-foreground">{b.value}</span>
                  <div className="flex h-[200px] w-full items-end sm:h-[260px]">
                    <div className={`w-full rounded-t ${b.color}`} style={{ height: `${h}%` }} />
                  </div>
                  <span className="text-[16px] font-medium text-foreground">{b.label}</span>
                </div>
              );
            })}
          </Reveal>
          <p className="max-w-[46ch] text-[16px] leading-relaxed text-foreground">
            Passing grade resmi (KepmenPANRB): TWK 65, TIU 80, TKP 166. Grafik skormu menampilkan
            garis passing ini di setiap bar skor, jadi kamu langsung tahu posisimu.
          </p>
        </div>
      </section>

      {/* ── dunia CPNS: foto asli ───────────────────── */}
      <section className="bg-foreground/95">
        <div className="mx-auto max-w-[1200px] px-6 py-16">
          <Reveal className="grid grid-cols-1 gap-8 md:grid-cols-2">
            <figure className="flex flex-col gap-3">
              <img
                src="/assets/monumen-nasional-jakarta-indonesia.jpg"
                width={1920}
                height={1086}
                alt="Monumen Nasional di Jakarta, tugu kebanggaan nasional"
                loading="lazy"
                decoding="async"
                className="photo-drift h-auto w-full rounded-lg"
              />
              <figcaption className="text-[13px] leading-relaxed text-white/80">
                Monumen Nasional, Jakarta. Simbol perjuangan dan persatuan.
              </figcaption>
            </figure>
            <figure className="flex flex-col gap-3">
              <img
                src="/assets/relief-of-indonesian-history-monas.jpg"
                width={1920}
                height={1440}
                alt="Relief sejarah Indonesia di Monas, menggambarkan tokoh Gajah Mada"
                loading="lazy"
                decoding="async"
                className="h-auto w-full rounded-lg"
              />
              <figcaption className="text-[13px] leading-relaxed text-white/80">
                Relief Sejarah Indonesia, Monumen Nasional. Materi TWK yang kamu latih di sini.
              </figcaption>
            </figure>
          </Reveal>
        </div>
      </section>

      {/* ── bendera: full-width band ────────────────── */}
      <section className="relative overflow-clip">
        <img
          src="/assets/merah-putih-di-puncak-tertinggi-jawa.jpg"
          width={1920}
          height={1280}
          alt="Bendera merah putih berkibar di puncak gunung saat matahari terbit"
          loading="lazy"
          decoding="async"
          className="photo-drift h-[360px] w-full object-cover sm:h-[440px]"
        />
        <div className="absolute inset-0 bg-foreground/50" />
        <div className="absolute inset-0 mx-auto flex max-w-[1200px] items-end px-6 pb-8">
          <Reveal className="max-w-[30ch]">
            <p className="text-[20px] font-semibold leading-snug text-white">
              Materi kebangsaan, disiapkan dengan serius — sampai ke puncak.
            </p>
          </Reveal>
        </div>
      </section>

      {/* ── lambang garuda ──────────────────────────── */}
      <section className="bg-background">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start gap-6 px-6 py-16 md:flex-row md:items-center md:justify-between">
          <Reveal className="max-w-[44ch]">
            <h2 className="text-[24px] font-bold tracking-tight">Lima sila, satu bangsa</h2>
            <p className="mt-3 text-[16px] leading-relaxed text-foreground">
              Soal TWK menguji Pancasila, UUD 1945, Bhinneka Tunggal Ika, dan NKRI. Persis materi
              yang keluar di CAT resmi.
            </p>
          </Reveal>
          <Reveal delay={80}>
            <img
              src="/assets/lambang-garuda-pancasila-indonesia-dengan-latar-lingkaran.png"
              width={420}
              height={420}
              alt="Lambang Garuda Pancasila, lambang negara Republik Indonesia"
              loading="lazy"
              decoding="async"
              className="h-auto w-44 rounded-lg sm:w-56"
            />
          </Reveal>
        </div>
      </section>

      {/* ── features: small proof beside text ───────── */}
      <section id="fitur" className="mx-auto w-full max-w-[1200px] px-6 py-16">
        <Reveal>
          <h2 className="text-[24px] font-bold tracking-tight">Semua yang mengukur kesiapanmu</h2>
        </Reveal>

        <div className="mt-10 flex flex-col gap-14">
          {[
            {
              t: "CAT dengan timer per subtes",
              d: "Urutan TWK → TIU → TKP, masing-masing dengan batas waktunya sendiri, persis format CAT BKN.",
              frag: (
                <div className="flex flex-col gap-2">
                  {[
                    { s: "TWK", c: "bg-twk", min: "30 menit", n: 30 },
                    { s: "TIU", c: "bg-tiu", min: "40 menit", n: 35 },
                    { s: "TKP", c: "bg-tkp", min: "40 menit", n: 45 },
                  ].map((x) => (
                    <div key={x.s} className="flex items-center gap-3 rounded-lg bg-secondary px-3 py-2.5">
                      <span className={`rounded px-1.5 py-0.5 text-[13px] font-bold text-white ${x.c}`}>{x.s}</span>
                      <span className="num text-[16px] text-foreground">{x.n} soal · {x.min}</span>
                    </div>
                  ))}
                </div>
              ),
            },
            {
              t: "Kunci jawaban & pembahasan",
              d: "Setiap soal bisa direview: pilihanmu, kunci yang benar, dan pembahasan tertulis per kategori.",
              frag: (
                <div className="flex flex-col gap-1.5">
                  {[
                    { k: "B", state: "kunci" },
                    { k: "A", state: "jawabanmu" },
                    { k: "C", state: "netral" },
                  ].map((o) => (
                    <div
                      key={o.k}
                      className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 ${
                        o.state === "kunci"
                          ? "bg-ok-soft/60"
                          : o.state === "jawabanmu"
                            ? "bg-danger-soft/50"
                            : "bg-secondary opacity-60"
                      }`}
                    >
                      <span
                        className={`flex size-6 items-center justify-center rounded-md text-[13px] font-bold text-white ${
                          o.state === "kunci" ? "bg-ok" : o.state === "jawabanmu" ? "bg-danger" : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        {o.k}
                      </span>
                      <span className="flex-1 text-[16px] text-foreground">Pilihan jawaban</span>
                      {o.state === "kunci" && <span className="text-[13px] font-semibold text-ok">Kunci</span>}
                      {o.state === "jawabanmu" && <span className="text-[13px] font-semibold text-danger">Jawabanmu</span>}
                    </div>
                  ))}
                </div>
              ),
            },
            {
              t: "Grafik perkembangan & akurasi",
              d: "Skor antar-tryout dan akurasi per kategori materi. Lihat tren belajarmu, bukan cuma satu angka.",
              frag: (
                <div className="flex h-24 w-full items-end gap-1.5">
                  {[
                    { v: 42, c: "bg-twk", last: false },
                    { v: 58, c: "bg-twk", last: false },
                    { v: 51, c: "bg-tiu", last: false },
                    { v: 70, c: "bg-tiu", last: false },
                    { v: 66, c: "bg-tkp", last: false },
                    { v: 82, c: "bg-tkp", last: true },
                  ].map((x, i) => (
                    <div key={i} className={`flex-1 rounded-t ${x.c}`} style={{ height: `${x.v}px` }} />
                  ))}
                </div>
              ),
            },
          ].map((f, i) => (
            <Reveal key={f.t} delay={i * 60} className="flex flex-col gap-6 md:flex-row md:items-start">
              <div className="flex flex-1 flex-col gap-2 md:pt-1">
                <h3 className="text-[20px] font-semibold leading-snug">{f.t}</h3>
                <p className="max-w-[40ch] text-[16px] leading-relaxed text-foreground">{f.d}</p>
              </div>
              <div data-ui className="flex w-full items-center justify-center rounded-xl bg-card p-5 md:w-[360px]">
                {f.frag}
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── how-it-works: drag through the stages ───── */}
      <HowItWorks />

      {/* ── pricing: plans as a large table ─────────── */}
      <section id="paket" className="mx-auto w-full max-w-[1200px] px-6 py-16">
        <Reveal>
          <h2 className="text-[24px] font-bold tracking-tight">Pilih paket</h2>
        </Reveal>

        <div className="mt-8 hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr>
                <th className="w-[40%] py-4 pr-4 align-bottom text-[20px] font-semibold text-foreground">
                  Yang kamu dapat
                </th>
                {packages.map((p) => (
                  <th key={p.code} className={`px-4 py-4 align-bottom ${p.code === "pro" ? "bg-primary/8" : ""}`}>
                    <div className="text-[24px] font-bold">{PACKAGE_NAME[p.code] ?? p.name}</div>
                    <div className="mt-1 text-[24px] font-normal num">{p.quota}</div>
                    <div className="text-[16px] text-foreground">attempt</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {featureRows.map((f, ri) => (
                <tr key={f} className={ri % 2 === 1 ? "bg-secondary/50" : ""}>
                  <td className="py-4 pr-4 text-[16px] text-foreground">{FEATURE_LABEL[f]}</td>
                  {packages.map((p) => {
                    const has = (PACKAGE_FEATURES[p.code] ?? []).includes(f);
                    return (
                      <td key={p.code} className={`px-4 py-4 text-[16px] ${p.code === "pro" ? "bg-primary/8" : ""} ${has ? "text-foreground" : "text-muted-foreground"}`}>
                        {has ? "Termasuk" : "Tidak termasuk"}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr>
                <td className="py-4" />
                {packages.map((p) => (
                  <td key={p.code} className={`px-4 py-4 ${p.code === "pro" ? "bg-primary/8" : ""}`}>
                    <Link
                      href="/login"
                      className={buttonVariants({ variant: p.code === "pro" ? "default" : "outline", className: "w-full" })}
                    >
                      Pilih {PACKAGE_NAME[p.code] ?? p.name}
                    </Link>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>

        {/* mobile: plans stack */}
        <div className="mt-8 flex flex-col gap-4 md:hidden">
          {packages.map((p) => {
            const isPro = p.code === "pro";
            return (
              <div key={p.code} className={`rounded-xl p-5 ${isPro ? "bg-primary/8" : "bg-card"}`}>
                <div className="flex items-baseline justify-between">
                  <span className="text-[24px] font-bold">{PACKAGE_NAME[p.code] ?? p.name}</span>
                  <span className="num text-[24px] font-normal">
                    {p.quota} <span className="text-[16px] text-foreground">attempt</span>
                  </span>
                </div>
                <ul className="mt-4 flex flex-col gap-2">
                  {featureRows.map((f) => {
                    const has = (PACKAGE_FEATURES[p.code] ?? []).includes(f);
                    return (
                      <li key={f} className={`text-[16px] ${has ? "text-foreground" : "text-muted-foreground"}`}>
                        {has ? "Termasuk" : "Tidak termasuk"}: {FEATURE_LABEL[f]}
                      </li>
                    );
                  })}
                </ul>
                <Link
                  href="/login"
                  className={buttonVariants({ variant: isPro ? "default" : "outline", className: "mt-4 w-full" })}
                >
                  Pilih {PACKAGE_NAME[p.code] ?? p.name}
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── cta: a sentence with a blank ─────────────── */}
      <section className="bg-secondary/40">
        <div className="mx-auto grid w-full max-w-[1200px] grid-cols-1 items-center gap-10 px-6 py-20 md:grid-cols-[1fr_auto]">
          <Reveal>
            <p className="text-[24px] font-bold leading-[1.2] tracking-[-0.02em]">
              Siap tahu posisimu{" "}
              <Link href="/login" className="inline-flex rounded bg-primary px-4 py-1 align-baseline text-white transition-colors hover:bg-primary/90">
                sekarang
              </Link>
              ?
            </p>
            <p className="mt-4 text-[16px] text-foreground">
              Mulai tryout pertamamu. Skormu dibandingkan dengan passing grade resmi.
            </p>
          </Reveal>
          <Reveal delay={80} className="w-full md:w-[320px]">
            <div data-ui className="flex flex-col gap-2 rounded-xl bg-card p-5">
              <div className="text-[13px] font-medium text-muted-foreground">Garis passing di setiap skor</div>
              {[
                { label: "TWK", v: 65, color: "bg-twk" },
                { label: "TIU", v: 80, color: "bg-tiu" },
                { label: "TKP", v: 166, color: "bg-tkp" },
              ].map((r) => (
                <div key={r.label} className="flex items-center gap-3">
                  <span className="w-8 text-[13px] font-semibold text-foreground">{r.label}</span>
                  <div className="relative h-2 flex-1 rounded-full bg-secondary">
                    <div className={`absolute left-0 top-0 h-full rounded-full ${r.color}`} style={{ width: `${Math.min(100, (r.v / 225) * 100)}%` }} />
                  </div>
                  <span className="num w-8 text-right text-[13px] font-semibold text-foreground">{r.v}</span>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── footer ──────────────────────────────────── */}
      <footer className="bg-background">
        <div className="mx-auto flex max-w-[1200px] flex-col justify-between gap-2 px-6 py-6 text-[13px] text-muted-foreground sm:flex-row">
          <span>© {new Date().getFullYear()} CPNS Tryout</span>
          <span className="num">Passing grade TWK 65 · TIU 80 · TKP 166 (KepmenPANRB)</span>
        </div>
        <div className="mx-auto max-w-[1200px] px-6 pb-6">
          <p className="credits text-[13px] leading-relaxed text-muted-foreground">
            Pictures: <a className="underline" href="https://commons.wikimedia.org/w/index.php?curid=76467690">“Monumen Nasional, Jakarta, Indonesia”</a> by Ramayoni, <a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>, via Wikimedia Commons; <a className="underline" href="https://commons.wikimedia.org/w/index.php?curid=11759115">“Relief of Indonesian History, Monas”</a> by Gunawan Kartapranata, <a className="underline" href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>, via Wikimedia Commons.
          </p>
        </div>
      </footer>
    </div>
  );
}
