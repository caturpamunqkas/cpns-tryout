import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import { startAttempt } from "@/lib/engine";
import { redirect } from "next/navigation";
import Link from "next/link";
import { cookies } from "next/headers";
import { Timer, Lock, KeyRound, CalendarClock, ShieldAlert, ShieldCheck, Maximize2, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { examMode } from "@/lib/config";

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
  await getSessionFromRequest(new Request("http://local", { headers: { Cookie: all } }));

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

  const cfg = JSON.parse(exam.config) as {
    twk: { count: number; durationMin: number };
    tiu: { count: number; durationMin: number };
    tkp: { count: number; durationMin: number };
    strictMode?: boolean;
    mode?: "casual" | "ketat" | "resmi";
  };
  const mode = examMode(cfg);
  const isResmi = mode === "resmi";
  const isStrict = mode !== "casual";
  const totalMin = cfg.twk.durationMin + cfg.tiu.durationMin + cfg.tkp.durationMin;
  const fmtWhen = (d: Date | null) =>
    d ? new Date(d).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : null;

  return (
    <div className="mx-auto flex w-full max-w-5xl items-start justify-center">
      <Card className="w-full max-w-lg rounded-2xl border border-border bg-card ring-0">
        <form action={begin} className="flex flex-col gap-5">
          <CardHeader>
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              {isResmi ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F172A] px-3 py-1 text-xs font-semibold text-white">
                  <ShieldAlert className="size-3.5" aria-hidden />
                  Mode Resmi SKD 2026 · 100 menit satu blok
                </span>
              ) : isStrict ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FECACA] bg-danger-soft px-3 py-1 text-xs font-semibold text-danger">
                  <ShieldAlert className="size-3.5" aria-hidden />
                  Mode Ketat · Simulasi CAT SKD
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
                  <ShieldCheck className="size-3.5" aria-hidden />
                  Mode Kasual · Simulasi CAT SKD
                </span>
              )}
              <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-muted-foreground">
                -1 Kuota
              </span>
            </div>
            <CardTitle className="text-xl font-semibold">{exam.title}</CardTitle>
            {exam.description && <CardDescription>{exam.description}</CardDescription>}
          </CardHeader>

          <CardContent className="flex flex-col gap-5">
            {/* Jadwal event (jika ada) */}
            {(exam.opensAt || exam.closesAt) && (
              <div className="flex items-start gap-2.5 rounded-xl bg-secondary p-3 text-sm">
                <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden />
                <div className="flex flex-col gap-0.5">
                  {exam.opensAt && <span>Dibuka: {fmtWhen(exam.opensAt)}</span>}
                  {exam.closesAt && <span>Ditutup: {fmtWhen(exam.closesAt)}</span>}
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2.5">
              {SUBTES.map((s) => (
                <div key={s.key} className={`${s.bg} rounded-xl p-3 text-center text-primary-foreground`}>
                  <div className="num text-lg font-bold">{cfg[s.key].count}</div>
                  <div className="text-xs opacity-90">
                    {s.label} · {isResmi ? "bebas urutan" : `${cfg[s.key].durationMin}m`}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-2.5 text-sm text-muted-foreground">
              {isResmi ? (
                <>
                  <div className="flex items-start gap-2.5">
                    <Timer className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>
                      <strong>Nilai kumulatif maks 550</strong> · total waktu <strong>{totalMin} menit</strong> untuk seluruh 110 soal (KepmenPANRB 674/2026).
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>Semua soal TWK, TIU, dan TKP terbuka sejak awal — bebas dijawab dan ditinjau ulang dalam satu blok waktu.</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-start gap-2.5">
                    <Timer className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>Timer per subtes berjalan berurutan.</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>Soal ditarik acak. Setelah lanjut ke subtes berikutnya, Anda tidak bisa kembali.</span>
                  </div>
                </>
              )}
            </div>

            {isStrict ? (
              <div className="flex flex-col gap-2.5 rounded-xl border border-[#FECACA] bg-danger-tint p-4 text-xs leading-relaxed text-[#991B1B]">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <ShieldAlert className="size-4 shrink-0 text-danger" aria-hidden />
                  {isResmi ? "Peringatan Mode Resmi (Pengawasan Ketat)" : "Peringatan Mode Ketat (Strict Exam)"}
                </div>
                <ul className="flex list-disc flex-col gap-1.5 pl-4">
                  <li>
                    Ujian wajib dijalankan dalam <strong>Layar Penuh (Fullscreen)</strong> sampai seluruh soal selesai.
                  </li>
                  <li>
                    <strong>Dilarang berpindah tab, mengganti aplikasi, atau keluar fullscreen</strong> (termasuk menekan tombol Esc).
                  </li>
                  <li>
                    Pelanggaran ke-1 dan ke-2 akan memunculkan peringatan keras; pada <strong>pelanggaran ke-3 ujian otomatis diakhiri</strong> dan jawaban tersimpan langsung dinilai.
                  </li>
                  <li>Kuota tetap terpotong 1× saat ujian dimulai.</li>
                </ul>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#BFDBFE] bg-accent-tint p-3.5 text-xs leading-relaxed text-[#1E3A8A]">
                <Maximize2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                <span>
                  <strong>Mode Kasual:</strong> anti-copy soal &amp; catatan fokus layar aktif secara ringan tanpa memutus ujian secara otomatis.
                </span>
              </div>
            )}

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
                  className="num h-10 uppercase"
                  autoComplete="off"
                />
              </div>
            )}
          </CardContent>

          <CardFooter>
            <Button
              type="submit"
              variant="default"
              className={
                isStrict
                  ? "h-11 w-full bg-[#DC2626] text-base font-semibold text-white hover:bg-[#B91C1C]"
                  : "h-11 w-full text-base font-semibold"
              }
            >
              {isStrict ? "Saya Mengerti & Mulai Mode Ketat" : "Mulai Tryout"}
            </Button>
          </CardFooter>
        </form>
      </Card>
      <Link
        href={`/app/tryout/${exam.id}/leaderboard`}
        className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-primary hover:underline"
      >
        <Trophy className="size-3.5" aria-hidden />
        Lihat Papan Peringkat
      </Link>
    </div>
  );
}
