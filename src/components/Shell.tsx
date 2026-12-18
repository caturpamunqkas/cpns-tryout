"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  ClipboardList,
  FileText,
  LayoutGrid,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  Sparkles,
  Package as PackageIcon,
  Ticket,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import BrandMark from "@/components/BrandMark";
import { cn } from "@/lib/utils";

const iconMap = {
  katalog: LayoutGrid,
  grafik: TrendingUp,
  analisis: Sparkles,
  panduan: BookOpen,
  peserta: Users,
  tryout: ClipboardList,
  soal: FileText,
  voucher: Ticket,
  pengaturan: Settings,
  paket: PackageIcon,
  login: LogIn,
} satisfies Record<string, LucideIcon>;


export type ShellIconKey = keyof typeof iconMap;

export interface ShellLink {
  href: string;
  label: string;
  icon: ShellIconKey;
}

export interface QuotaWidgetInfo {
  packageName: string;
  quotaRemaining: number;
  totalQuota: number;
}

export default function Shell({
  links,
  section,
  title,
  user,
  variant = "peserta",
  quotaWidget,
  waUrl,
  children,
}: {
  links: ShellLink[];
  section: string;
  title: string;
  user: { name: string; role: string };
  variant?: "peserta" | "admin";
  quotaWidget?: QuotaWidgetInfo | null;
  waUrl?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdmin = variant === "admin";
  const active = [...links]
    .sort((a, b) => b.href.length - a.href.length)
    .find((l) => pathname === l.href || pathname.startsWith(l.href + "/"));

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  const navList = (dark: boolean) => (
    <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 py-4" aria-label={section}>
      <div
        className={cn(
          "mb-1.5 px-3 text-[11px] font-semibold tracking-[0.08em] uppercase",
          dark ? "text-[#94A3B8]" : "text-muted-foreground"
        )}
      >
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
            className={cn(
              "flex h-10 w-full items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-colors",
              dark
                ? isActive
                  ? "bg-[#1E293B] text-white font-semibold"
                  : "text-[#94A3B8] hover:bg-[#1E293B]/60 hover:text-white"
                : isActive
                  ? "bg-accent text-[#1D4ED8] font-semibold"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}
          >
            <Icon
              className={cn(
                "size-4 shrink-0",
                dark
                  ? isActive
                    ? "text-[#60A5FA]"
                    : "text-[#94A3B8]"
                  : isActive
                    ? "text-primary"
                    : "text-muted-foreground"
              )}
              aria-hidden
            />
            <span className="truncate">{l.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  const sidebarFooter = (dark: boolean) => {
    const waHref = waUrl ?? "#";
    const pct =
      quotaWidget && quotaWidget.totalQuota > 0
        ? Math.min(100, Math.round((quotaWidget.quotaRemaining / quotaWidget.totalQuota) * 100))
        : 0;

    return (
      <div className="flex flex-col gap-3 p-4">
        {!dark && quotaWidget && (
          <div className="flex flex-col gap-2.5 rounded-xl border border-[#BFDBFE] bg-accent-tint p-3.5">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#1D4ED8]">
              <span>Paket {quotaWidget.packageName}</span>
              <span className={quotaWidget.quotaRemaining > 0 ? "text-ok" : "text-danger"}>
                {quotaWidget.quotaRemaining > 0 ? "Aktif" : "Habis"}
              </span>
            </div>
            <div className="num text-sm font-semibold text-foreground">
              Sisa {quotaWidget.quotaRemaining} / {quotaWidget.totalQuota}x Tryout
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#DBEAFE]">
              <div
                className={cn("h-full rounded-full", quotaWidget.quotaRemaining > 0 ? "bg-primary" : "bg-destructive")}
                style={{ width: `${pct}%` }}
              />
            </div>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({
                variant: "outline",
                size: "xs",
                className: "h-8 w-full gap-1.5 border-[#BFDBFE] bg-card font-semibold text-[#1D4ED8]",
              })}
            >
              <MessageSquare className="size-3" aria-hidden />
              Tambah Kuota via WA
            </a>
          </div>
        )}

        <div
          className={cn(
            "flex flex-col gap-2.5 rounded-xl border p-3.5",
            dark ? "border-[#334155] bg-[#1E293B]" : "border-border bg-background"
          )}
          data-sidebar-footer="true"
        >
          <div className="min-w-0">
            <div className={cn("truncate text-sm font-semibold", dark ? "text-white" : "text-foreground")}>
              {user.name}
            </div>
            <div className={cn("text-xs", dark ? "text-[#94A3B8]" : "text-muted-foreground")}>{user.role}</div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={logout}
            className={cn(
              "w-full justify-start gap-2",
              dark && "border-[#334155] bg-[#0F172A] text-[#CBD5E1] hover:bg-[#1E293B] hover:text-white"
            )}
          >
            <LogOut className="size-4" aria-hidden />
            Keluar
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar desktop — sticky setinggi viewport agar menu & footer selalu terlihat */}
      <aside
        className={cn(
          "hidden w-[240px] shrink-0 flex-col border-r md:sticky md:top-0 md:flex md:h-dvh",
          isAdmin ? "border-[#1E293B] bg-[#0F172A]" : "border-border bg-card"
        )}
      >
        <div
          className={cn(
            "flex h-16 shrink-0 items-center border-b px-5",
            isAdmin ? "border-[#1E293B]" : "border-border"
          )}
        >
          <BrandMark label={isAdmin ? "LulusCPNS Admin" : "LulusCPNS"} dark={isAdmin} size="sm" />
        </div>
        {navList(isAdmin)}
        <div
          className={cn(
            "shrink-0 border-t",
            isAdmin ? "border-[#1E293B]" : "border-border"
          )}
        >
          {sidebarFooter(isAdmin)}
        </div>
      </aside>

      {/* Konten utama */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-card/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                render={<Button variant="ghost" size="icon-sm" className="shrink-0 md:hidden" aria-label="Buka menu" />}
              >
                <Menu className="size-5" aria-hidden />
              </SheetTrigger>
              <SheetContent
                side="left"
                className={cn("flex h-dvh w-72 flex-col gap-0 p-0", isAdmin ? "bg-[#0F172A] text-white" : "bg-card")}
              >
                <SheetHeader
                  className={cn(
                    "h-16 shrink-0 flex-row items-center gap-2.5 border-b px-4",
                    isAdmin ? "border-[#1E293B]" : "border-border"
                  )}
                >
                  <BrandMark label={isAdmin ? "LulusCPNS Admin" : "LulusCPNS"} dark={isAdmin} size="sm" />
                  <SheetTitle className="sr-only">{title}</SheetTitle>
                </SheetHeader>
                {navList(isAdmin)}
                <div
                  className={cn(
                    "shrink-0 border-t",
                    isAdmin ? "border-[#1E293B]" : "border-border"
                  )}
                >
                  {sidebarFooter(isAdmin)}
                </div>
              </SheetContent>
            </Sheet>
            <span className="truncate text-sm font-semibold text-foreground">{title}</span>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-full bg-accent text-xs font-semibold text-[#1D4ED8]">
              {user.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="hidden text-sm font-medium text-muted-foreground sm:inline">{user.name}</span>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
