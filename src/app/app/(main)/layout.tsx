import { cookies } from "next/headers";
import { getSessionFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";
import Shell from "@/components/Shell";

export const instant = false;

export default async function AppMainLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const all = cookieStore.getAll().map((c) => `${c.name}=${c.value}`).join("; ");
  const session = await getSessionFromRequest(new Request("http://local/app", { headers: { Cookie: all } }));
  const user = await prisma.user.findUnique({ where: { id: session!.uid }, select: { name: true } });

  return (
    <Shell
      section="Peserta"
      title="Ruang Tryout"
      user={{ name: user?.name ?? "Peserta", role: "Peserta" }}
      links={[
        { href: "/app", label: "Katalog Tryout", icon: "katalog" },
        { href: "/app/graph", label: "Grafik Skor", icon: "grafik" },
        { href: "/app/analysis", label: "Analisis AI", icon: "analisis" },
        { href: "/app/guides", label: "Panduan", icon: "panduan" },
      ]}
    >
      {children}
    </Shell>
  );
}
