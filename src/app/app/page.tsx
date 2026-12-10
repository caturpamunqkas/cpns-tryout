import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getActiveUserPackage } from "@/lib/gating";
import { cookies } from "next/headers";

export const instant = false;

export default async function AppHome() {
  const cookieStore = await cookies();
  const all = cookieStore.getAll().map((c) => `${c.name}=${c.value}`).join("; ");
  const session = await getSessionFromRequest(new Request("http://local", { headers: { Cookie: all } }));
  if (!session) redirect("/login");

  const exams = await prisma.exam.findMany({ where: { published: true }, orderBy: { createdAt: "desc" } });
  const up = await getActiveUserPackage(prisma, session.uid);

  return (
    <main className="flex-1 p-8">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <h1 className="text-xl font-semibold">Katalog Tryout</h1>
        <div className="flex items-center gap-2">
          {up && <span className="badge badge-accent">Kuota: {up.quotaRemaining}</span>}
          <Link href="/app/graph" className="badge badge-ok">Grafik Skor</Link>
          <Link href="/app/analysis" className="badge badge-warn">Analisis AI</Link>
          <Link href="/app/guides" className="badge badge-accent">Panduan</Link>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {exams.map((exam) => {
          const cfg = JSON.parse(exam.config);
          return (
            <Link key={exam.id} href={`/app/attempt/new?examId=${exam.id}`} className="card hover:border-[var(--accent)] transition-colors">
              <div className="text-base font-semibold">{exam.title}</div>
              <div className="text-sm mt-1" style={{ color: "var(--muted)" }}>{exam.description}</div>
              <div className="mt-3 flex flex-wrap gap-2 text-xs" style={{ color: "var(--muted)" }}>
                <span className="badge badge-accent">TWK {cfg.twk.count}</span>
                <span className="badge badge-accent">TIU {cfg.tiu.count}</span>
                <span className="badge badge-accent">TKP {cfg.tkp.count}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </main>
  );
}
