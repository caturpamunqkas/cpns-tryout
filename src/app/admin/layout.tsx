import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSessionFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";
import Shell from "@/components/Shell";
import { getWhatsAppUrl } from "@/lib/whatsapp";

export const instant = false;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const all = cookieStore.getAll().map((c) => `${c.name}=${c.value}`).join("; ");
  const session = await getSessionFromRequest(new Request("http://local/admin", { headers: { Cookie: all } }));
  if (!session) redirect("/login");
  if (session.role !== "ADMIN") redirect("/app");

  const user = await prisma.user.findUnique({ where: { id: session.uid }, select: { name: true } });
  const waUrl = await getWhatsAppUrl("Halo Admin LulusCPNS, saya ingin menambah kuota tryout.");

  return (
    <Shell
      variant="admin"
      section="Admin"
      title="Panel Admin"
      user={{ name: user?.name ?? "Admin", role: "Administrator" }}
      waUrl={waUrl}
      links={[
        { href: "/admin", label: "Ringkasan", icon: "katalog" },
        { href: "/admin/users", label: "Akun & Kuota", icon: "peserta" },
        { href: "/admin/exams", label: "Tryout", icon: "tryout" },
        { href: "/admin/questions", label: "Bank Soal", icon: "soal" },
        { href: "/admin/guides", label: "Panduan PDF", icon: "panduan" },
        { href: "/admin/vouchers", label: "Voucher", icon: "voucher" },
        { href: "/admin/packages", label: "Paket & Harga", icon: "paket" },
        { href: "/admin/ai", label: "Integrasi AI", icon: "analisis" },
        { href: "/admin/logins", label: "Log Login", icon: "login" },
        { href: "/admin/settings", label: "Pengaturan", icon: "pengaturan" },
      ]}
    >
      {children}
    </Shell>
  );
}
