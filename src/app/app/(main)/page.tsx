import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getActiveUserPackage } from "@/lib/gating";
import { cookies } from "next/headers";
import { ChartLine, Sparkles, BookOpen } from "lucide-react";

export const instant = false;

export default async function AppHome() {
  const cookieStore = await cookies();
  const all = cookieStore.getAll().map((c) => `${c.name}=${c.value}`).join("; ");
  const session = await getSessionFromRequest(new Request("http://local", { headers: { Cookie: all } }));
  if (!session) redirect("/login");

  const exams = await prisma.exam.findMany({ where: { published: true }, orderBy: { createdAt: "desc" } });
  const up = await getActiveUserPackage(prisma, session.uid);

  return (
    <div className="flex-1 p-8">
      {/* Hero panel biru solid */}
      <div className="card-hero flex items-center justify-between flex-wrap gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold">Katalog Tryout</h1>
          <div className="text-sm mt-1" style={{ color: "rgba(255,255,255,0.85)" }}>
            Simulasi CAT SKD — TWK · TIU · TKP, timer per subtes seperti ujian resmi.
          </div>
        </div>
        <div className="flex items-center gap-2">
          {up && (
            <span className="badge" style={{ background: "rgba(255,255,255,0.2)", color: "#fff" }}>
              Kuota: {up.quotaRemaining} tryout
            </span>
          )}
        </div>
      </div>

      {/* Nav fitur */}
      <div className="flex items-center gap-2 mb-6 flex-wrap">
        <Link href="/app/graph" className="btn btn-secondary" style={{ minHeight: 36, gap: 8 }}>
          <ChartLine size={16} aria-hidden />
          Grafik Skor
        </Link>
        <Link href="/app/analysis" className="btn btn-secondary" style={{ minHeight: 36, gap: 8 }}>
          <Sparkles size={16} aria-hidden />
          Analisis AI
        </Link>
        <Link href="/app/guides" className="btn btn-secondary" style={{ minHeight: 36, gap: 8 }}>
          <BookOpen size={16} aria-hidden />
          Panduan
        </Link>
      </div>

      {/* Kartu tryout */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {exams.map((exam) => {
          const cfg = JSON.parse(exam.config);
          return (
            <Link key={exam.id} href={`/app/attempt/new?examId=${exam.id}`} className="package-card block" style={{ "--pkg-color": "var(--accent)" } as React.CSSProperties}>
              <div className="text-base font-bold mt-1">{exam.title}</div>
              <div className="text-sm mt-1" style={{ color: "var(--muted)" }}>{exam.description}</div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                <div className="subtes-card subtes-twk" style={{ padding: "10px 8px" }}>
                  <div className="text-sm font-bold num">{cfg.twk.count}</div>
                  <div className="text-[11px]" style={{ color: "rgba(255,255,255,0.85)" }}>TWK · {cfg.twk.durationMin}m</div>
                </div>
                <div className="subtes-card subtes-tiu" style={{ padding: "10px 8px" }}>
                  <div className="text-sm font-bold num">{cfg.tiu.count}</div>
                  <div className="text-[11px]" style={{ color: "rgba(255,255,255,0.85)" }}>TIU · {cfg.tiu.durationMin}m</div>
                </div>
                <div className="subtes-card subtes-tkp" style={{ padding: "10px 8px" }}>
                  <div className="text-sm font-bold num">{cfg.tkp.count}</div>
                  <div className="text-[11px]" style={{ color: "rgba(255,255,255,0.85)" }}>TKP · {cfg.tkp.durationMin}m</div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
