import ResultClient from "@/components/ResultClient";

export const instant = false;

export default async function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ResultClient attemptId={Number(id)} />;
}
