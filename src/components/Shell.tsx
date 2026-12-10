"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

export interface ShellLink {
  href: string;
  label: string;
}

/**
 * Panel shell: sidebar canvas + topbar (interface-design: sidebar sama dengan canvas,
 * hanya dibatasi border halus — bukan dunia warna terpisah).
 */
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
    <div className="flex min-h-screen">
      {/* Sidebar canvas */}
      <aside className="sidebar">
        <div className="flex items-center gap-2.5 px-4" style={{ height: 56, borderBottom: "1px solid var(--border)" }}>
          <span
            className="flex items-center justify-center h-8 w-8 text-sm font-bold"
            style={{ background: "var(--accent)", color: "#fff", borderRadius: "var(--radius-control)" }}
          >
            C
          </span>
          <span className="text-sm font-bold">CPNS Tryout</span>
        </div>
        <nav className="flex flex-col gap-1 p-3 flex-1">
          <div className="sidebar-section">{section}</div>
          {links.map((l) => {
            const isActive = active?.href === l.href;
            return (
              <Link key={l.href} href={l.href} className={`sidebar-link ${isActive ? "active" : ""}`}>
                {l.label}
              </Link>
            );
          })}
        </nav>
        <div className="p-4" style={{ borderTop: "1px solid var(--border)" }}>
          <div className="text-sm font-medium">{user.name}</div>
          <div className="text-xs mb-3" style={{ color: "var(--text-3)" }}>{user.role}</div>
          <button onClick={logout} className="sidebar-link w-full" style={{ background: "var(--surface-raised)" }}>
            Keluar
          </button>
        </div>
      </aside>

      {/* Konten: topbar + children */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="topbar">
          <div className="topbar-title">{title}</div>
          <div className="flex items-center gap-2.5">
            <span
              className="flex items-center justify-center h-8 w-8 rounded-full text-xs font-bold"
              style={{ background: "var(--accent-tint)", color: "var(--accent)" }}
            >
              {user.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="text-sm" style={{ color: "var(--text-2)" }}>{user.name}</span>
          </div>
        </header>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
