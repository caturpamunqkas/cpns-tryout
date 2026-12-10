"use client";

import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import Markdown from "@/components/Markdown";
import ScoreBars from "@/components/ScoreBars";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface ResultData {
  attemptId: number;
  examTitle: string;
  startedAt: string;
  finishedAt: string;
  scores: {
    raw: Record<string, number | null>;
    final: number | null;
    passing: Record<string, number>;
    max: Record<string, number>;
    pass: Record<string, boolean>;
  };
  perQuestion: {
    order: number;
    subtes: string;
    category: string;
    contentMd: string;
    images: string[];
    options: { key: string; text: string }[];
    yourChoice: string | null;
    earnedScore: number;
    maxScore: number;
    correct: boolean;
    durationMs: number;
    changeCount: number;
    answerKey?: string;
    discussionMd?: string;
  }[];
  features: { answerKey: boolean; discussion: boolean };
}

const SUBTES_BG: Record<string, string> = { TWK: "bg-twk", TIU: "bg-tiu", TKP: "bg-tkp" };

export default function ResultClient({ attemptId }: { attemptId: number }) {
  const [data, setData] = useState<ResultData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "wrong" | "doubt">("all");

  useEffect(() => {
    (async () => {
      const res = await fetch(`/api/attempts/${attemptId}/result`);
      if (!res.ok) {
        setError((await res.json()).error ?? "Gagal memuat hasil");
        return;
      }
      setData(await res.json());
    })();
  }, [attemptId]);

  if (error) {
    return (
      <Alert variant="destructive" className="max-w-3xl mx-auto">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-col gap-3 max-w-3xl mx-auto w-full">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-16 w-full rounded-xl" />
        <Skeleton className="h-16 w-full rounded-xl" />
        <Skeleton className="h-16 w-full rounded-xl" />
      </div>
    );
  }

  const fmt = (ms: number) => `${Math.round(ms / 1000)}s`;

  // Filter review: salah (dijawab & salah) vs ragu (belum dijawab / ganti jawaban)
  const wrongCount = data.perQuestion.filter((q) => q.yourChoice !== null && !q.correct).length;
  const doubtCount = data.perQuestion.filter((q) => q.yourChoice === null || q.changeCount > 0).length;
  const filtered =
    filter === "wrong"
      ? data.perQuestion.filter((q) => q.yourChoice !== null && !q.correct)
      : filter === "doubt"
        ? data.perQuestion.filter((q) => q.yourChoice === null || q.changeCount > 0)
        : data.perQuestion;

  return (
    <div className="flex flex-col gap-5 max-w-3xl mx-auto w-full">
      <div>
        <h1 className="text-xl font-semibold">{data.examTitle}</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Selesai{" "}
          {new Date(data.finishedAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}
        </p>
      </div>

      {/* Focal: nilai akhir — display 34 + /100 + ekspresi bobot SKD 30/40/30 */}
      <Card className="bg-primary text-primary-foreground ring-0 border-0">
        <CardContent className="flex items-center justify-between flex-wrap gap-x-6 gap-y-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary-foreground/75">
              Nilai Akhir · bobot TWK 30 · TIU 40 · TKP 30
            </div>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="num text-[34px] font-semibold leading-none">
                {data.scores.final ?? "—"}
              </span>
              <span className="text-sm font-medium text-primary-foreground/60">/100</span>
            </div>
          </div>
          <div className="flex gap-2">
            {(["TWK", "TIU", "TKP"] as const).map((k) => (
              <span
                key={k}
                className={`inline-flex h-6 items-center rounded-full bg-primary-foreground/20 px-2.5 text-xs font-semibold ${
                  data.scores.pass[k] ? "" : "opacity-70"
                }`}
              >
                {k} {data.scores.raw[k] ?? 0}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      <ScoreBars scores={data.scores} />

      {/* Penjelasan passing grade resmi */}
      <Card size="sm">
        <CardContent className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">Passing grade resmi (KepmenPANRB)</span>
          <span className="num">TWK <span className="font-semibold text-foreground">65</span></span>
          <span className="num">TIU <span className="font-semibold text-foreground">80</span></span>
          <span className="num">TKP <span className="font-semibold text-foreground">166</span></span>
          <span>· poin mentah per subtes</span>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between gap-3 flex-wrap mt-2">
        <h2 className="text-base font-semibold">Review Soal</h2>
        <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
          <TabsList variant="line">
            <TabsTrigger value="all">Semua ({data.perQuestion.length})</TabsTrigger>
            <TabsTrigger value="wrong">Salah ({wrongCount})</TabsTrigger>
            <TabsTrigger value="doubt">Ragu ({doubtCount})</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <div className="flex flex-col gap-3">
        {filtered.map((q) => (
          <Card key={q.order}>
            <CardHeader className="gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge className={`${SUBTES_BG[q.subtes] ?? "bg-secondary"} text-primary-foreground ring-0`}>
                  #{q.order} · {q.subtes}
                </Badge>
                {q.subtes === "TKP" ? (
                  <Badge
                    variant="secondary"
                    className={`ring-0 gap-1 ${
                      q.earnedScore === q.maxScore
                        ? "bg-ok-soft text-ok"
                        : q.earnedScore > 0
                          ? "bg-warn-soft text-warn"
                          : "bg-danger-soft text-danger"
                    }`}
                  >
                    Skor {q.earnedScore}/{q.maxScore}
                  </Badge>
                ) : (
                  <Badge variant="secondary" className={`ring-0 gap-1 ${q.correct ? "bg-ok-soft text-ok" : "bg-danger-soft text-danger"}`}>
                    {q.correct ? <Check className="size-3" aria-hidden /> : <X className="size-3" aria-hidden />}
                    {q.correct ? "Benar" : "Salah"}
                  </Badge>
                )}
                <span className="num text-xs text-muted-foreground">
                  waktu {fmt(q.durationMs)} · ganti {q.changeCount}×
                </span>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <Markdown content={q.contentMd} images={q.images} />

              <div className="flex flex-col gap-1.5 text-sm">
                {q.options.map((o) => {
                  const own = o.key === q.yourChoice;
                  const key = o.key === q.answerKey;
                  return (
                    <div
                      key={o.key}
                      className={`flex items-center gap-2 rounded-md border px-3 py-2 ${
                        own ? "bg-accent border-transparent" : key ? "bg-ok-soft/40 border-ok" : "bg-card border-border"
                      }`}
                    >
                      <span className="text-xs font-semibold text-muted-foreground shrink-0">{o.key}.</span>
                      <span className="flex-1 min-w-0">{o.text}</span>
                      {own && (
                        <Badge className="bg-accent text-accent-foreground ring-0 ml-auto shrink-0">
                          Jawabanmu
                        </Badge>
                      )}
                      {data.features.answerKey && key && (
                        <Badge className="bg-ok-soft text-ok ring-0 shrink-0">Kunci</Badge>
                      )}
                    </div>
                  );
                })}
              </div>

              {data.features.discussion && q.discussionMd ? (
                <div className="rounded-md bg-secondary p-3 text-sm">
                  <div className="font-medium mb-1">Pembahasan</div>
                  <Markdown content={q.discussionMd} />
                </div>
              ) : data.features.discussion ? null : (
                <Alert>
                  <AlertDescription>Pembahasan tersedia di paket Basic/Pro.</AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        ))}
        {filtered.length === 0 && (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              {filter === "wrong" ? "Tidak ada soal yang salah." : filter === "doubt" ? "Tidak ada soal ragu." : "Tidak ada soal."}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
