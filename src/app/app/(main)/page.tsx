import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getActiveUserPackage } from "@/lib/gating";
import { cookies } from "next/headers";
import { ChartLine, Sparkles, BookOpen, ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";

export const instant = false;

const SUBTES = [
  { key: "twk", label: "TWK", bg: "bg-twk", soft: "bg-twk-soft text-twk" },
  { key: "tiu", label: "TIU", bg: "bg-tiu", soft: "bg-tiu-soft text-tiu" },
  { key: "tkp", label: "TKP", bg: "bg-tkp", soft: "bg-tkp-soft text-tkp" },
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

  const exams = await prisma.exam.findMany({ where: { published: true }, orderBy: { createdAt: "desc" } });
  const up = await getActiveUserPackage(prisma, session.uid);

  // Attempt yang sedang berjalan — bisa dilanjutkan (resume)
  const inProgress = await prisma.attempt.findMany({
    where: { userId: session.uid, status: "IN_PROGRESS" },
    orderBy: { startedAt: "desc" },
    include: { exam: { select: { title: true } } },
  });

  return (
    <div className="max-w-5xl">
      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {/* Header halaman — hero solid biru, satu per view */}
      <Card className="bg-primary text-primary-foreground ring-0 border-0 overflow-hidden">
        <CardContent className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl font-bold">Katalog Tryout</h1>
            <p className="text-sm mt-1 text-primary-foreground/85">
              Simulasi CAT SKD — timer per subtes seperti ujian resmi.
            </p>
          </div>
          {up && (
            <span className="inline-flex h-6 items-center rounded-full bg-primary-foreground/20 px-3 text-xs font-semibold">
              Kuota: {up.quotaRemaining} tryout
            </span>
          )}
        </CardContent>
      </Card>

      {/* Attempt yang bisa dilanjutkan */}
      {inProgress.length > 0 && (
        <div className="flex flex-col gap-3 mt-5">
          <h2 className="text-base font-semibold">Lanjutkan Tryout</h2>
          {inProgress.map((a) => (
            <Link key={a.id} href={`/app/attempt/${a.id}`} className="group">
              <Card className="h-full transition-shadow group-hover:ring-primary/40">
                <CardContent className="flex items-center justify-between gap-3 flex-wrap py-4">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">{a.exam.title}</div>
                    <div className="text-xs text-muted-foreground mt-0.5 num">
                      Dimulai {new Date(a.startedAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge className="bg-warn-soft text-warn ring-0">Sedang berjalan</Badge>
                    <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {/* Nav fitur */}
      <div className="flex items-center gap-2 mt-5 flex-wrap">
        <Link href="/app/graph" className={buttonVariants({ variant: "outline", size: "sm", className: "gap-2" })}>
          <ChartLine className="size-4" aria-hidden />
          Grafik Skor
        </Link>
        <Link href="/app/analysis" className={buttonVariants({ variant: "outline", size: "sm", className: "gap-2" })}>
          <Sparkles className="size-4" aria-hidden />
          Analisis AI
        </Link>
        <Link href="/app/guides" className={buttonVariants({ variant: "outline", size: "sm", className: "gap-2" })}>
          <BookOpen className="size-4" aria-hidden />
          Panduan
        </Link>
      </div>

      {/* Kartu tryout */}
      <div className="grid gap-4 mt-5 sm:grid-cols-2 lg:grid-cols-3">
        {exams.map((exam) => {
          const cfg = JSON.parse(exam.config) as Record<string, { count: number; durationMin: number }>;
          return (
            <Link key={exam.id} href={`/app/attempt/new?examId=${exam.id}`} className="group">
              <Card className="h-full transition-shadow group-hover:ring-primary/40">
                <CardHeader className="gap-1.5">
                  <CardTitle className="text-base">{exam.title}</CardTitle>
                  <CardDescription>{exam.description}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <div className="grid grid-cols-3 gap-2">
                    {SUBTES.map((s) => (
                      <div key={s.key} className="rounded-lg bg-secondary p-2.5 text-center">
                        <div className={`num text-base font-bold ${s.soft.split(" ")[1]}`}>{cfg[s.key].count}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {s.label} · {cfg[s.key].durationMin}m
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-sm text-muted-foreground">
                    <span>Mulai tryout</span>
                    <ArrowRight className="size-4" aria-hidden />
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
        {exams.length === 0 && (
          <Card className="sm:col-span-2 lg:col-span-3">
            <CardContent className="text-sm text-center text-muted-foreground py-10">
              Belum ada tryout yang dibuka. Hubungi admin.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
