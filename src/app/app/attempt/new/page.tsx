import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import { startAttempt } from "@/lib/engine";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";

export const instant = false;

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

  async function begin() {
    "use server";
    const cookieStore = await cookies();
    const all = cookieStore.getAll().map((c) => `${c.name}=${c.value}`).join("; ");
    const s = await getSessionFromRequest(new Request("http://local", { headers: { Cookie: all } }));
    if (!s) redirect("/login");
    try {
      const attempt = await startAttempt(prisma, s.uid, Number(examId));
      redirect(`/app/attempt/${attempt.id}`);
    } catch (e) {
      const msg = (e as { message?: string }).message ?? "Tidak dapat memulai";
      redirect(`/app?error=${encodeURIComponent(msg)}`);
    }
  }

  const cfg = JSON.parse(exam.config);

  return (
    <main className="flex-1 p-8 flex items-start justify-center">
      <div className="card max-w-lg w-full">
        <h1 className="text-lg font-semibold">{exam.title}</h1>
        <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>{exam.description}</p>
        <div className="mt-4 grid grid-cols-3 gap-3 text-center">
          <div className="card" style={{ padding: 12 }}>
            <div className="text-lg font-semibold num">{cfg.twk.count}</div>
            <div className="text-xs" style={{ color: "var(--muted)" }}>TWK · {cfg.twk.durationMin}m</div>
          </div>
          <div className="card" style={{ padding: 12 }}>
            <div className="text-lg font-semibold num">{cfg.tiu.count}</div>
            <div className="text-xs" style={{ color: "var(--muted)" }}>TIU · {cfg.tiu.durationMin}m</div>
          </div>
          <div className="card" style={{ padding: 12 }}>
            <div className="text-lg font-semibold num">{cfg.tkp.count}</div>
            <div className="text-xs" style={{ color: "var(--muted)" }}>TKP · {cfg.tkp.durationMin}m</div>
          </div>
        </div>
        <div className="mt-4 text-sm" style={{ color: "var(--muted)" }}>
          Soal ditarik acak. Timer per subtes berjalan berurutan; setelah lanjut ke subtes berikutnya, Anda tidak bisa kembali.
        </div>
        <form action={begin} className="mt-5">
          <button type="submit" className="h-10 w-full rounded text-sm font-medium text-white" style={{ background: "var(--accent)" }}>
            Mulai Tryout
          </button>
        </form>
      </div>
    </main>
  );
}
