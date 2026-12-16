import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { examMode } from "@/lib/config";
import LeaderboardClient from "@/components/LeaderboardClient";

export const instant = false;

const MODE_LABEL: Record<string, string> = { casual: "Kasual", ketat: "Ketat", resmi: "Resmi" };

export default async function LeaderboardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const examId = Number(id);
  if (!Number.isInteger(examId)) redirect("/app");

  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    select: { id: true, title: true, published: true, config: true },
  });
  if (!exam || !exam.published) redirect("/app");

  const mode = examMode(JSON.parse(exam.config));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span>Mode</span>
        <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-foreground">
          {MODE_LABEL[mode] ?? mode}
        </span>
      </div>
      <LeaderboardClient examId={exam.id} examTitle={exam.title} />
    </div>
  );
}
