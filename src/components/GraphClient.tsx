"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ScoreTrend, { type TrendPoint } from "@/components/ScoreTrend";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface AttemptItem {
  id: number;
  examId: number;
  status: string;
  startedAt: string;
  scoreFinal: number | null;
  exam: { title: string };
}

export default function GraphClient() {
  const router = useRouter();
  const [trend, setTrend] = useState<TrendPoint[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const f = await fetch("/api/me/features");
      if (!f.ok) { router.push("/login"); return; }
      const { features } = await f.json();
      if (!features.score_graph) { router.push("/app"); return; }
      const r = await fetch("/api/attempts");
      const data = await r.json();
      const finished = (data.attempts as AttemptItem[])
        .filter((a) => a.status === "FINISHED" && a.scoreFinal != null)
        .slice(0, 12)
        .reverse();
      setTrend(finished.map((a, i) => ({ label: `#${i + 1}`, score: a.scoreFinal ?? 0 })));
    })().catch(() => setError("Gagal memuat grafik"));
  }, [router]);

  return (
    <div className="flex flex-col gap-5 max-w-3xl mx-auto w-full">
      <div>
        <h1 className="text-xl font-semibold">Grafik Skor</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Tren skor akhir dari tryout yang sudah selesai.</p>
      </div>

      <Card>
        <CardContent>
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : trend === null ? (
            <Skeleton className="h-60 w-full rounded-lg" />
          ) : trend.length === 0 ? (
            <div className="text-sm text-muted-foreground py-10 text-center">Belum ada tryout selesai.</div>
          ) : (
            <ScoreTrend data={trend} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
