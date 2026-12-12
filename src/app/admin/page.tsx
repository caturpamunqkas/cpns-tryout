import Link from "next/link";
import { prisma } from "@/lib/db";
import { Card, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Users, ClipboardList, FileText, Activity, Package, ArrowRight } from "lucide-react";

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
    { label: "Total Peserta", value: users, sub: "Akun terdaftar", icon: Users },
    { label: "Paket Aktif", value: packages, sub: "Kuota berjalan", icon: Package },
    { label: "Bank Soal", value: questions, sub: "TWK · TIU · TKP", icon: FileText },
    { label: "Paket Tryout", value: exams, sub: "Sesi tersedia", icon: ClipboardList },
    { label: "Total Attempt", value: attempts, sub: "Riwayat simulasi", icon: Activity },
  ];

  const shortcuts = [
    {
      href: "/admin/users",
      title: "Kelola Akun & Kuota",
      desc: "Generate akun manual, aktivasi paket, dan salin pesan WhatsApp.",
      icon: Users,
    },
    {
      href: "/admin/questions",
      title: "Bank Soal & Import CSV",
      desc: "Unggah CSV + ZIP soal TWK/TIU/TKP, tinjau kunci & pembahasan.",
      icon: FileText,
    },
    {
      href: "/admin/exams",
      title: "Paket Tryout & Jadwal",
      desc: "Atur komposisi sesi tryout, jadwal buka/tutup, dan kode akses.",
      icon: ClipboardList,
    },
    {
      href: "/admin/guides",
      title: "Panduan PDF",
      desc: "Unggah dokumen kisi-kisi resmi untuk peserta.",
      icon: Package,
    },
  ];

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Ringkasan Admin</h1>
        <p className="text-sm text-muted-foreground">
          Pantau peserta aktif, kuota paket, bank soal CSV, dan sesi tryout SKD.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 lg:gap-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label} className="gap-0 rounded-xl border border-border bg-card p-4 ring-0 sm:p-5">
              <CardContent className="flex flex-col gap-2 p-0">
                <div className="flex items-center justify-between gap-2 text-muted-foreground">
                  <span className="text-xs font-medium">{s.label}</span>
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                    <Icon className="size-4" aria-hidden />
                  </span>
                </div>
                <div className="num text-2xl font-bold tracking-tight text-foreground">{s.value}</div>
                <div className="text-xs text-muted-foreground">{s.sub}</div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {shortcuts.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.href} className="gap-0 rounded-xl border border-border bg-card p-5 ring-0">
              <CardContent className="flex items-center justify-between gap-4 p-0">
                <div className="flex min-w-0 items-start gap-3.5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <div className="flex min-w-0 flex-col gap-1">
                    <h2 className="text-base font-semibold text-foreground">{item.title}</h2>
                    <p className="text-xs leading-relaxed text-muted-foreground">{item.desc}</p>
                  </div>
                </div>
                <Link
                  href={item.href}
                  className={buttonVariants({ variant: "outline", size: "sm", className: "h-8 shrink-0 gap-1 rounded-lg bg-card px-3 text-xs font-semibold" })}
                >
                  Buka
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
