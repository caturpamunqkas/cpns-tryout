import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { getSessionFromRequest } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";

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
    <div className="flex flex-col gap-3 max-w-[1100px] mx-auto w-full">
      <h1 className="text-sm font-medium">{guide.title}</h1>
      <Card className="p-0 overflow-hidden">
        <CardContent className="p-0">
          <iframe
            src={`/api/media/guides/${guide.filename}`}
            className="w-full"
            style={{ minHeight: "80vh", border: "none" }}
            title={guide.title}
          />
        </CardContent>
      </Card>
    </div>
  );
}
