import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSessionFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";
import Shell from "@/components/Shell";
import { getWhatsAppUrl } from "@/lib/whatsapp";

export const instant = false;

export default async function AppMainLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const all = cookieStore.getAll().map((c) => `${c.name}=${c.value}`).join("; ");
  const session = await getSessionFromRequest(new Request("http://local/app", { headers: { Cookie: all } }));
  if (!session) redirect("/login");
  if (session.role !== "PESERTA") redirect("/admin");

  const [user, activePkg, waUrl] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.uid }, select: { name: true } }),
    prisma.userPackage.findFirst({
      where: { userId: session.uid, active: true },
      orderBy: { activatedAt: "desc" },
      include: { package: { select: { name: true, quota: true } } },
    }),
    getWhatsAppUrl("Halo Admin LulusCPNS, saya ingin menambah kuota tryout."),
  ]);

  const quotaWidget = activePkg
    ? {
        packageName: activePkg.package.name,
        quotaRemaining: activePkg.quotaRemaining,
        totalQuota: Math.max(activePkg.package.quota, activePkg.quotaRemaining),
      }
    : null;

  return (
    <Shell
      variant="peserta"
      section="Peserta"
      title="Panel Peserta"
      user={{ name: user?.name ?? "Peserta", role: "Peserta" }}
      quotaWidget={quotaWidget}
      waUrl={waUrl}
      links={[
        { href: "/app", label: "Dashboard & Tryout", icon: "katalog" },
        { href: "/app/graph", label: "Grafik Skor", icon: "grafik" },
        { href: "/app/analysis", label: "AI Analisis", icon: "analisis" },
        { href: "/app/guides", label: "Panduan", icon: "panduan" },
        { href: "/app/profile", label: "Profil Saya", icon: "peserta" },
      ]}
    >
      {children}
    </Shell>
  );
}
