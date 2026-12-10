import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import { startAttempt } from "@/lib/engine";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { Timer, Lock, KeyRound, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const instant = false;

const SUBTES = [
  { key: "twk", label: "TWK", bg: "bg-twk" },
  { key: "tiu", label: "TIU", bg: "bg-tiu" },
  { key: "tkp", label: "TKP", bg: "bg-tkp" },
] as const;

export default async function NewAttemptPage({
  searchParams,
}: {
  searchParams: Promise<{ examId?: string }>;
}) {
  const { examId } = await searchParams;
  const exam = await prisma.exam.findUnique({ where: { id: Number(examId) }, include: { _count: { select: { attempts: true } } } });
  if (!exam || !exam.published) redirect("/app");

  const cookieStore = await cookies();
  const all = cookieStore.getAll().map((c) => `${c.name}=${c.value}`).join("; ");
  const session = await getSessionFromRequest(new Request("http://local", { headers: { Cookie: all } }));

  async function begin(formData: FormData) {
    "use server";
    const cookieStore = await cookies();
    const all = cookieStore.getAll().map((c) => `${c.name}=${c.value}`).join("; ");
    const s = await getSessionFromRequest(new Request("http://local", { headers: { Cookie: all } }));
    if (!s) redirect("/login");

    const accessCode = (formData.get("accessCode") as string) ?? "";

    let attempt;
    try {
      attempt = await startAttempt(prisma, s.uid, Number(examId), Date.now(), accessCode);
    } catch (e) {
      // JANGAN tangkap redirect: `redirect()` di Next melempar NEXT_REDIRECT,
      // yang tertangkap catch ini dan berubah jadi /app?error=NEXT_REDIRECT.
      const msg = (e as { message?: string }).message ?? "Tidak dapat memulai";
      redirect(`/app?error=${encodeURIComponent(msg)}`);
    }
    redirect(`/app/attempt/${attempt.id}`);
  }

  const cfg = JSON.parse(exam.config) as Record<string, { count: number; durationMin: number }>;
  const fmtWhen = (d: Date | null) =>
    d ? new Date(d).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : null;

  return (
    <div className="flex items-start justify-center max-w-5xl">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle className="text-lg">{exam.title}</CardTitle>
          <CardDescription>{exam.description}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {/* Jadwal event (jika ada) */}
          {(exam.opensAt || exam.closesAt) && (
            <div className="flex items-start gap-2.5 text-sm rounded-md bg-secondary p-3">
              <CalendarClock className="size-4 mt-0.5 shrink-0" aria-hidden />
              <div className="flex flex-col gap-0.5">
                {exam.opensAt && <span>Dibuka: {fmtWhen(exam.opensAt)}</span>}
                {exam.closesAt && <span>Ditutup: {fmtWhen(exam.closesAt)}</span>}
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2.5">
            {SUBTES.map((s) => (
              <div key={s.key} className={`${s.bg} rounded-lg p-3 text-center text-primary-foreground`}>
                <div className="num text-lg font-bold">{cfg[s.key].count}</div>
                <div className="text-xs opacity-85">
                  {s.label} · {cfg[s.key].durationMin}m
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2.5 text-sm text-muted-foreground">
            <div className="flex items-start gap-2.5">
              <Timer className="size-4 mt-0.5 shrink-0" aria-hidden />
              <span>Timer per subtes berjalan berurutan, seperti CAT resmi.</span>
            </div>
            <div className="flex items-start gap-2.5">
              <Lock className="size-4 mt-0.5 shrink-0" aria-hidden />
              <span>Soal ditarik acak. Setelah lanjut ke subtes berikutnya, Anda tidak bisa kembali.</span>
            </div>
          </div>

          {/* Kode akses (jika dibutuhkan) */}
          {exam.accessCode && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="accessCode" className="flex items-center gap-1.5">
                <KeyRound className="size-3.5" aria-hidden />
                Kode akses
              </Label>
              <Input
                id="accessCode"
                name="accessCode"
                required
                placeholder="Masukkan kode akses"
                className="h-10 num uppercase"
                autoComplete="off"
              />
            </div>
          )}
        </CardContent>
        <CardFooter>
          <form action={begin} className="w-full">
            <Button type="submit" className="h-11 w-full text-base">
              Mulai Tryout
            </Button>
          </form>
        </CardFooter>
      </Card>
    </div>
  );
}
