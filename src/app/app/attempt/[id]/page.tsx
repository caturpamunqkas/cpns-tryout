import Runner from "@/components/runner/Runner";

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Runner attemptId={Number(id)} />;
}
