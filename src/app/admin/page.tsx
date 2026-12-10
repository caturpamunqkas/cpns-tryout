import { prisma } from "@/lib/db";
import { Card, CardContent } from "@/components/ui/card";
import { Users, ClipboardList, FileText, Activity, Package } from "lucide-react";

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
    { label: "Peserta", value: users, icon: Users },
    { label: "Tryout", value: exams, icon: ClipboardList },
    { label: "Bank Soal", value: questions, icon: FileText },
    { label: "Attempt", value: attempts, icon: Activity },
    { label: "Paket Aktif", value: packages, icon: Package },
  ];

  return (
    <div className="max-w-5xl">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label} size="sm">
              <CardContent className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.08em]">{s.label}</span>
                  <Icon className="size-4" aria-hidden />
                </div>
                <div className="num text-[28px] font-semibold leading-none">{s.value}</div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
