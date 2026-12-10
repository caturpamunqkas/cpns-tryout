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
    { label: "Peserta", value: users, color: "var(--blue)" },
    { label: "Tryout", value: exams, color: "var(--violet)" },
    { label: "Bank Soal", value: questions, color: "var(--green)" },
    { label: "Attempt", value: attempts, color: "var(--orange)" },
    { label: "Paket Aktif", value: packages, color: "var(--red)" },
  ];

  return (
    <div className="flex-1 p-2">
      {/* Strip KPI dengan top-bar warna solid per segmen */}
      <div className="kpi-strip">
        {stats.map((s) => (
          <div key={s.label} className="kpi-cell" style={{ "--kpi-color": s.color } as React.CSSProperties}>
            <div className="text-sm" style={{ color: "var(--muted)" }}>{s.label}</div>
            <div className="num mt-1" style={{ fontSize: 26, fontWeight: 700 }}>{s.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
