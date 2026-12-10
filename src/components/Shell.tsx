"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutGrid, FileText, TrendingUp, Sparkles, BookOpen, Users, ClipboardList, LogOut, type LucideIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

/** Ikon nav — di-resolve DI SINI (client), tidak dikirim lewat RSC boundary. */
const iconMap = {
  katalog: LayoutGrid,
  grafik: TrendingUp,
  analisis: Sparkles,
  panduan: BookOpen,
  peserta: Users,
  tryout: ClipboardList,
  soal: FileText,
} satisfies Record<string, LucideIcon>;

export type ShellIconKey = keyof typeof iconMap;

export interface ShellLink {
  href: string;
  label: string;
  icon: ShellIconKey;
}

export default function Shell({
  links,
  section,
  title,
  user,
  children,
}: {
  links: ShellLink[];
  section: string;
  title: string;
  user: { name: string; role: string };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const active = [...links]
    .sort((a, b) => b.href.length - a.href.length)
    .find((l) => pathname === l.href || pathname.startsWith(l.href + "/"));

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar — canvas yang sama dengan konten, hanya garis pemisah */}
      <aside className="w-[232px] shrink-0 flex flex-col border-r border-border/70">
        <div className="flex items-center gap-2.5 h-14 px-4 border-b border-border/70">
          <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <ClipboardList className="size-4" aria-hidden />
          </span>
          <span className="text-sm font-bold">CPNS Tryout</span>
        </div>

        <nav className="flex flex-1 flex-col gap-1 p-3">
          <div className="px-3 mt-5 mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/70">
            {section}
          </div>
          {links.map((l) => {
            const isActive = active?.href === l.href;
            const Icon = iconMap[l.icon];
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={isActive ? "page" : undefined}
                className={buttonVariants({
                  variant: isActive ? "default" : "ghost",
                  className: "justify-start gap-2.5 h-10 px-3 text-sm font-medium",
                })}
              >
                <Icon className="size-4 opacity-80" aria-hidden />
                {l.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border/70">
          <div className="text-sm font-medium truncate">{user.name}</div>
          <div className="text-xs text-muted-foreground mb-3">{user.role}</div>
          <Button variant="outline" size="sm" className="w-full justify-start gap-2" onClick={logout}>
            <LogOut className="size-4" aria-hidden />
            Keluar
          </Button>
        </div>
      </aside>

      {/* Konten */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border/70 px-6">
          <div className="text-sm font-semibold">{title}</div>
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-foreground">
              {user.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="text-sm text-muted-foreground">{user.name}</span>
          </div>
        </header>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
