"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ScoreTrend, { type TrendPoint } from "@/components/ScoreTrend";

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
  const [trend, setTrend] = useState<TrendPoint[]>([]);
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
      setTrend(finished.map((a, i) => ({
        label: `#${i + 1}`,
        score: a.scoreFinal ?? 0,
      })));
    })().catch(() => setError("Gagal memuat grafik"));
  }, [router]);

  if (error) return <div className="p-8 badge badge-danger">{error}</div>;

  return (
    <main className="flex-1 p-8" style={{ maxWidth: 960, margin: "0 auto", width: "100%" }}>
      <h1 className="text-xl font-semibold">Grafik Skor</h1>
      <div className="text-sm mt-1" style={{ color: "var(--muted)" }}>
        Tren skor akhir dari tryout yang sudah selesai.
      </div>
      <div className="card mt-5">
        {trend.length === 0 ? (
          <div className="text-sm" style={{ color: "var(--muted)" }}>Belum ada tryout selesai.</div>
        ) : (
          <ScoreTrend data={trend} />
        )}
      </div>
    </main>
  );
}
