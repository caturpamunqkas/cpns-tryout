"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutGrid, FileText, TrendingUp, Sparkles, BookOpen, Users, ClipboardList, LogOut, Menu, type LucideIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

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
  const [mobileOpen, setMobileOpen] = useState(false);

  const active = [...links]
    .sort((a, b) => b.href.length - a.href.length)
    .find((l) => pathname === l.href || pathname.startsWith(l.href + "/"));

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  const navList = (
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
            onClick={() => setMobileOpen(false)}
            aria-current={isActive ? "page" : undefined}
            className={buttonVariants({
              variant: isActive ? "default" : "ghost",
              className: "justify-start gap-2.5 h-10 px-3 text-sm font-medium w-full",
            })}
          >
            <Icon className="size-4 opacity-80" aria-hidden />
            {l.label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar desktop — hanya ≥md */}
      <aside className="hidden md:flex w-[232px] shrink-0 flex-col border-r border-border/70">
        <div className="flex items-center gap-2.5 h-14 px-4 border-b border-border/70">
          <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <ClipboardList className="size-4" aria-hidden />
          </span>
          <span className="text-sm font-bold">CPNS Tryout</span>
        </div>
        {navList}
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
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border/70 px-4 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Hamburger mobile */}
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                render={
                  <Button variant="ghost" size="icon-sm" className="md:hidden shrink-0" aria-label="Buka menu" />
                }
              >
                <Menu className="size-5" aria-hidden />
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0">
                <SheetHeader className="flex-row items-center gap-2.5 border-b border-border/70 h-14 px-4">
                  <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                    <ClipboardList className="size-4" aria-hidden />
                  </span>
                  <SheetTitle className="text-sm font-bold">CPNS Tryout</SheetTitle>
                </SheetHeader>
                <div className="flex flex-col flex-1 overflow-y-auto">
                  {navList}
                  <div className="p-4 border-t border-border/70 mt-auto">
                    <div className="text-sm font-medium truncate">{user.name}</div>
                    <div className="text-xs text-muted-foreground mb-3">{user.role}</div>
                    <Button variant="outline" size="sm" className="w-full justify-start gap-2" onClick={logout}>
                      <LogOut className="size-4" aria-hidden />
                      Keluar
                    </Button>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
            <span className="text-sm font-semibold truncate">{title}</span>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="flex size-8 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-foreground">
              {user.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="hidden sm:inline text-sm text-muted-foreground">{user.name}</span>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
