"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import ScoreTrend, { type TrendPoint } from "@/components/ScoreTrend";
import CategoryAccuracy, { type CategoryStat } from "@/components/CategoryAccuracy";
import SubtesProgress, { type ProgressPoint } from "@/components/SubtesProgress";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface AttemptItem {
  id: number;
  examId: number;
  status: string;
  startedAt: string;
  scoreTwk: number | null;
  scoreTiu: number | null;
  scoreTkp: number | null;
  scoreFinal: number | null;
  exam: { title: string };
}

const SUBTES_BG: Record<string, string> = { TWK: "bg-twk", TIU: "bg-tiu", TKP: "bg-tkp" };

export default function GraphClient() {
  const router = useRouter();
  const [trend, setTrend] = useState<TrendPoint[] | null>(null);
  const [attempts, setAttempts] = useState<AttemptItem[]>([]);
  const [cats, setCats] = useState<CategoryStat[] | null>(null);
  const [progress, setProgress] = useState<ProgressPoint[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    (async () => {
      const f = await fetch("/api/me/features");
      if (!f.ok) { router.push("/login"); return; }
      const { features } = await f.json();
      if (!features.score_graph) {
        // Jangan redirect (bikin loop) — tampilkan status terkunci.
        setLocked(true);
        return;
      }

      const r = await fetch("/api/attempts");
      const data = await r.json();
      const all = data.attempts as AttemptItem[];
      const finished = all.filter((a) => a.status === "FINISHED" && a.scoreFinal != null);
      setAttempts(finished);
      setTrend(
        finished
          .slice(0, 12)
          .reverse()
          .map((a, i) => ({
            label: `#${i + 1}`,
            score: (a.scoreTwk ?? 0) + (a.scoreTiu ?? 0) + (a.scoreTkp ?? 0),
          }))
      );

      const t = await fetch("/api/me/telemetry");
      if (t.ok) {
        const tel = await t.json();
        setCats((tel.categories as CategoryStat[]) ?? []);
        setProgress((tel.progress as ProgressPoint[]) ?? []);
      }
    })().catch(() => setError("Gagal memuat grafik"));
  }, [router]);

  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="flex flex-col gap-5 max-w-4xl mx-auto w-full">
      <div>
        <h1 className="text-xl font-semibold">Grafik Skor</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Tren nilai kumulatif SKD (maks 550), perkembangan per subtes & akurasi per kategori.</p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {locked && (
        <Card className="border-[#FECACA] bg-danger-tint">
          <CardContent className="flex items-center gap-3 pt-0">
            <Lock className="size-4 shrink-0 text-danger" aria-hidden />
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold text-[#991B1B]">Grafik Skor tersedia mulai paket Basic</span>
              <span className="text-xs text-[#7F1D1D]">Aktifkan paket Basic/Pro untuk melihat tren skor, perkembangan subtes, dan akurasi kategori.</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tren skor akhir */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Tren Nilai Kumulatif</CardTitle>
        </CardHeader>
        <CardContent>
          {trend === null ? (
            <Skeleton className="h-60 w-full rounded-lg" />
          ) : trend.length === 0 ? (
            <div className="text-sm text-muted-foreground py-10 text-center">Belum ada tryout selesai.</div>
          ) : (
            <ScoreTrend data={trend} />
          )}
        </CardContent>
      </Card>

      {/* Perkembangan per subtes */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Perkembangan per Subtes</CardTitle>
        </CardHeader>
        <CardContent>
          {progress === null ? (
            <Skeleton className="h-64 w-full rounded-lg" />
          ) : progress.length === 0 ? (
            <div className="text-sm text-muted-foreground py-10 text-center">Belum ada data perkembangan.</div>
          ) : (
            <SubtesProgress data={progress} />
          )}
        </CardContent>
      </Card>

      {/* Akurasi per kategori */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Akurasi per Kategori</CardTitle>
        </CardHeader>
        <CardContent>
          {cats === null ? (
            <Skeleton className="h-72 w-full rounded-lg" />
          ) : cats.length === 0 ? (
            <div className="text-sm text-muted-foreground py-10 text-center">Belum ada data kategori.</div>
          ) : (
            <CategoryAccuracy data={cats} />
          )}
        </CardContent>
      </Card>

      {/* Riwayat tryout */}
      <div className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">Riwayat Tryout</h2>
        {attempts.map((a) => (
          <Link key={a.id} href={`/app/attempt/${a.id}/result`} className="group">
            <Card size="sm" className="transition-shadow group-hover:ring-primary/40">
              <CardContent className="flex items-center justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{a.exam.title}</div>
                  <div className="text-xs text-muted-foreground mt-0.5 num">{fmtDate(a.startedAt)}</div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge className={`${SUBTES_BG.TWK} text-primary-foreground ring-0 num`}>TWK {a.scoreTwk ?? 0}</Badge>
                  <Badge className={`${SUBTES_BG.TIU} text-primary-foreground ring-0 num`}>TIU {a.scoreTiu ?? 0}</Badge>
                  <Badge className={`${SUBTES_BG.TKP} text-primary-foreground ring-0 num`}>TKP {a.scoreTkp ?? 0}</Badge>
                  <span className="num text-lg font-semibold">
                    {(a.scoreTwk ?? 0) + (a.scoreTiu ?? 0) + (a.scoreTkp ?? 0)}
                    <span className="ml-1 text-[11px] font-normal text-muted-foreground">/550</span>
                  </span>
                  <ArrowRight className="size-4 text-muted-foreground shrink-0" aria-hidden />
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
        {attempts.length === 0 && (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Belum ada tryout selesai. Mulai tryout dari katalog.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
