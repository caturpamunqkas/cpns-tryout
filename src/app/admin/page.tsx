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
    { label: "Peserta", value: users },
    { label: "Tryout", value: exams },
    { label: "Bank Soal", value: questions },
    { label: "Attempt", value: attempts },
    { label: "Paket Aktif", value: packages },
  ];

  return (
    <main className="p-8">
      <h1 className="text-xl font-semibold mb-5">Ringkasan</h1>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="card">
            <div className="text-2xl font-semibold num" style={{ color: "var(--accent)" }}>{s.value}</div>
            <div className="text-sm" style={{ color: "var(--muted)" }}>{s.label}</div>
          </div>
        ))}
      </div>
    </main>
  );
}
