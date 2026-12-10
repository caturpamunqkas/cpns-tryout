import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";

export const instant = false;

export default async function AppHome() {
  const exams = await prisma.exam.findMany({ where: { published: true }, orderBy: { createdAt: "desc" } });
  return (
    <main className="flex-1 p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold">Katalog Tryout</h1>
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
