"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";

interface Analysis {
  overview: string;
  categories: { name: string; level: string; note: string }[];
  recommendations: string[];
}

const LEVEL_BADGE: Record<string, string> = {
  kuat: "bg-ok-soft text-ok ring-0",
  sedang: "bg-warn-soft text-warn ring-0",
  lemah: "bg-danger-soft text-danger ring-0",
};

export default function AnalysisClient() {
  const router = useRouter();
  const [data, setData] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError(null);
    const res = await fetch("/api/me/analysis");
    if (res.status === 403) { router.push("/app"); return; }
    if (!res.ok) { setError("Gagal memuat analisis"); setLoading(false); return; }
    setData(await res.json());
    setLoading(false);
  }

  useEffect(() => { load(); }, [router]);

  return (
    <div className="flex flex-col gap-5 max-w-3xl mx-auto w-full">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl font-semibold">Analisis AI</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Pola perilaku belajar dari riwayat tryout Anda.</p>
        </div>
        <Button variant="outline" size="sm" className="gap-2 shrink-0" onClick={load} disabled={loading}>
          <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} aria-hidden />
          Regenerasi
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading && !data ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
          </div>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground leading-6">{data?.overview}</p>

          <div className="grid gap-3 sm:grid-cols-2">
            {data?.categories.map((c) => (
              <Card key={c.name} size="sm">
                <CardContent className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">{c.name}</span>
                    <Badge className={LEVEL_BADGE[c.level] ?? "bg-accent text-accent-foreground ring-0"}>{c.level}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{c.note}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {data?.recommendations && data.recommendations.length > 0 && (
            <div className="flex flex-col gap-2">
              <h2 className="text-base font-semibold">Rekomendasi</h2>
              <Separator />
              <ul className="flex flex-col gap-2 mt-1">
                {data.recommendations.map((r, i) => (
                  <li key={i} className="flex gap-3 text-sm items-start">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-accent-foreground num">
                      {i + 1}
                    </span>
                    <span className="pt-0.5">{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
