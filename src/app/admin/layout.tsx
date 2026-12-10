import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSessionFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";
import Shell from "@/components/Shell";

export const instant = false;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const all = cookieStore.getAll().map((c) => `${c.name}=${c.value}`).join("; ");
  const session = await getSessionFromRequest(new Request("http://local/admin", { headers: { Cookie: all } }));
  if (!session) redirect("/login");
  if (session.role !== "ADMIN") redirect("/app");

  const user = await prisma.user.findUnique({ where: { id: session.uid }, select: { name: true } });

  return (
    <Shell
      section="Admin"
      title="Panel Admin"
      user={{ name: user?.name ?? "Admin", role: "Administrator" }}
      links={[
        { href: "/admin", label: "Ringkasan" },
        { href: "/admin/users", label: "Peserta" },
        { href: "/admin/exams", label: "Tryout" },
        { href: "/admin/questions", label: "Bank Soal" },
        { href: "/admin/guides", label: "Panduan PDF" },
      ]}
    >
      {children}
    </Shell>
  );
}
