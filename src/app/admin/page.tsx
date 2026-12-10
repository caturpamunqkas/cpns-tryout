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
      <h1 className="mb-1" style={{ fontSize: 24, fontWeight: 600 }}>Ringkasan</h1>
      <div className="text-sm mb-6" style={{ color: "var(--muted)" }}>
        Kondisi bank soal dan peserta saat ini.
      </div>

      {/* Satu strip KPI terbagi garis, angka di ink (bukan accent) */}
      <div
        className="flex flex-wrap"
        style={{ border: "1px solid var(--border)", borderRadius: "var(--radius-card)", background: "var(--surface)" }}
      >
        {stats.map((s, i) => (
          <div
            key={s.label}
            className="flex-1 min-w-[140px]"
            style={{
              padding: "16px 20px",
              borderLeft: i > 0 ? "1px solid var(--border)" : "none",
            }}
          >
            <div className="text-sm" style={{ color: "var(--muted)" }}>{s.label}</div>
            <div className="num mt-1" style={{ fontSize: 24, fontWeight: 600 }}>{s.value}</div>
          </div>
        ))}
      </div>
    </main>
  );
}
