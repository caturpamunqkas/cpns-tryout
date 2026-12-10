import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSessionFromRequest } from "@/lib/auth";
import Link from "next/link";

export const instant = false;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const all = cookieStore.getAll().map((c) => `${c.name}=${c.value}`).join("; ");
  const session = await getSessionFromRequest(new Request("http://local/admin", { headers: { Cookie: all } }));
  if (!session) redirect("/login");
  if (session.role !== "ADMIN") redirect("/app");

  const links = [
    { href: "/admin", label: "Ringkasan" },
    { href: "/admin/users", label: "Peserta" },
    { href: "/admin/exams", label: "Tryout" },
    { href: "/admin/questions", label: "Bank Soal" },
    { href: "/admin/guides", label: "Panduan PDF" },
  ];

  return (
    <div className="flex-1 flex flex-col lg:flex-row">
      <aside className="lg:w-52 flex-shrink-0 flex lg:flex-col gap-1 p-4 lg:border-r" style={{ borderColor: "var(--border)" }}>
        <div className="text-sm font-semibold mb-2 hidden lg:block">Admin</div>
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="rounded px-3 py-2 text-sm hover:bg-[var(--surface-raised)]" style={{ color: "var(--muted)" }}>
            {l.label}
          </Link>
        ))}
      </aside>
      <div className="flex-1">{children}</div>
    </div>
  );
}
