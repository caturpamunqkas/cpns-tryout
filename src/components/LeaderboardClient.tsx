"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Play, Trophy } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { LeaderboardResult, LeaderboardRow } from "@/lib/leaderboard";
import Podium from "@/components/Podium";

function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "—";
  const totalSec = Math.round(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}j ${mm}m` : `${m}m ${ss}s`;
}

function Row({ r }: { r: LeaderboardRow }) {
  return (
    <TableRow className={cn(r.isMe && "bg-accent hover:bg-accent")}>
      <TableCell className="w-14">
        <span className="flex items-center gap-1.5">
          {r.rank <= 3 && (
            <Trophy
              className={cn(
                "size-3.5 shrink-0",
                r.rank === 1 ? "text-[#C89A2B]" : r.rank === 2 ? "text-[#7C8BA1]" : "text-[#B87333]"
              )}
              aria-hidden
            />
          )}
          <span className="num text-sm font-semibold text-foreground">#{r.rank}</span>
        </span>
      </TableCell>
      <TableCell className="text-sm font-medium text-foreground">
        <span className="flex items-center gap-1.5">
          {r.name}
          {r.isMe && (
            <Badge variant="secondary" className="border-0 bg-[#0F172A] text-[10px] font-semibold text-white">
              Kamu
            </Badge>
          )}
        </span>
      </TableCell>
      <TableCell className="num text-sm font-semibold text-primary">{r.cumulative}</TableCell>
      <TableCell className="num text-sm text-foreground">{r.twk}</TableCell>
      <TableCell className="num text-sm text-foreground">{r.tiu}</TableCell>
      <TableCell className="num text-sm text-foreground">{r.tkp}</TableCell>
      <TableCell className="num text-xs text-muted-foreground">{formatDuration(r.durationMs)}</TableCell>
      <TableCell>
        {r.passedAll ? (
          <Badge variant="secondary" className="border-0 bg-ok-soft text-[11px] font-semibold text-ok">
            Lulus
          </Badge>
        ) : (
          <Badge variant="secondary" className="border-0 bg-secondary text-[11px] font-medium text-muted-foreground">
            Belum
          </Badge>
        )}
      </TableCell>
    </TableRow>
  );
}

export default function LeaderboardClient({ examId, examTitle }: { examId: number; examTitle: string }) {
  const [data, setData] = useState<LeaderboardResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`/api/exams/${examId}/leaderboard`);
        if (!res.ok) {
          if (alive) setError((await res.json().catch(() => null))?.error ?? "Gagal memuat papan peringkat");
          return;
        }
        const d = (await res.json()) as LeaderboardResult;
        if (alive) setData(d);
      } catch {
        if (alive) setError("Gagal memuat papan peringkat");
      }
    })();
    return () => {
      alive = false;
    };
  }, [examId]);

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-5xl flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          <span className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-primary uppercase">
            <Trophy className="size-3.5" aria-hidden />
            Papan Peringkat
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{examTitle}</h1>
          <p className="max-w-[60ch] text-sm text-muted-foreground">
            Peringkat dihitung dari nilai kumulatif tertinggi tiap peserta (maks 550). Ambang lulus TWK 65 · TIU 80 ·
            TKP 166.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link href="/app" className={buttonVariants({ variant: "outline", size: "sm", className: "h-9 gap-2 bg-card" })}>
            <ArrowLeft className="size-4" aria-hidden />
            Kembali
          </Link>
          <Link href={`/app/attempt/new?examId=${examId}`} className={buttonVariants({ size: "sm", className: "h-9 gap-2" })}>
            <Play className="size-4" aria-hidden />
            Mulai Tryout
          </Link>
        </div>
      </div>

      {error ? (
        <Card className="rounded-xl border border-border bg-card p-6 ring-0">
          <CardContent className="p-0 text-sm text-muted-foreground">{error}</CardContent>
        </Card>
      ) : !data ? (
        <Card className="rounded-xl border border-border bg-card p-6 ring-0">
          <CardContent className="p-0 text-sm text-muted-foreground">Memuat papan peringkat…</CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: "Peserta", value: data.total },
              { label: "Rata-rata", value: data.stats.avg },
              { label: "Median", value: data.stats.median },
              { label: "Tertinggi", value: data.stats.max },
            ].map((s) => (
              <Card key={s.label} className="gap-0 rounded-xl border border-border bg-card px-4 py-3.5 ring-0 sm:px-5">
                <CardContent className="flex flex-col gap-1 p-0">
                  <span className="text-xs font-medium text-muted-foreground">{s.label}</span>
                  <span className="num text-2xl font-bold tracking-tight text-foreground">{s.value}</span>
                </CardContent>
              </Card>
            ))}
          </div>

          {data.total > 0 && (
            <Card className="rounded-xl border border-border bg-card p-5 ring-0">
              <CardContent className="flex flex-col gap-3 p-0 sm:flex-row sm:items-center sm:justify-between">
                {data.viewerRank !== null ? (
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-medium text-muted-foreground">Posisi kamu</span>
                    <span className="text-sm text-foreground">
                      Peringkat{" "}
                      <span className="num text-lg font-bold text-primary">#{data.viewerRank}</span> dari{" "}
                      <span className="num font-semibold">{data.total}</span> peserta
                      {data.viewerPercentile !== null && (
                        <>
                          {" "}
                          · di atas <span className="num font-semibold">{data.viewerPercentile}%</span> peserta
                        </>
                      )}
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-medium text-muted-foreground">Posisi kamu</span>
                    <span className="text-sm text-muted-foreground">
                      Kamu belum menyelesaikan tryout ini — kerjakan untuk melihat posisimu di papan.
                    </span>
                  </div>
                )}
                <div className="flex flex-col items-start gap-1 text-xs text-muted-foreground sm:items-end">
                  <span>
                    <span className="num font-semibold text-foreground">{data.stats.passCount}</span> dari{" "}
                    <span className="num font-semibold text-foreground">{data.total}</span> peserta lulus ambang (
                    <span className="num">{data.stats.passPercent}%</span>)
                  </span>
                </div>
              </CardContent>
            </Card>
          )}

          {data.total > 0 && (
            <Podium
              entries={data.rows
                .filter((r) => r.rank <= 3)
                .map((r) => ({ rank: r.rank, name: r.name, cumulative: r.cumulative }))}
            />
          )}

          <Card className="rounded-xl border border-border bg-card p-0 ring-0">
            <CardContent className="p-0">
              {data.total === 0 ? (
                <div className="px-6 py-12 text-center text-sm text-muted-foreground">
                  Belum ada peserta yang menyelesaikan tryout ini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-12">#</TableHead>
                        <TableHead>Peserta</TableHead>
                        <TableHead>Kumulatif</TableHead>
                        <TableHead>TWK</TableHead>
                        <TableHead>TIU</TableHead>
                        <TableHead>TKP</TableHead>
                        <TableHead>Durasi</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.rows.map((r) => (
                        <Row key={r.rank} r={r} />
                      ))}
                      {data.me && (
                        <>
                          <TableRow>
                            <TableCell colSpan={8} className="py-1 text-center text-xs text-muted-foreground">
                              ⋯
                            </TableCell>
                          </TableRow>
                          <Row r={data.me} />
                        </>
                      )}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
