import { prisma } from "@/lib/db";

export const instant = false;

export default async function AdminHome() {
  const [users, exams, questions, attempts, packages] = await Promise.all([
    prisma.user.count({ where: { role: "PESERTA" } }),
    prisma.exam.count(),
    prisma.question.count(),
    prisma.attempt.count(),
    prisma.userPackage.count({ where: { active: true } }),
  ]);

  const stats = [
    { label: "Peserta", value: users, grad: "var(--grad-primary)" },
    { label: "Tryout", value: exams, grad: "var(--grad-violet)" },
    { label: "Bank Soal", value: questions, grad: "var(--grad-success)" },
    { label: "Attempt", value: attempts, grad: "var(--grad-warm)" },
    { label: "Paket Aktif", value: packages, grad: "var(--grad-danger)" },
  ];

  return (
    <main className="p-8">
      <div className="card-hero mb-6">
        <h1 className="text-2xl font-bold">Ringkasan</h1>
        <div className="text-sm mt-1" style={{ color: "rgba(255,255,255,0.85)" }}>
          Kondisi bank soal dan peserta saat ini.
        </div>
      </div>

      {/* Strip KPI dengan gradien per segmen */}
      <div className="kpi-strip">
        {stats.map((s) => (
          <div key={s.label} className="kpi-cell" style={{ "--kpi-grad": s.grad } as React.CSSProperties}>
            <div className="text-sm" style={{ color: "var(--muted)" }}>{s.label}</div>
            <div className="num mt-1" style={{ fontSize: 26, fontWeight: 700 }}>{s.value}</div>
          </div>
        ))}
      </div>
    </main>
  );
}
