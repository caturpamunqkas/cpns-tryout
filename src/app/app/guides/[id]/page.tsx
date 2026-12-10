import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { getSessionFromRequest } from "@/lib/auth";
import { redirect } from "next/navigation";

export const instant = false;

export default async function GuideViewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cookieStore = await cookies();
  const all = cookieStore.getAll().map((c) => `${c.name}=${c.value}`).join("; ");
  const session = await getSessionFromRequest(new Request("http://local", { headers: { Cookie: all } }));
  if (!session) redirect("/login");

  const guide = await prisma.guideDoc.findUnique({ where: { id: Number(id) } });
  if (!guide || !guide.visible) notFound();

  return (
    <main className="flex-1 p-4 flex flex-col" style={{ maxWidth: 1100, margin: "0 auto", width: "100%" }}>
      <div className="mb-3 text-sm font-medium">{guide.title}</div>
      <iframe src={`/api/media/guides/${guide.filename}`} className="flex-1 rounded w-full" style={{ border: "1px solid var(--border)", minHeight: "80vh" }} title={guide.title} />
    </main>
  );
}
