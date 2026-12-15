"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw, Sparkles, TrendingUp, Lock } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface Analysis {
  overview: string;
  categories: { name: string; level: string; note: string }[];
  recommendations: string[];
  trend?: string;
}

const LEVEL_BADGE: Record<string, string> = {
  kuat: "bg-ok-soft text-ok",
  sedang: "bg-warn-soft text-warn",
  lemah: "bg-danger-soft text-danger",
};

export default function AnalysisClient() {
  const [data, setData] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [loading, setLoading] = useState(true);

  async function load(regenerate = false) {
    setLoading(true);
    setError(null);
    setLocked(false);
    // Regenerasi memakai POST (bypass cache 30 menit + kena limit 3×/10 menit)
    const res = await fetch("/api/me/analysis", regenerate ? { method: "POST" } : undefined);
    if (res.status === 403) {
      // Jangan redirect (bikin loop) — tampilkan status terkunci dengan penjelasan.
      setLocked(true);
      setLoading(false);
      return;
    }
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setError(body?.error ?? "Gagal memuat analisis");
      setLoading(false);
      return;
    }
    setData(await res.json());
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/me/analysis").then(async (res) => {
      if (!active) return;
      if (res.status === 403) {
        setLocked(true);
        setLoading(false);
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setError(body?.error ?? "Gagal memuat analisis");
        setLoading(false);
        return;
      }
      setData(await res.json());
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-foreground">AI Analisis &amp; Saran Belajar</h1>
          <p className="text-sm text-muted-foreground">
            Evaluasi otomatis berdasarkan akurasi jawaban dan durasi pengerjaan per kategori.
          </p>
        </div>
        <Button variant="outline" size="sm" className="h-9 gap-2 bg-card" onClick={() => load(true)} disabled={loading}>
          <RefreshCw className={loading ? "animate-spin" : ""} data-icon="inline-start" aria-hidden />
          Regenerasi Analisis
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {locked && (
        <Card className="rounded-xl border border-[#FECACA] bg-danger-tint p-5">
          <CardContent className="flex flex-col gap-3 p-0 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#FEE2E2] text-danger">
                <Lock className="size-4" aria-hidden />
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold text-[#991B1B]">AI Analisis tersedia di paket Pro</span>
                <span className="text-xs text-[#7F1D1D]">
                  Aktifkan paket Pro (atau tukar voucher Pro) untuk membuka analisis perilaku &amp; saran belajar otomatis.
                </span>
              </div>
            </div>
            <Link href="/app" className={buttonVariants({ variant: "ghost", size: "sm", className: "h-9 shrink-0 bg-card text-foreground" })}>
              Kembali ke Dashboard
            </Link>
          </CardContent>
        </Card>
      )}

      {loading && !data && !locked ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-24 w-full rounded-xl" />
          <div className="grid gap-4 lg:grid-cols-12">
            <Skeleton className="h-64 rounded-xl lg:col-span-7" />
            <Skeleton className="h-64 rounded-xl lg:col-span-5" />
          </div>
        </div>
      ) : data ? (
        <>
          <Card className="rounded-xl border border-border bg-card p-5">
            <CardContent className="p-0 text-sm leading-relaxed text-foreground">
              {data?.overview}
            </CardContent>
          </Card>

          {data?.trend && (
            <Card className="rounded-xl border border-border bg-card p-5">
              <CardContent className="flex flex-col gap-2 p-0">
                <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
                  <TrendingUp className="size-4 text-primary" aria-hidden />
                  Perkembangan Antar Attempt
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">{data.trend}</p>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="flex flex-col gap-3 lg:col-span-7">
              <h2 className="text-base font-semibold text-foreground">Pemetaan Kategori &amp; Kecepatan</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {data?.categories.map((c) => (
                  <Card key={c.name} className="rounded-xl border border-border bg-card p-4">
                    <CardContent className="flex flex-col gap-2 p-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground">{c.name}</span>
                        <Badge variant="secondary" className={LEVEL_BADGE[c.level] ?? "bg-accent text-[#1D4ED8]"}>
                          {c.level}
                        </Badge>
                      </div>
                      <p className="text-xs leading-relaxed text-muted-foreground">{c.note}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5">
              <Card className="rounded-2xl border border-[#BFDBFE] bg-accent-tint p-5">
                <CardContent className="flex flex-col gap-4 p-0">
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-white">
                      <Sparkles className="size-4" aria-hidden />
                    </span>
                    <h2 className="text-base font-semibold text-[#1E3A8A]">Saran AI Terarah</h2>
                  </div>

                  <ul className="flex flex-col gap-2.5">
                    {(data?.recommendations ?? []).map((r, i) => (
                      <li key={i} className="flex items-start gap-3 rounded-xl bg-card p-3.5 text-sm text-foreground shadow-xs">
                        <span className="num flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-[#1D4ED8]">
                          {i + 1}
                        </span>
                        <span className="text-xs leading-relaxed">{r}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
