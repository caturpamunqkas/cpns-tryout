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

  useEffect(() => {
    (async () => {
      const res = await fetch(`/api/attempts/${attemptId}/state`);
      if (!res.ok) {
        if (res.status === 404) router.push("/app");
        else setError("Gagal memuat tryout");
        return;
      }
      const data: StateResponse = await res.json();
      setState(data);
      const firstActive = data.questions.find((q) => q.subtes === data.activeSubtes);
      dispatch({ type: "GOTO", order: firstActive ? firstActive.order : 1 });
    })();
  }, [attemptId, router]);

  // Timer tick tiap detik
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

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

  const current = state.questions.find((q) => q.order === runner.currentOrder) ?? state.questions[0];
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
      body: JSON.stringify({ attemptQuestionId: current.id, choice, durationMs: duration, changedFrom: prev ?? undefined }),
    });
    setBusy(false);
  }

  async function nextSubtes() {
    if (!state) return;
    const idx = state.subtesState.findIndex((s) => s.subtes === state.activeSubtes);
    const next = state.subtesState[idx + 1];
    if (!next) {
      // subtes terakhir -> finish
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
    setBusy(false);
    if (res.ok) {
      const first = state.questions.find((q) => q.subtes === next.subtes);
      dispatch({ type: "SUBTES_DONE", firstOrder: first ? first.order : 1 });
      setConfirmingNext(false);
      // refresh state
      const r2 = await fetch(`/api/attempts/${attemptId}/state`);
      setState(await r2.json());
      setNow(Date.now());
    } else {
      setError((await res.json()).error ?? "Tidak bisa lanjut");
    }
  }

  if (state.finished) {
    router.replace(`/app/attempt/${attemptId}/result`);
    return null;
  }

  return (
    <div className="flex-1 flex flex-col" style={{ maxWidth: 960, margin: "0 auto", width: "100%" }}>
      {/* Header timer */}
      <div className="card flex items-center justify-between" style={{ borderTopLeftRadius: 0, borderTopRightRadius: 0 }}>
        <div className="flex items-center gap-3">
          <span className="badge badge-accent">{SUBTES_LABEL[state.activeSubtes ?? ""] ?? "—"}</span>
          <span className="text-sm" style={{ color: "var(--muted)" }}>
            Terjawab {answeredCount}/{state.questions.filter((q) => q.subtes === state.activeSubtes).length}
          </span>
        </div>
        <div className="num text-lg font-semibold" style={{ color: timeUp ? "var(--danger)" : "var(--text)" }}>
          {String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}
        </div>
      </div>

      <div className="flex-1 flex flex-col lg:flex-row gap-4 p-4">
        {/* Navigasi nomor soal */}
        <aside className="card flex-shrink-0 lg:w-56">
          <div className="text-xs font-medium mb-2" style={{ color: "var(--muted)" }}>Navigasi Soal</div>
          <div className="grid grid-cols-8 lg:grid-cols-5 gap-1.5">
            {state.questions.map((q) => (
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
            Soal {current.order} · {current.subtes}
          </div>
          <Markdown content={current.contentMd} images={current.images} />
          <div className="mt-5 flex flex-col gap-2">
            {current.options.map((o) => (
              <button
                key={o.key}
                onClick={() => choose(o.key)}
                disabled={busy || timeUp}
                className="flex items-center gap-3 rounded px-4 py-3 text-left text-sm transition-colors disabled:opacity-60"
                style={{
                  background: runner.answers[current.id] === o.key ? "var(--accent-tint)" : "transparent",
                  border: `1px solid ${runner.answers[current.id] === o.key ? "var(--accent)" : "var(--border)"}`,
                }}
              >
                <span
                  className="flex items-center justify-center h-6 w-6 rounded-full text-xs font-semibold flex-shrink-0"
                  style={{ background: runner.answers[current.id] === o.key ? "var(--accent)" : "var(--surface-raised)", color: runner.answers[current.id] === o.key ? "#fff" : "var(--muted)" }}
                >
                  {o.key}
                </span>
                <span>{o.text}</span>
              </button>
            ))}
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
            disabled={timeUp && state.subtesState.find((s) => s.subtes === state.activeSubtes)?.status === "ACTIVE"}
            className="h-10 rounded px-5 text-sm font-medium text-white"
            style={{ background: "var(--accent)" }}
          >
            Selesai & Lanjut
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button onClick={() => setConfirmingNext(false)} className="h-10 rounded px-4 text-sm" style={{ border: "1px solid var(--border)" }}>
              Kembali
            </button>
            <button onClick={nextSubtes} disabled={busy} className="h-10 rounded px-5 text-sm font-medium text-white disabled:opacity-50" style={{ background: "var(--danger)" }}>
              Ya, lanjut — tidak bisa kembali
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
