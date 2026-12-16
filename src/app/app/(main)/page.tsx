import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getActiveUserPackage } from "@/lib/gating";
import { PASSING } from "@/lib/config";
import { getWhatsAppUrl } from "@/lib/whatsapp";
import { examMode } from "@/lib/config";
import { cookies } from "next/headers";
import { ArrowRight, ChartLine, Lock, MessageSquare, Play, ShieldAlert, Sparkles, BookOpen, Trophy } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import VoucherRedeemButton from "@/components/VoucherRedeemButton";

export const instant = false;

const SUBTES = [
  { key: "twk", label: "TWK", soft: "bg-twk-soft text-twk" },
  { key: "tiu", label: "TIU", soft: "bg-tiu-soft text-tiu" },
  { key: "tkp", label: "TKP", soft: "bg-tkp-soft text-tkp" },
] as const;

export default async function AppHome({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const cookieStore = await cookies();
  const all = cookieStore.getAll().map((c) => `${c.name}=${c.value}`).join("; ");
  const session = await getSessionFromRequest(new Request("http://local", { headers: { Cookie: all } }));
  if (!session) redirect("/login");

  const [user, exams, up, inProgress, recentFinished] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.uid }, select: { name: true } }),
    prisma.exam.findMany({ where: { published: true }, orderBy: { createdAt: "desc" } }),
    getActiveUserPackage(prisma, session.uid),
    prisma.attempt.findMany({
      where: { userId: session.uid, status: "IN_PROGRESS" },
      orderBy: { startedAt: "desc" },
      include: { exam: { select: { title: true, config: true } } },
    }),
    prisma.attempt.findMany({
      where: { userId: session.uid, status: "FINISHED" },
      orderBy: { finishedAt: "desc" },
      take: 6,
      include: { exam: { select: { title: true } } },
    }),
  ]);

  const activePkgMeta = up
    ? await prisma.package.findUnique({ where: { id: up.packageId }, select: { name: true, quota: true } })
    : null;

  const quotaRemaining = up?.quotaRemaining ?? 0;
  const totalQuota = activePkgMeta ? Math.max(activePkgMeta.quota, quotaRemaining) : 0;
  const isQuotaEmpty = !up || quotaRemaining <= 0;
  const latest = recentFinished[0] ?? null;

  const waAddQuota = await getWhatsAppUrl(
    `Halo Admin LulusCPNS, saya ${user?.name ?? "peserta"} ingin menambah kuota tryout.`
  );

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Header Salam */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-foreground">
            Selamat Datang, {user?.name ?? "Peserta"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {activePkgMeta
              ? `Paket ${activePkgMeta.name} · Setiap simulasi CAT berisi 110 soal (TWK, TIU, TKP) dengan timer per subtes.`
              : "Pilih sesi simulasi CAT SKD untuk mengukur kesiapan Anda."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/app/graph" className={buttonVariants({ variant: "outline", size: "sm", className: "h-9 gap-2 bg-card" })}>
            <ChartLine className="size-4" aria-hidden />
            Grafik Skor
          </Link>
          <Link href="/app/analysis" className={buttonVariants({ variant: "outline", size: "sm", className: "h-9 gap-2 bg-card" })}>
            <Sparkles className="size-4" aria-hidden />
            AI Analisis
          </Link>
          <Link href="/app/guides" className={buttonVariants({ variant: "outline", size: "sm", className: "h-9 gap-2 bg-card" })}>
            <BookOpen className="size-4" aria-hidden />
            Panduan
          </Link>
          <VoucherRedeemButton />
        </div>
      </div>

      {/* State: Kuota Habis / Belum Ada Paket */}
      {isQuotaEmpty && (
        <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-[#FECACA] bg-danger-tint p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#FEE2E2] text-danger">
              <Lock className="size-4" aria-hidden />
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold text-[#991B1B]">
                {up ? "Kuota Tryout Anda Telah Habis (0x Tersisa)" : "Belum Ada Paket Tryout Aktif"}
              </span>
              <span className="text-xs text-[#7F1D1D]">
                Riwayat &amp; AI Analisis sebelumnya tetap bisa dibuka. Hubungi admin via WhatsApp untuk isi ulang kuota.
              </span>
            </div>
          </div>
          <a
            href={waAddQuota}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({
              variant: "ghost",
              size: "sm",
              className: "h-9 shrink-0 gap-2 bg-[#DC2626] text-white hover:bg-[#B91C1C] hover:text-white",
            })}
          >
            <MessageSquare className="size-3.5" aria-hidden />
            Tambah via WhatsApp
          </a>
        </div>
      )}

      {/* 3 Kartu KPI */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="rounded-xl border border-border bg-card p-5">
          <CardContent className="flex flex-col gap-2 p-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Sisa Kuota Tryout</span>
              <Badge
                variant="secondary"
                className={isQuotaEmpty ? "bg-danger-soft text-danger" : "bg-ok-soft text-ok"}
              >
                {isQuotaEmpty ? "Habis" : "Aktif"}
              </Badge>
            </div>
            <div className="num text-2xl font-semibold text-primary">
              {up ? `${quotaRemaining} / ${totalQuota}x` : "0x"}
            </div>
            <span className="text-xs text-muted-foreground">
              {activePkgMeta ? `Paket ${activePkgMeta.name} · Dipotong 1 per mulai sesi` : "Hubungi admin untuk aktivasi paket"}
            </span>
          </CardContent>
        </Card>

        <Card className="rounded-xl border border-border bg-card p-5">
          <CardContent className="flex flex-col gap-2 p-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Nilai Kumulatif Terakhir</span>
              {latest && (
                <Badge
                  variant="secondary"
                  className={
                    (latest.scoreTwk ?? 0) >= PASSING.TWK &&
                    (latest.scoreTiu ?? 0) >= PASSING.TIU &&
                    (latest.scoreTkp ?? 0) >= PASSING.TKP
                      ? "bg-ok-soft text-ok"
                      : "bg-warn-soft text-warn"
                  }
                >
                  {(latest.scoreTwk ?? 0) >= PASSING.TWK &&
                  (latest.scoreTiu ?? 0) >= PASSING.TIU &&
                  (latest.scoreTkp ?? 0) >= PASSING.TKP
                    ? "Lulus"
                    : "Perlu Evaluasi"}
                </Badge>
              )}
            </div>
            <div className="num text-2xl font-semibold text-foreground">
              {latest
                ? `${(latest.scoreTwk ?? 0) + (latest.scoreTiu ?? 0) + (latest.scoreTkp ?? 0)}`
                : "—"}
              {latest && <span className="text-sm font-normal text-muted-foreground"> / 550</span>}
            </div>
            <span className="num text-xs text-muted-foreground">
              {latest
                ? `TWK ${latest.scoreTwk ?? 0} · TIU ${latest.scoreTiu ?? 0} · TKP ${latest.scoreTkp ?? 0}`
                : "Belum ada tryout selesai"}
            </span>
          </CardContent>
        </Card>

        <Card className="rounded-xl border border-border bg-card p-5">
          <CardContent className="flex flex-col gap-2 p-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Fokus Analisis AI</span>
              <Badge variant="secondary" className="bg-accent text-[#1D4ED8]">
                AI Telemetri
              </Badge>
            </div>
            <div className="text-2xl font-semibold text-foreground">
              {recentFinished.length > 0 ? `${recentFinished.length} Sesi` : "Siap Mulai"}
            </div>
            <Link href="/app/analysis" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
              Buka saran belajar &amp; durasi soal
              <ArrowRight className="size-3" aria-hidden />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Attempt sedang berjalan */}
      {inProgress.length > 0 && (
        <div className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-foreground">Lanjutkan Tryout Berjalan</h2>
          {inProgress.map((a) => {
            const activeCfg = JSON.parse(a.exam.config) as { strictMode?: boolean; mode?: "casual" | "ketat" | "resmi" };
            const activeMode = examMode(activeCfg);
            return (
              <Link key={a.id} href={`/app/attempt/${a.id}`} className="group">
                <Card className="rounded-xl border border-[#FDE68A] bg-warn-tint p-4 transition-shadow group-hover:shadow-sm">
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 p-0">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">{a.exam.title}</span>
                        {activeMode === "resmi" ? (
                          <Badge className="gap-1 border-0 bg-[#0F172A] text-[11px] font-semibold text-white">
                            <ShieldAlert className="size-3" aria-hidden />
                            Mode Resmi
                          </Badge>
                        ) : activeMode === "ketat" ? (
                          <Badge className="gap-1 border-0 bg-danger-soft text-[11px] font-semibold text-danger">
                            <ShieldAlert className="size-3" aria-hidden />
                            Mode Ketat
                          </Badge>
                        ) : null}
                      </div>
                      <div className="num mt-0.5 text-xs text-muted-foreground">
                        Dimulai {new Date(a.startedAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge className="bg-[#FEF3C7] text-warn">Sedang Berjalan</Badge>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-foreground">
                        Lanjutkan <ArrowRight className="size-3.5" aria-hidden />
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      {/* Katalog Tryout Tersedia */}
      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">Simulasi Tryout SKD Tersedia</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {exams.map((exam) => {
            const cfg = JSON.parse(exam.config) as {
              twk: { count: number; durationMin: number };
              tiu: { count: number; durationMin: number };
              tkp: { count: number; durationMin: number };
              strictMode?: boolean;
              mode?: "casual" | "ketat" | "resmi";
            };
            const mode = examMode(cfg);
            const isStrict = mode !== "casual";
            return (
              <Card key={exam.id} className="flex h-full flex-col justify-between rounded-xl border border-border bg-card p-5 ring-0">
                <CardHeader className="gap-2 p-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Badge variant="secondary" className="bg-accent text-xs font-semibold text-[#1D4ED8]">
                        CAT SKD
                      </Badge>
                      {mode === "resmi" ? (
                        <Badge variant="secondary" className="gap-1 border-0 bg-[#0F172A] text-[11px] font-semibold text-white">
                          <ShieldAlert className="size-3" aria-hidden />
                          Mode Resmi
                        </Badge>
                      ) : mode === "ketat" ? (
                        <Badge variant="secondary" className="gap-1 border border-[#FECACA] bg-danger-soft text-[11px] font-semibold text-danger">
                          <ShieldAlert className="size-3" aria-hidden />
                          Mode Ketat
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[11px] font-medium text-muted-foreground">
                          Mode Kasual
                        </Badge>
                      )}
                    </div>
                    <Badge variant="secondary" className="text-xs text-muted-foreground">
                      -1 Kuota
                    </Badge>
                  </div>
                  <CardTitle className="text-base font-semibold">{exam.title}</CardTitle>
                  <CardDescription className="text-xs leading-relaxed">
                    {exam.description || "Simulasi lengkap TWK, TIU, dan TKP dengan timer resmi."}
                  </CardDescription>
                  {isStrict && (
                    <p className="text-[11px] font-medium text-danger">
                      Wajib layar penuh · Auto-selesai pada 3× pindah tab/keluar layar.
                    </p>
                  )}
                </CardHeader>

                <CardContent className="flex flex-col gap-4 p-0 pt-4">
                  <div className="grid grid-cols-3 gap-2">
                    {SUBTES.map((s) => (
                      <div key={s.key} className="rounded-lg bg-background p-2.5 text-center">
                        <div className={`num text-base font-semibold ${s.soft.split(" ")[1]}`}>{cfg[s.key].count}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {s.label} · {cfg[s.key].durationMin}m
                        </div>
                      </div>
                    ))}
                  </div>

                  {isQuotaEmpty ? (
                    <span className={buttonVariants({ variant: "secondary", className: "h-10 w-full cursor-not-allowed gap-2 opacity-70" })}>
                      <Lock className="size-3.5" aria-hidden />
                      Kuota Habis
                    </span>
                  ) : (
                    <Link
                      href={`/app/attempt/new?examId=${exam.id}`}
                      className={buttonVariants({
                        variant: isStrict ? "ghost" : "default",
                        className: isStrict
                          ? "h-10 w-full gap-2 bg-[#DC2626] font-semibold text-white hover:bg-[#B91C1C] hover:text-white"
                          : "h-10 w-full gap-2 font-semibold",
                      })}
                    >
                      <Play className="size-3.5" aria-hidden />
                      {isStrict ? "Mulai Mode Ketat" : "Mulai Tryout"}
                    </Link>
                  )}
                  <Link
                    href={`/app/tryout/${exam.id}/leaderboard`}
                    className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                  >
                    <Trophy className="size-3.5" aria-hidden />
                    Papan Peringkat
                  </Link>
                </CardContent>
              </Card>
            );
          })}
          {exams.length === 0 && (
            <Card className="col-span-full rounded-xl border border-border bg-card p-8">
              <CardContent className="p-0 text-center text-sm text-muted-foreground">
                Belum ada tryout yang dipublikasikan. Hubungi admin.
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Tabel Riwayat Tryout Terbaru */}
      <Card className="overflow-hidden rounded-xl border border-border bg-card py-0">
        <div className="flex items-center justify-between border-b border-border bg-background px-5 py-3.5">
          <h2 className="text-sm font-semibold text-foreground">Riwayat Tryout &amp; Hasil AI Analisis</h2>
          <span className="num text-xs text-muted-foreground">{recentFinished.length} sesi terbaru</span>
        </div>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-5">Sesi Tryout</TableHead>
                <TableHead>Tanggal</TableHead>
                <TableHead>Skor TWK · TIU · TKP</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="px-5 text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentFinished.map((a) => {
                const passAll =
                  (a.scoreTwk ?? 0) >= PASSING.TWK &&
                  (a.scoreTiu ?? 0) >= PASSING.TIU &&
                  (a.scoreTkp ?? 0) >= PASSING.TKP;
                return (
                  <TableRow key={a.id}>
                    <TableCell className="px-5 font-semibold text-foreground">{a.exam.title}</TableCell>
                    <TableCell className="num text-xs text-muted-foreground">
                      {a.finishedAt
                        ? new Date(a.finishedAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })
                        : "—"}
                    </TableCell>
                    <TableCell className="num text-xs font-medium text-foreground">
                      TWK {a.scoreTwk ?? 0} · TIU {a.scoreTiu ?? 0} · TKP {a.scoreTkp ?? 0}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className={passAll ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn"}>
                        {passAll ? "Lulus Passing Grade" : "Di Bawah Ambang"}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-5 text-right">
                      <Link
                        href={`/app/attempt/${a.id}/result`}
                        className={buttonVariants({ variant: "outline", size: "xs", className: "h-8 bg-accent text-[#1D4ED8] border-[#BFDBFE]" })}
                      >
                        Lihat Hasil &amp; Pembahasan
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })}
              {recentFinished.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                    Belum ada riwayat tryout yang selesai.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
