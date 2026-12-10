"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

export interface ShellLink {
  href: string;
  label: string;
}

/**
 * Panel shell: sidebar gelap + topbar.
 * Sidebar: logo, section label, link nav dengan active state.
 * Topbar: judul halaman (dari nav aktif) + nama user + logout.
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
      {/* Sidebar gelap */}
      <aside className="sidebar">
        <div className="flex items-center gap-2 px-4" style={{ height: 60, borderBottom: "1px solid var(--sidebar-border)" }}>
          <span
            className="flex items-center justify-center h-8 w-8 rounded-lg text-sm font-bold"
            style={{ background: "var(--accent)", color: "#fff" }}
          >
            C
          </span>
          <span className="text-sm font-bold" style={{ color: "var(--sidebar-text-active)" }}>
            CPNS Tryout
          </span>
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
        <div className="p-4" style={{ borderTop: "1px solid var(--sidebar-border)" }}>
          <div className="text-sm font-medium" style={{ color: "var(--sidebar-text-active)" }}>{user.name}</div>
          <div className="text-xs mb-3" style={{ color: "var(--sidebar-text)" }}>{user.role}</div>
          <button onClick={logout} className="sidebar-link w-full" style={{ background: "rgba(255,255,255,0.06)" }}>
            Keluar
          </button>
        </div>
      </aside>

      {/* Konten: topbar + children */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="topbar">
          <div className="text-base font-semibold">{title}</div>
          <div className="flex items-center gap-3">
            <span
              className="flex items-center justify-center h-8 w-8 rounded-full text-xs font-bold"
              style={{ background: "var(--accent-tint)", color: "var(--accent)" }}
            >
              {user.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="text-sm" style={{ color: "var(--muted)" }}>{user.name}</span>
          </div>
        </header>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
