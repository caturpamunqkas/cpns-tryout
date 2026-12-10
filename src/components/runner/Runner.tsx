"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, Circle } from "lucide-react";
import Markdown from "../Markdown";
import { runnerReducer, initialState } from "./reducer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";

interface Question {
  id: number;
  order: number;
  subtes: string;
  contentMd: string;
  images: string[];
  options: { key: string; text: string }[];
  finalChoice: string | null;
  changeCount: number;
}

interface StateResponse {
  attemptId: number;
  status: string;
  finished: boolean;
  activeSubtes: string | null;
  deadlineMs: number | null;
  serverNow: number;
  subtesState: { subtes: string; status: string }[];
  questions: Question[];
}

const SUBTES_LABEL: Record<string, string> = { TWK: "TWK", TIU: "TIU", TKP: "TKP" };

/** Badge identitas subtes — warna solid per subtes, teks putih */
function SubtesBadge({ subtes }: { subtes: string | null }) {
  if (!subtes) return <Badge variant="secondary">—</Badge>;
  const cls = subtes === "TWK" ? "bg-twk" : subtes === "TIU" ? "bg-tiu" : subtes === "TKP" ? "bg-tkp" : "bg-secondary text-secondary-foreground";
  return <Badge className={`${cls} text-primary-foreground ring-0`}>{SUBTES_LABEL[subtes] ?? subtes}</Badge>;
}

export default function Runner({ attemptId }: { attemptId: number }) {
  const router = useRouter();
  const [state, setState] = useState<StateResponse | null>(null);
  const [runner, dispatch] = useReducer(runnerReducer, initialState());
  const [now, setNow] = useState(Date.now());
  const [confirmingNext, setConfirmingNext] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastViewRef = useRef<{ id: number; at: number } | null>(null);
  const advancingRef = useRef(false);
  const lastDeadlineRef = useRef<number | null>(null);

  async function loadState() {
    const res = await fetch(`/api/attempts/${attemptId}/state`);
    if (!res.ok) {
      if (res.status === 404) router.push("/app");
      else setError("Gagal memuat tryout");
      return null;
    }
    return (await res.json()) as StateResponse;
  }

  useEffect(() => {
    (async () => {
      const data = await loadState();
      if (!data) return;
      setState(data);
      const firstActive = data.questions.find((q) => q.subtes === data.activeSubtes);
      dispatch({ type: "GOTO", order: firstActive ? firstActive.order : 1 });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attemptId, router]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const t = setInterval(async () => {
      const data = await loadState();
      if (!data) return;
      setState(data);
      if (data.finished) router.replace(`/app/attempt/${attemptId}/result`);
    }, 15000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attemptId, router]);

  useEffect(() => {
    if (!state) return;
    const q = state.questions.find((x) => x.order === runner.currentOrder);
    if (q) lastViewRef.current = { id: q.id, at: Date.now() };
    return () => {
      if (lastViewRef.current) {
        dispatch({ type: "TICK", activeId: lastViewRef.current.id, deltaMs: Date.now() - lastViewRef.current.at });
      }
    };
  }, [runner.currentOrder, state]);

  // Turunan waktu — dihitung sebelum guard agar semua hook tetap di atas
  const deadlineMs = state?.deadlineMs ?? null;
  const timeUpNow = deadlineMs !== null && now >= deadlineMs;

  // Auto-advance saat waktu habis (sekali per deadline) — HOOK, wajib sebelum early return
  useEffect(() => {
    if (!state || state.finished || !timeUpNow) return;
    if (lastDeadlineRef.current === state.deadlineMs) return;
    lastDeadlineRef.current = state.deadlineMs;
    advance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeUpNow]);

  if (!state) return <div className="p-8 text-sm text-muted-foreground">Memuat…</div>;

  const deadline = state.deadlineMs;
  const remaining = deadline ? Math.max(0, deadline - now) : 0;
  const mm = Math.floor(remaining / 60000);
  const ss = Math.floor((remaining % 60000) / 1000);
  const timeUp = timeUpNow;

  const activeQuestions = state.questions.filter((q) => q.subtes === state.activeSubtes);
  const current = activeQuestions.find((q) => q.order === runner.currentOrder) ?? activeQuestions[0];
  const answeredCount = Object.values(runner.answers).filter((a) => a !== null && a !== undefined).length;
  const answeredPct = activeQuestions.length > 0 ? (answeredCount / activeQuestions.length) * 100 : 0;

  async function choose(choice: string) {
    if (!current || busy) return;
    const prev = runner.answers[current.id] ?? null;
    dispatch({ type: "ANSWER", id: current.id, choice, prevChoice: prev });
    setBusy(true);
    const duration = runner.viewDuration[current.id] ?? 0;
    await fetch(`/api/attempts/${attemptId}/answer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ attemptQuestionId: current.id, choice, durationMs: duration }),
    });
    setBusy(false);
  }

  async function advance() {
    if (!state || advancingRef.current) return;
    advancingRef.current = true;
    try {
      const next = state.subtesState.find((s) => s.status === "LOCKED");
      if (!next) {
        setBusy(true);
        const res = await fetch(`/api/attempts/${attemptId}/finish`, { method: "POST" });
        if (res.ok) router.push(`/app/attempt/${attemptId}/result`);
        else setError("Gagal menyelesaikan tryout");
        return;
      }
      setBusy(true);
      const res = await fetch(`/api/attempts/${attemptId}/enter`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subtes: next.subtes }),
      });
      if (res.ok) {
        setConfirmingNext(false);
        const fresh = await loadState();
        if (fresh) {
          setState(fresh);
          const first = fresh.questions.find((q) => q.subtes === fresh.activeSubtes);
          dispatch({ type: "SUBTES_DONE", firstOrder: first ? first.order : 1 });
        }
      } else {
        setError((await res.json()).error ?? "Tidak bisa lanjut");
      }
    } finally {
      setBusy(false);
      setNow(Date.now());
      advancingRef.current = false;
    }
  }

  if (state.finished) {
    router.replace(`/app/attempt/${attemptId}/result`);
    return null;
  }

  if (!current) return <div className="p-8 text-sm text-muted-foreground">Memuat soal…</div>;

  return (
    <div className="flex flex-1 flex-col max-w-5xl mx-auto w-full">
      {/* Header timer — timer adalah focal: display 28/600 tabular */}
      <div className="flex items-center justify-between gap-3 flex-wrap border-b border-border/70 px-4 sm:px-5 py-3 bg-card">
        <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap min-w-0">
          <SubtesBadge subtes={state.activeSubtes} />
          <span className="text-sm text-muted-foreground whitespace-nowrap">
            Terjawab <span className="num font-semibold text-foreground">{answeredCount}</span>/{activeQuestions.length}
          </span>
          <Progress value={answeredPct} className="w-20 sm:w-24" />
        </div>
        <div
          className={`num text-[24px] sm:text-[28px] font-semibold leading-none tracking-tight ${timeUp ? "text-destructive" : "text-foreground"}`}
          role="timer"
          aria-live="off"
        >
          {String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}
        </div>
      </div>

      <div className="flex flex-1 flex-col lg:flex-row gap-4 p-3 sm:p-4">
        {/* Navigasi nomor soal */}
        <aside className="shrink-0 lg:w-56">
          <Card size="sm">
            <CardContent className="flex flex-col gap-3">
              <div className="text-xs font-medium text-muted-foreground">Navigasi Soal</div>
              <div className="grid grid-cols-6 sm:grid-cols-8 lg:grid-cols-5 gap-1.5">
                {activeQuestions.map((q) => {
                  const isCurrent = q.order === runner.currentOrder;
                  const isAnswered = Boolean(runner.answers[q.id]);
                  return (
                    <Button
                      key={q.id}
                      onClick={() => dispatch({ type: "GOTO", order: q.order })}
                      variant={isCurrent ? "default" : isAnswered ? "secondary" : "outline"}
                      size="sm"
                      className="num h-8 w-full px-0"
                      aria-current={isCurrent ? "true" : undefined}
                    >
                      {q.order}
                    </Button>
                  );
                })}
              </div>
              <div className="flex flex-col gap-1.5 text-[11px] text-muted-foreground leading-4">
                <span className="flex items-center gap-1.5">
                  <CircleCheck className="size-3.5 text-primary" aria-hidden /> Terjawab
                </span>
                <span className="flex items-center gap-1.5">
                  <Circle className="size-3.5" aria-hidden /> Belum dijawab
                </span>
                <span>Soal {state.activeSubtes} terkunci berurutan — setelah lanjut tidak bisa kembali.</span>
              </div>
            </CardContent>
          </Card>
        </aside>

        {/* Kartu soal */}
        <Card className="flex-1">
          <CardContent className="flex flex-col">
            <div className="text-xs text-muted-foreground mb-1 num">
              Soal {current.order} · <span className="font-semibold text-foreground">{current.subtes}</span>
            </div>
            <Markdown content={current.contentMd} images={current.images} />

            <div className="mt-5 flex flex-col gap-2">
              {current.options.map((o) => {
                const selected = runner.answers[current.id] === o.key;
                return (
                  <button
                    key={o.key}
                    onClick={() => choose(o.key)}
                    disabled={busy || timeUp}
                    className={`flex items-center gap-3 rounded-md border px-4 py-3 text-left text-sm transition-colors disabled:opacity-60 ${
                      selected
                        ? "border-primary bg-accent text-foreground"
                        : "border-border bg-card hover:bg-secondary"
                    }`}
                  >
                    <span
                      className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                        selected ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      {o.key}
                    </span>
                    <span>{o.text}</span>
                  </button>
                );
              })}
            </div>

            {timeUp && (
              <Alert variant="destructive" className="mt-4">
                <AlertDescription>Waktu subtes habis.</AlertDescription>
              </Alert>
            )}
            {error && (
              <Alert variant="destructive" className="mt-4">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Footer aksi */}
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-3 sm:px-4 pb-4">
        {!confirmingNext ? (
          <Button onClick={() => setConfirmingNext(true)} disabled={busy} className="h-10 px-5 w-full sm:w-auto">
            Selesai & Lanjut
          </Button>
        ) : (
          <>
            <Button variant="outline" onClick={() => setConfirmingNext(false)} className="h-10 px-4 w-full sm:w-auto">
              Kembali
            </Button>
            <Button variant="destructive" onClick={advance} disabled={busy} className="h-10 px-5 w-full sm:w-auto">
              Ya, lanjut — tidak bisa kembali
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
