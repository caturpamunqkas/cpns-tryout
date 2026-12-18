"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Clock, Eye, ShieldCheck, Sparkles, Trophy, X } from "lucide-react";
import Markdown from "@/components/Markdown";
import ScoreBars from "@/components/ScoreBars";
import {
  formatAwayDuration,
  getFocusServerSnapshot,
  getFocusSnapshot,
  subscribeFocusStats,
} from "@/components/runner/focus";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SUBTES_MAX } from "@/lib/config";
import { parseGambar } from "@/lib/figural";
import { FiguralSoal } from "@/components/FiguralSoal";
import { FiguralBox } from "@/components/FiguralBox";

interface ResultData {
  attemptId: number;
  examId: number;
  examTitle: string;
  startedAt: string;
  finishedAt: string;
  scores: {
    raw: Record<string, number | null>;
    cumulative: number;
    final: number | null;
    passing: Record<string, number>;
    max: Record<string, number>;
    pass: Record<string, boolean>;
    passedAll: boolean;
  };
  perQuestion: {
    order: number;
    subtes: string;
    category: string;
    contentMd: string;
    images: string[];
    figural?: string;
    options: { key: string; text: string; image?: string }[];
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
  const [lb, setLb] = useState<{
    examId: number;
    total: number;
    viewerRank: number;
    viewerPercentile: number | null;
  } | null>(null);
  const [filter, setFilter] = useState<"all" | "wrong" | "slow" | "doubt">("all");
  const focusStats = useSyncExternalStore(
    subscribeFocusStats,
    () => getFocusSnapshot(attemptId),
    getFocusServerSnapshot
  );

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

  // Posisi di papan peringkat — gagal tidak boleh memblokir hasil.
  const examId = data?.examId;
  useEffect(() => {
    if (!examId) return;
    let alive = true;
    fetch(`/api/exams/${examId}/leaderboard`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d && typeof d.viewerRank === "number") {
          setLb({ examId, total: d.total, viewerRank: d.viewerRank, viewerPercentile: d.viewerPercentile });
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [examId]);

  const timeByCategory = useMemo(() => {
    if (!data) return [];
    const map = new Map<string, { subtes: string; category: string; totalMs: number; count: number; earned: number }>();
    for (const q of data.perQuestion) {
      const k = `${q.subtes}|${q.category}`;
      const entry = map.get(k) ?? { subtes: q.subtes, category: q.category, totalMs: 0, count: 0, earned: 0 };
      entry.totalMs += q.durationMs;
      entry.count += 1;
      entry.earned += q.earnedScore;
      map.set(k, entry);
    }
    return [...map.values()]
      .map((e) => ({
        ...e,
        avgSec: e.count > 0 ? Math.round(e.totalMs / e.count / 1000) : 0,
        accPct: e.count > 0 ? Math.round((e.earned / (e.count * 5)) * 100) : 0,
      }))
      .sort((a, b) => b.avgSec - a.avgSec)
      .slice(0, 4);
  }, [data]);

  if (error) {
    return (
      <Alert variant="destructive" className="mx-auto max-w-4xl">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
        <Skeleton className="h-28 w-full rounded-xl" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
        <Skeleton className="h-52 w-full rounded-xl" />
      </div>
    );
  }

  const fmt = (ms: number) => `${Math.round(ms / 1000)}s`;
  const wrongCount = data.perQuestion.filter((q) => q.yourChoice !== null && !q.correct).length;
  const slowCount = data.perQuestion.filter((q) => q.durationMs > 60000).length;
  const doubtCount = data.perQuestion.filter((q) => q.yourChoice === null || q.changeCount > 0).length;

  const filtered =
    filter === "wrong"
      ? data.perQuestion.filter((q) => q.yourChoice !== null && !q.correct)
      : filter === "slow"
        ? data.perQuestion.filter((q) => q.durationMs > 60000)
        : filter === "doubt"
          ? data.perQuestion.filter((q) => q.yourChoice === null || q.changeCount > 0)
          : data.perQuestion;

  const slowest = timeByCategory[0];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      {/* Header Hasil */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-foreground">Hasil &amp; Analisis · {data.examTitle}</h1>
          <div className="flex flex-wrap items-center gap-2">
            <p className="num text-xs text-muted-foreground">
              Selesai {new Date(data.finishedAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })} ·{" "}
              {data.perQuestion.length} soal tercatat
            </p>
            {focusStats.tracked && (
              <Badge
                variant="secondary"
                className={
                  focusStats.tabSwitches === 0
                    ? "gap-1 border-0 bg-ok-soft text-[11px] font-semibold text-ok"
                    : "num gap-1 border-0 bg-warn-tint text-[11px] font-semibold text-warn"
                }
              >
                {focusStats.tabSwitches === 0 ? (
                  <>
                    <ShieldCheck className="size-3" aria-hidden />
                    Fokus terjaga · 0× pindah tab
                  </>
                ) : (
                  <>
                    <Eye className="size-3" aria-hidden />
                    Catatan fokus: {focusStats.tabSwitches}× pindah tab ({formatAwayDuration(focusStats.totalAwayMs)})
                  </>
                )}
              </Badge>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/app" className={buttonVariants({ variant: "outline", size: "sm", className: "h-9 gap-2 bg-card" })}>
            <ArrowLeft className="size-3.5" aria-hidden />
            Kembali ke Dashboard
          </Link>
          <Link href="/app/analysis" className={buttonVariants({ size: "sm", className: "h-9 gap-2" })}>
            <Sparkles className="size-3.5" aria-hidden />
            AI Analisis Lengkap
          </Link>
        </div>
      </div>

      {/* Ringkasan Nilai Kumulatif SKD (resmi: maks 550) */}
      <Card className="rounded-2xl border-0 bg-[#0F172A] p-6 text-white shadow-md">
        <CardContent className="flex flex-wrap items-center justify-between gap-6 p-0">
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold tracking-wider text-[#93C5FD] uppercase">
              Nilai Kumulatif SKD · Maks 550
            </span>
            <div className="flex items-baseline gap-2">
              <span className="num text-4xl font-semibold">{data.scores.cumulative ?? "—"}</span>
              <span className="text-sm text-[#CBD5E1]">/ 550</span>
            </div>
            <span
              className={`w-fit rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                data.scores.passedAll
                  ? "bg-[#065F46] text-[#6EE7B7]"
                  : "bg-[#78350F] text-[#FCD34D]"
              }`}
            >
              {data.scores.passedAll ? "Memenuhi ambang batas SKD" : "Belum memenuhi ambang batas"}
            </span>
            <span className="text-[11px] leading-snug text-[#CBD5E1]">
              Ambang umum: TWK 65 · TIU 80 · TKP 166 (ketiganya wajib). Kumulatif setara 311.
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {(["TWK", "TIU", "TKP"] as const).map((k) => {
              const pass = data.scores.pass[k];
              return (
                <div
                  key={k}
                  className="flex flex-col gap-0.5 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5"
                >
                  <span className="text-[11px] font-semibold text-[#CBD5E1]">
                    {k} · maks {SUBTES_MAX[k]}
                  </span>
                  <span className="num text-lg font-semibold text-white">{data.scores.raw[k] ?? 0}</span>
                  <span className={`text-[11px] font-semibold ${pass ? "text-[#6EE7B7]" : "text-[#FCD34D]"}`}>
                    {pass ? `Lulus ≥ ${data.scores.passing[k]}` : `Kurang dari ${data.scores.passing[k]}`}
                  </span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <ScoreBars scores={data.scores} />

      {/* Posisi di papan peringkat */}
      {lb && (
        <Card className="rounded-xl border border-border bg-card p-4 ring-0">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-0">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-accent text-primary">
                <Trophy className="size-5" aria-hidden />
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-muted-foreground">Posisi kamu di papan peringkat</span>
                <span className="text-sm text-foreground">
                  Peringkat{" "}
                  <span className="num text-lg font-bold text-primary">#{lb.viewerRank}</span> dari{" "}
                  <span className="num font-semibold">{lb.total}</span> peserta
                  {lb.viewerPercentile !== null && (
                    <>
                      {" "}
                      · di atas <span className="num font-semibold">{lb.viewerPercentile}%</span> peserta
                    </>
                  )}
                </span>
              </div>
            </div>
            <Link
              href={`/app/tryout/${lb.examId}/leaderboard`}
              className={buttonVariants({ variant: "outline", size: "sm", className: "h-9 gap-2 bg-card" })}
            >
              <Trophy className="size-3.5" aria-hidden />
              Lihat Papan Peringkat
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Ringkasan Durasi per Sub-Materi dari Telemetri Sesi Ini */}
      {timeByCategory.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="rounded-xl border border-border bg-card p-5 lg:col-span-7">
            <CardContent className="flex flex-col gap-4 p-0">
              <div className="flex items-center gap-2">
                <Clock className="size-4 text-primary" aria-hidden />
                <h2 className="text-sm font-semibold text-foreground">Durasi Rata-Rata per Kategori (Sesi Ini)</h2>
              </div>
              <div className="flex flex-col gap-3">
                {timeByCategory.map((c) => {
                  const isSlow = c.avgSec > 54;
                  const pct = Math.min(100, Math.round((c.avgSec / 120) * 100));
                  return (
                    <div key={`${c.subtes}-${c.category}`} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-foreground">
                          {c.subtes} · {c.category}
                        </span>
                        <span className={`num font-semibold ${isSlow ? "text-warn" : "text-ok"}`}>
                          {c.avgSec}d/soal · Akurasi {c.accPct}%
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className={`h-full rounded-full ${isSlow ? "bg-[#F59E0B]" : "bg-[#10B981]"}`}
                          style={{ width: `${Math.max(10, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-xl border border-[#BFDBFE] bg-accent-tint p-5 lg:col-span-5">
            <CardContent className="flex h-full flex-col justify-between gap-3 p-0">
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#1E3A8A]">
                  <Sparkles className="size-4 text-primary" aria-hidden />
                  Ringkasan Waktu Pengerjaan
                </div>
                <p className="text-xs leading-relaxed text-foreground">
                  {slowest && slowest.avgSec > 54
                    ? `Sub-materi paling menyita waktu Anda adalah ${slowest.subtes} (${slowest.category}) dengan rata-rata ${slowest.avgSec} detik/soal (akurasi ${slowest.accPct}%).`
                    : "Distribusi waktu Anda di sesi ini cukup merata dan terkendali di seluruh kategori."}
                </p>
              </div>
              <Link
                href="/app/analysis"
                className={buttonVariants({ size: "sm", className: "h-9 w-fit gap-1.5" })}
              >
                Lihat Rekomendasi AI Lengkap
              </Link>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Pembahasan Soal */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <h2 className="text-lg font-semibold text-foreground">Pembahasan Soal</h2>
        <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
          <TabsList>
            <TabsTrigger value="all">Semua ({data.perQuestion.length})</TabsTrigger>
            <TabsTrigger value="wrong">Salah ({wrongCount})</TabsTrigger>
            <TabsTrigger value="slow">Lambat &gt;60d ({slowCount})</TabsTrigger>
            <TabsTrigger value="doubt">Ragu ({doubtCount})</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="flex flex-col gap-4">
        {filtered.map((q) => (
          <Card key={q.order} className="rounded-xl border border-border bg-card">
            <CardHeader className="gap-2 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className={`${SUBTES_BG[q.subtes] ?? "bg-secondary"} text-white`}>
                    #{q.order} · {q.subtes}
                  </Badge>
                  <Badge variant="secondary">{q.category}</Badge>
                  {q.subtes === "TKP" ? (
                    <Badge
                      variant="secondary"
                      className={
                        q.earnedScore === q.maxScore
                          ? "bg-ok-soft text-ok"
                          : q.earnedScore > 0
                            ? "bg-warn-soft text-warn"
                            : "bg-danger-soft text-danger"
                      }
                    >
                      Skor {q.earnedScore}/{q.maxScore}
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className={q.correct ? "bg-ok-soft text-ok" : "bg-danger-soft text-danger"}>
                      {q.correct ? <Check className="size-3" aria-hidden /> : <X className="size-3" aria-hidden />}
                      {q.correct ? "Benar" : "Salah"}
                    </Badge>
                  )}
                </div>

                <span className="num rounded-full bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground">
                  Waktu: {fmt(q.durationMs)} · Ganti {q.changeCount}×
                </span>
              </div>
            </CardHeader>

            <CardContent className="flex flex-col gap-3">
              <Markdown content={q.contentMd} images={q.images} />
              {q.figural && (() => {
                const g = parseGambar(q.figural);
                return g ? <FiguralSoal data={g} /> : null;
              })()}

              <div className="flex flex-col gap-1.5 text-sm">
                {q.options.map((o) => {
                  const own = o.key === q.yourChoice;
                  const key = o.key === q.answerKey;
                  const fig = q.figural ? parseGambar(q.figural) : null;
                  return (
                    <div
                      key={o.key}
                      className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 ${
                        own && key
                          ? "border-ok bg-ok-soft/40"
                          : own
                            ? "border-primary/40 bg-accent-tint"
                            : key
                              ? "border-ok bg-ok-soft/30"
                              : "border-border bg-card"
                      }`}
                    >
                      <span className="text-xs font-semibold text-muted-foreground">{o.key}.</span>
                      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                        {fig && fig.opsi[o.key] ? (
                          <FiguralBox shape={fig.opsi[o.key]} size={84} />
                        ) : (
                          <>
                            {o.text && <span>{o.text}</span>}
                            {o.image && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={`/api/media/questions/${o.image}`}
                                alt={`Gambar pilihan ${o.key}`}
                                className="max-h-24 w-auto max-w-full self-start rounded-md border border-border bg-card object-contain"
                              />
                            )}
                          </>
                        )}
                      </span>
                      {own && (
                        <Badge variant="secondary" className="bg-accent text-[#1D4ED8]">
                          Jawabanmu
                        </Badge>
                      )}
                      {data.features.answerKey && key && (
                        <Badge variant="secondary" className="bg-ok-soft text-ok">
                          Kunci
                        </Badge>
                      )}
                    </div>
                  );
                })}
              </div>

              {data.features.discussion && q.discussionMd ? (
                <div className="rounded-xl border border-border bg-background p-4 text-sm">
                  <div className="mb-1 text-xs font-semibold text-foreground uppercase">Pembahasan</div>
                  <Markdown content={q.discussionMd} />
                </div>
              ) : data.features.discussion ? null : (
                <Alert>
                  <AlertDescription>Pembahasan lengkap tersedia di paket Basic &amp; Pro.</AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        ))}

        {filtered.length === 0 && (
          <Card className="rounded-xl border border-border bg-card">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Tidak ada soal pada filter ini.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
