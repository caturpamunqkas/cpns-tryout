"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Markdown from "../Markdown";
import { runnerReducer, initialState, type RunnerState } from "./reducer";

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

  // Timer tick tiap detik
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Heartbeat 15s: re-poll state agar lazy-timeout server tersinkron & tidak soft-lock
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

  // Akumulasi durasi view per soal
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

  if (!state) return <div className="p-8 text-sm" style={{ color: "var(--muted)" }}>Memuat…</div>;

  const deadline = state.deadlineMs;
  const remaining = deadline ? Math.max(0, deadline - now) : 0;
  const mm = Math.floor(remaining / 60000);
  const ss = Math.floor((remaining % 60000) / 1000);
  const timeUp = deadline !== null && now >= deadline;

  const activeQuestions = state.questions.filter((q) => q.subtes === state.activeSubtes);
  const current = activeQuestions.find((q) => q.order === runner.currentOrder) ?? activeQuestions[0];
  const answeredCount = Object.values(runner.answers).filter((a) => a !== null && a !== undefined).length;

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

  // Lanjut ke subtes LOCKED pertama, atau finish jika semua selesai.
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

  // Auto-advance saat waktu habis (sekali per deadline)
  useEffect(() => {
    if (!state || state.finished || !timeUp) return;
    if (lastDeadlineRef.current === state.deadlineMs) return;
    lastDeadlineRef.current = state.deadlineMs;
    advance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeUp]);

  if (state.finished) {
    router.replace(`/app/attempt/${attemptId}/result`);
    return null;
  }

  if (!current) {
    return <div className="p-8 text-sm" style={{ color: "var(--muted)" }}>Memuat soal…</div>;
  }

  return (
    <div className="flex-1 flex flex-col" style={{ maxWidth: 960, margin: "0 auto", width: "100%" }}>
      {/* Header timer — timer adalah focal: display 28/600, warna subtes */}
      <div className="card flex items-center justify-between" style={{ borderTopLeftRadius: 0, borderTopRightRadius: 0 }}>
        <div className="flex items-center gap-3">
          <span className={`badge ${state.activeSubtes === "TWK" ? "badge-twk" : state.activeSubtes === "TIU" ? "badge-tiu" : state.activeSubtes === "TKP" ? "badge-tkp" : "badge-neutral"}`}>
            {SUBTES_LABEL[state.activeSubtes ?? ""] ?? "—"}
          </span>
          <span className="text-sm" style={{ color: "var(--text-2)" }}>
            Terjawab <span className="num font-semibold">{answeredCount}</span>/{activeQuestions.length}
          </span>
        </div>
        <div
          className="num"
          style={{
            fontSize: 28,
            fontWeight: 600,
            letterSpacing: "-0.01em",
            color: timeUp ? "var(--danger)" : "var(--text)",
          }}
        >
          {String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}
        </div>
      </div>

      <div className="flex-1 flex flex-col lg:flex-row gap-4 p-4">
        {/* Navigasi nomor soal — hanya subtes aktif */}
        <aside className="card flex-shrink-0 lg:w-56">
          <div className="text-xs font-medium mb-2" style={{ color: "var(--muted)" }}>Navigasi Soal</div>
          <div className="grid grid-cols-8 lg:grid-cols-5 gap-1.5">
            {activeQuestions.map((q) => (
              <button
                key={q.id}
                onClick={() => dispatch({ type: "GOTO", order: q.order })}
                className="h-8 rounded text-xs font-medium num"
                style={{
                  background: q.order === runner.currentOrder ? "var(--accent)" : runner.answers[q.id] ? "var(--accent-tint)" : "var(--surface-raised)",
                  color: q.order === runner.currentOrder ? "#fff" : runner.answers[q.id] ? "var(--accent)" : "var(--muted)",
                  border: "1px solid var(--border)",
                }}
              >
                {q.order}
              </button>
            ))}
          </div>
          <div className="mt-3 text-[11px] leading-5" style={{ color: "var(--muted)" }}>
            <div>▣ Terjawab</div>
            <div>▢ Belum dijawab</div>
            <div>Soal {state.activeSubtes} terkunci berurutan — setelah lanjut tidak bisa kembali.</div>
          </div>
        </aside>

        {/* Kartu soal */}
        <div className="card flex-1">
          <div className="text-xs mb-1" style={{ color: "var(--muted)" }}>
            Soal {current.order} ·{" "}
            <span
              className="font-semibold"
              style={{ color: current.subtes === "TWK" ? "var(--twk)" : current.subtes === "TIU" ? "var(--tiu)" : "var(--tkp)" }}
            >
              {current.subtes}
            </span>
          </div>
          <Markdown content={current.contentMd} images={current.images} />
          <div className="mt-5 flex flex-col gap-2">
            {current.options.map((o) => {
              const selected = runner.answers[current.id] === o.key;
              const subtesColor = current.subtes === "TWK" ? "var(--twk)" : current.subtes === "TIU" ? "var(--tiu)" : "var(--tkp)";
              return (
                <button
                  key={o.key}
                  onClick={() => choose(o.key)}
                  disabled={busy || timeUp}
                  className="flex items-center gap-3 px-4 py-3 text-left text-sm transition-colors disabled:opacity-60"
                  style={{
                    background: selected ? "var(--accent-tint)" : "var(--surface)",
                    border: `1px solid ${selected ? subtesColor : "var(--border)"}`,
                    borderRadius: "var(--radius-control)",
                    transitionProperty: "background-color, border-color",
                    transitionDuration: "var(--dur-fast)",
                    transitionTimingFunction: "var(--ease-out)",
                  }}
                >
                  <span
                    className="flex items-center justify-center h-6 w-6 rounded-full text-xs font-semibold flex-shrink-0"
                    style={{
                      background: selected ? subtesColor : "var(--surface-raised)",
                      color: selected ? "#fff" : "var(--text-2)",
                      transition: "background var(--dur-fast) var(--ease-out)",
                    }}
                  >
                    {o.key}
                  </span>
                  <span>{o.text}</span>
                </button>
              );
            })}
          </div>
          {timeUp && <div className="mt-4 badge badge-danger">Waktu subtes habis</div>}
          {error && <div className="mt-4 badge badge-danger">{error}</div>}
        </div>
      </div>

      {/* Footer aksi */}
      <div className="p-4 flex justify-end">
        {!confirmingNext ? (
          <button
            onClick={() => setConfirmingNext(true)}
            disabled={busy}
            className="btn btn-primary h-10 px-5"
          >
            Selesai & Lanjut
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button onClick={() => setConfirmingNext(false)} className="btn btn-secondary h-10 px-4">Kembali</button>
            <button onClick={advance} disabled={busy} className="btn btn-danger h-10 px-5">Ya, lanjut — tidak bisa kembali</button>
          </div>
        )}
      </div>
    </div>
  );
}
