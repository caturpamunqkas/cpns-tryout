"use client";

import { useEffect, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Flag,
  LayoutGrid,
  Maximize2,
  Moon,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  TriangleAlert,
  X,
} from "lucide-react";
import Markdown from "../Markdown";
import { runnerReducer, initialState } from "./reducer";
import { resolveQuizShortcut } from "./shortcuts";
import {
  formatAwayDuration,
  getFocusServerSnapshot,
  getFocusSnapshot,
  initFocusSession,
  recordTabReturn,
  subscribeFocusStats,
} from "./focus";
import BrandMark from "@/components/BrandMark";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { parseGambar } from "@/lib/figural";
import { FiguralSoal } from "@/components/FiguralSoal";
import { FiguralBox } from "@/components/FiguralBox";

interface Question {
  id: number;
  order: number;
  subtes: string;
  contentMd: string;
  images: string[];
  figural?: string;
  options: { key: string; text: string; image?: string }[];
  finalChoice: string | null;
  changeCount: number;
}

interface StateResponse {
  attemptId: number;
  status: string;
  finished: boolean;
  strictMode?: boolean;
  mode?: "casual" | "ketat" | "resmi";
  activeSubtes: string | null;
  deadlineMs: number | null;
  serverNow: number;
  subtesState: { subtes: string; status: string }[];
  questions: Question[];
}

const STRICT_MAX_STRIKES = 3;

function subscribeFullscreen(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

function getFullscreenSnapshot(): boolean {
  if (typeof document === "undefined") return false;
  return Boolean(document.fullscreenElement);
}

function getFullscreenServerSnapshot(): boolean {
  return false;
}

const QUIZ_THEME_KEY = "cpns-quiz-theme";
const QUIZ_THEME_EVENT = "cpns-quiz-theme-change";

function subscribeQuizTheme(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(QUIZ_THEME_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(QUIZ_THEME_EVENT, onChange);
  };
}

function getQuizThemeSnapshot(): "light" | "night" {
  try {
    return window.localStorage.getItem(QUIZ_THEME_KEY) === "night" ? "night" : "light";
  } catch {
    return "light";
  }
}

function getQuizThemeServerSnapshot(): "light" | "night" {
  return "light";
}

function setStoredQuizTheme(next: "light" | "night") {
  try {
    window.localStorage.setItem(QUIZ_THEME_KEY, next);
  } catch {
    // Abaikan jika storage diblokir
  }
  window.dispatchEvent(new Event(QUIZ_THEME_EVENT));
}

function fmtMMSS(ms: number) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function Runner({ attemptId }: { attemptId: number }) {
  const router = useRouter();
  const [state, setState] = useState<StateResponse | null>(null);
  const [runner, dispatch] = useReducer(runnerReducer, initialState());
  const [now, setNow] = useState(() => Date.now());
  const [flagged, setFlagged] = useState<Record<number, boolean>>({});
  const [gridOpen, setGridOpen] = useState(false);
  const [confirmingNext, setConfirmingNext] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [focusNotice, setFocusNotice] = useState<{ count: number; awayMs: number } | null>(null);
  const [strictWarning, setStrictWarning] = useState<{
    count: number;
    reason: "tab" | "fullscreen";
    awayMs: number;
  } | null>(null);
  const [strictAutoSubmitting, setStrictAutoSubmitting] = useState(false);
  const [fullscreenSkipped, setFullscreenSkipped] = useState(false);
  const [copyBlockedNotice, setCopyBlockedNotice] = useState(false);
  const quizTheme = useSyncExternalStore(
    subscribeQuizTheme,
    getQuizThemeSnapshot,
    getQuizThemeServerSnapshot
  );
  const isFullscreen = useSyncExternalStore(
    subscribeFullscreen,
    getFullscreenSnapshot,
    getFullscreenServerSnapshot
  );
  const focusStats = useSyncExternalStore(
    subscribeFocusStats,
    () => getFocusSnapshot(attemptId),
    getFocusServerSnapshot
  );
  const isNight = quizTheme === "night";

  const lastViewRef = useRef<{ id: number; at: number } | null>(null);
  const advancingRef = useRef(false);
  const lastDeadlineRef = useRef<number | null>(null);
  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  const hiddenAtRef = useRef<number | null>(null);
  const wasFullscreenRef = useRef(false);
  const lastStrikeAtRef = useRef(0);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isNight) root.dataset.runnerTheme = "night";
    else delete root.dataset.runnerTheme;
    return () => {
      delete root.dataset.runnerTheme;
    };
  }, [isNight]);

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
      const firstActive =
        data.mode === "resmi"
          ? data.questions[0]
          : data.questions.find((q) => q.subtes === data.activeSubtes);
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

  const deadlineMs = state?.deadlineMs ?? null;
  const timeUpNow = deadlineMs !== null && now >= deadlineMs;

  useEffect(() => {
    if (!state || state.finished || !timeUpNow) return;
    if (lastDeadlineRef.current === state.deadlineMs) return;
    lastDeadlineRef.current = state.deadlineMs;
    advance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeUpNow]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const isAttemptActive = Boolean(state && !state.finished);
  const isStrict = Boolean(state?.strictMode);

  useEffect(() => {
    if (!isAttemptActive) return;
    initFocusSession(attemptId);

    async function autoFinishStrict() {
      if (advancingRef.current) return;
      advancingRef.current = true;
      setStrictAutoSubmitting(true);
      setConfirmingNext(false);
      setGridOpen(false);
      setBusy(true);
      const res = await fetch(`/api/attempts/${attemptId}/finish`, { method: "POST" });
      if (res.ok) {
        if (document.fullscreenElement && typeof document.exitFullscreen === "function") {
          await document.exitFullscreen().catch(() => {});
        }
        router.replace(`/app/attempt/${attemptId}/result`);
        return;
      }
      advancingRef.current = false;
      setBusy(false);
      setStrictAutoSubmitting(false);
      setError("Gagal mengakhiri tryout otomatis");
    }

    function registerViolation(reason: "tab" | "fullscreen", awayMs: number) {
      if (advancingRef.current || strictAutoSubmitting) return;
      const nowTs = Date.now();
      if (nowTs - lastStrikeAtRef.current < 800) return;
      lastStrikeAtRef.current = nowTs;

      const next = recordTabReturn(attemptId, awayMs);
      if (isStrict) {
        if (next.tabSwitches >= STRICT_MAX_STRIKES) {
          void autoFinishStrict();
        } else {
          setStrictWarning({ count: next.tabSwitches, reason, awayMs });
        }
      } else {
        setFocusNotice({ count: next.tabSwitches, awayMs });
      }
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        // Pada Mode Ketat, pelanggaran ke-3 langsung mengakhiri sesi seketika saat tab ditinggalkan
        if (isStrict && getFocusSnapshot(attemptId).tabSwitches >= STRICT_MAX_STRIKES - 1) {
          hiddenAtRef.current = null;
          registerViolation("tab", 0);
          return;
        }
        if (hiddenAtRef.current === null) hiddenAtRef.current = Date.now();
        return;
      }
      if (document.visibilityState === "visible" && hiddenAtRef.current !== null) {
        const awayMs = Math.max(0, Date.now() - hiddenAtRef.current);
        hiddenAtRef.current = null;
        registerViolation("tab", awayMs);
      }
    };

    const onFullscreenChange = () => {
      if (document.fullscreenElement) {
        wasFullscreenRef.current = true;
        return;
      }
      if (isStrict && wasFullscreenRef.current) {
        wasFullscreenRef.current = false;
        registerViolation("fullscreen", 0);
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
    };
  }, [attemptId, isAttemptActive, isStrict, router, strictAutoSubmitting]);

  async function requestStrictFullscreen() {
    if (typeof document === "undefined" || typeof document.documentElement.requestFullscreen !== "function") {
      setFullscreenSkipped(true);
      setStrictWarning(null);
      return;
    }
    try {
      await document.documentElement.requestFullscreen();
      wasFullscreenRef.current = true;
      setStrictWarning(null);
    } catch {
      setFullscreenSkipped(true);
      setStrictWarning(null);
    }
  }

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  function blockCopyAction(e: React.SyntheticEvent) {
    e.preventDefault();
    setCopyBlockedNotice(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopyBlockedNotice(false), 2600);
  }

  const isResmi = state?.mode === "resmi";
  const activeQuestions = state
    ? isResmi
      ? state.questions
      : state.questions.filter((q) => q.subtes === state.activeSubtes)
    : [];
  const currentIndex = Math.max(
    0,
    activeQuestions.findIndex((q) => q.order === runner.currentOrder)
  );
  const current = activeQuestions[currentIndex] ?? activeQuestions[0] ?? null;
  const currentFigural = current?.figural ? parseGambar(current.figural) : null;
  const isLastQuestionInSubtes = currentIndex >= activeQuestions.length - 1;

  const fullscreenSupported =
    typeof document !== "undefined" &&
    document.fullscreenEnabled !== false &&
    typeof document.documentElement?.requestFullscreen === "function";
  const strictGateOpen = Boolean(
    isStrict &&
      isAttemptActive &&
      !timeUpNow &&
      !strictAutoSubmitting &&
      (strictWarning !== null || (fullscreenSupported && !fullscreenSkipped && !isFullscreen))
  );

  useEffect(() => {
    keyHandlerRef.current = (e: KeyboardEvent) => {
      if (
        !state ||
        state.finished ||
        !current ||
        timeUpNow ||
        confirmingNext ||
        gridOpen ||
        strictGateOpen ||
        strictAutoSubmitting ||
        busy
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const isEditableTarget = Boolean(
        target &&
          (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.tagName === "SELECT" ||
            target.isContentEditable)
      );
      const action = resolveQuizShortcut(
        {
          key: e.key,
          ctrlKey: e.ctrlKey,
          metaKey: e.metaKey,
          altKey: e.altKey,
          repeat: e.repeat,
          defaultPrevented: e.defaultPrevented,
          isEditableTarget,
        },
        current.options.map((o) => o.key)
      );
      if (!action) return;
      e.preventDefault();
      if (action.type === "CHOICE") {
        void choose(action.key);
      } else if (action.type === "PREV") {
        if (currentIndex > 0) gotoRelative(-1);
      } else if (action.type === "NEXT") {
        if (!isLastQuestionInSubtes) gotoRelative(1);
      }
    };
  });

  if (!state) return <div className="min-h-screen bg-background p-8 text-sm text-muted-foreground">Memuat simulasi CAT…</div>;

  const deadline = state.deadlineMs;
  const remaining = deadline ? Math.max(0, deadline - now) : 0;
  const timeUp = timeUpNow;

  const answeredCount = activeQuestions.filter((q) => Boolean(runner.answers[q.id])).length;
  const flaggedCount = activeQuestions.filter((q) => flagged[q.id]).length;
  const emptyCount = Math.max(0, activeQuestions.length - answeredCount);
  const answeredPct = activeQuestions.length > 0 ? (answeredCount / activeQuestions.length) * 100 : 0;

  const isLastSubtes = !state.subtesState.some((s) => s.status === "LOCKED");

  // Hitung stopwatch soal aktif secara live
  const activeElapsedMs =
    current && lastViewRef.current?.id === current.id ? Math.max(0, now - lastViewRef.current.at) : 0;
  const currentQuestionMs = current ? (runner.viewDuration[current.id] ?? 0) + activeElapsedMs : 0;

  async function choose(choice: string) {
    if (!current || busy || timeUpNow) return;
    const prev = runner.answers[current.id] ?? null;
    dispatch({ type: "ANSWER", id: current.id, choice, prevChoice: prev });
    setBusy(true);
    const liveDelta =
      lastViewRef.current?.id === current.id ? Math.max(0, Date.now() - lastViewRef.current.at) : 0;
    const duration = (runner.viewDuration[current.id] ?? 0) + liveDelta;
    await fetch(`/api/attempts/${attemptId}/answer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ attemptQuestionId: current.id, choice, durationMs: duration }),
    });
    setBusy(false);
  }

  function toggleFlag() {
    if (!current) return;
    setFlagged((prev) => ({ ...prev, [current.id]: !prev[current.id] }));
  }

  function gotoRelative(offset: number) {
    const target = activeQuestions[currentIndex + offset];
    if (target) {
      dispatch({ type: "GOTO", order: target.order });
    }
  }

  async function advance() {
    if (!state || advancingRef.current) return;
    advancingRef.current = true;
    try {
      const next = state.mode === "resmi" ? undefined : state.subtesState.find((s) => s.status === "LOCKED");
      if (!next) {
        setBusy(true);
        const res = await fetch(`/api/attempts/${attemptId}/finish`, { method: "POST" });
        if (res.ok) {
          wasFullscreenRef.current = false;
          if (document.fullscreenElement && typeof document.exitFullscreen === "function") {
            await document.exitFullscreen().catch(() => {});
          }
          router.push(`/app/attempt/${attemptId}/result`);
        } else setError("Gagal menyelesaikan tryout");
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

  if (!current) return <div className="min-h-screen bg-background p-8 text-sm text-muted-foreground">Memuat soal…</div>;

  const navigationGrid = (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-foreground">
          Navigasi Soal ({isResmi ? "semua subtes" : state.activeSubtes})
        </h2>
        <span className="num text-xs font-medium text-muted-foreground">
          {answeredCount}/{activeQuestions.length}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-background p-3">
        <Badge variant="secondary" className="border-0 bg-ok-soft text-ok">
          Terjawab: {answeredCount}
        </Badge>
        <Badge variant="secondary" className="border-0 bg-warn-soft text-warn">
          Ragu: {flaggedCount}
        </Badge>
        <Badge variant="outline" className="bg-card text-muted-foreground">
          Belum: {emptyCount}
        </Badge>
      </div>

      {/* Indikator Fokus Layar / Mode Ketat */}
      <div
        className={cn(
          "flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-medium",
          isStrict
            ? focusStats.tabSwitches === 0
              ? "border-primary/35 bg-accent text-accent-foreground"
              : "border-danger/35 bg-danger-soft text-danger"
            : focusStats.tabSwitches === 0
              ? "border-ok/35 bg-ok-soft text-ok"
              : "border-warn/35 bg-warn-tint text-warn"
        )}
      >
        <span className="inline-flex items-center gap-1.5">
          {isStrict ? (
            <ShieldAlert className="size-3.5 shrink-0" aria-hidden />
          ) : focusStats.tabSwitches === 0 ? (
            <ShieldCheck className="size-3.5 shrink-0" aria-hidden />
          ) : (
            <Eye className="size-3.5 shrink-0" aria-hidden />
          )}
          <span>
            {isStrict
              ? "Mode Ketat · Pelanggaran"
              : focusStats.tabSwitches === 0
                ? "Fokus layar terjaga"
                : "Pindah tab terdeteksi"}
          </span>
        </span>
        <span className="num font-semibold">
          {isStrict ? `${focusStats.tabSwitches}/${STRICT_MAX_STRIKES}` : `${focusStats.tabSwitches}×`}
        </span>
      </div>

      {/* Status tiap subtes */}
      <div className="flex flex-wrap gap-1.5">
        {state.subtesState.map((s) => {
          const isActive = s.status === "ACTIVE";
          const isDone = s.status === "DONE";
          const jumpTarget = isResmi ? state.questions.find((q) => q.subtes === s.subtes) : undefined;
          const cls = cn(
            "rounded-full border px-2.5 py-1 text-xs font-semibold",
            isResmi
              ? current?.subtes === s.subtes
                ? "border-primary/35 bg-accent text-accent-foreground"
                : "border-border bg-background text-muted-foreground hover:bg-secondary"
              : isActive
                ? "border-primary/35 bg-accent text-accent-foreground"
                : isDone
                  ? "border-ok/35 bg-ok-soft text-ok"
                  : "border-border bg-background text-muted-foreground"
          );
          if (isResmi && jumpTarget) {
            return (
              <button
                key={s.subtes}
                type="button"
                onClick={() => {
                  dispatch({ type: "GOTO", order: jumpTarget.order });
                  setGridOpen(false);
                }}
                className={cls}
              >
                {s.subtes}
              </button>
            );
          }
          return (
            <span key={s.subtes} className={cls}>
              {s.subtes} {isActive ? "· Aktif" : isDone ? "· Selesai" : "· Terkunci"}
            </span>
          );
        })}
      </div>

      <div className="grid grid-cols-6 gap-2 sm:grid-cols-7 lg:grid-cols-6">
        {activeQuestions.map((q) => {
          const isCurrent = q.order === runner.currentOrder;
          const isFlagged = Boolean(flagged[q.id]);
          const isAnswered = Boolean(runner.answers[q.id]);
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => {
                dispatch({ type: "GOTO", order: q.order });
                setGridOpen(false);
              }}
              aria-current={isCurrent ? "true" : undefined}
              className={cn(
                "num flex h-9 items-center justify-center rounded-lg border text-xs font-semibold transition-colors",
                isCurrent
                  ? "border-primary bg-primary text-white"
                  : isFlagged
                    ? "border-warn/35 bg-warn-soft text-warn"
                    : isAnswered
                      ? "border-ok/35 bg-ok-soft text-ok"
                      : "border-border bg-card text-foreground hover:bg-secondary"
              )}
            >
              {q.order}
            </button>
          );
        })}
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        {isResmi
          ? "Mode Resmi: seluruh soal (TWK, TIU, TKP) terbuka dan bisa dijawab bebas dalam satu blok waktu. Setiap soal mencatat waktu pengerjaan otomatis."
          : "Setiap soal mencatat waktu pengerjaan otomatis untuk rekomendasi AI Analisis. Subtes terkunci berurutan setelah Anda melanjutkan."}
      </p>
    </div>
  );

  return (
    <div data-quiz-surface="true" className="flex min-h-screen flex-col bg-background transition-colors duration-150">
      {/* ── Top Bar Fokus (#0F172A) ─────────────────── */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0F172A] text-white">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="hidden sm:block">
              <BrandMark label="LulusCPNS" dark size="sm" />
            </div>
            <span className="rounded-full border border-[#334155] bg-[#1E293B] px-3 py-1 text-xs font-semibold text-[#CBD5E1]">
              {isResmi ? current?.subtes : state.activeSubtes} · Soal {currentIndex + 1}/{activeQuestions.length}
            </span>
            {isResmi && (
              <span className="hidden items-center gap-1 rounded-full border border-[#334155] bg-[#1E293B] px-2.5 py-1 text-[11px] font-semibold text-[#CBD5E1] md:inline-flex">
                Mode Resmi SKD
              </span>
            )}
            {isStrict && (
              <span className="hidden items-center gap-1 rounded-full border border-[#EF4444]/40 bg-[#7F1D1D]/70 px-2.5 py-1 text-[11px] font-semibold text-[#FCA5A5] sm:inline-flex">
                <ShieldAlert className="size-3" aria-hidden />
                Mode Ketat ({focusStats.tabSwitches}/{STRICT_MAX_STRIKES})
              </span>
            )}
            <Progress value={answeredPct} className="hidden w-24 md:flex" />
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <span className="num hidden items-center gap-1.5 rounded-full bg-[#451A03] px-3 py-1 text-xs font-semibold text-[#FDE68A] sm:inline-flex">
              <Clock className="size-3.5" aria-hidden />
              Soal ini: {fmtMMSS(currentQuestionMs)}
            </span>

            <span
              role="timer"
              aria-live="off"
              className={cn(
                "num inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold sm:text-sm",
                timeUp
                  ? "border-destructive bg-destructive text-white"
                  : "border-[#334155] bg-[#1E293B] text-white"
              )}
            >
              <Clock className="size-3.5" aria-hidden />
              {fmtMMSS(remaining)}
            </span>

            {/* Switch Light / Night */}
            <div
              role="group"
              aria-label="Mode tampilan kuis"
              className="inline-flex items-center rounded-full border border-[#334155] bg-[#1E293B] p-0.5"
            >
              <button
                type="button"
                onClick={() => setStoredQuizTheme("light")}
                aria-pressed={!isNight}
                aria-label="Mode Siang (Light)"
                title="Mode Siang (Light)"
                className={cn(
                  "inline-flex h-7 items-center gap-1 rounded-full px-2 text-xs font-medium transition-colors sm:px-2.5",
                  !isNight ? "bg-white text-[#0F172A] shadow-xs" : "text-[#94A3B8] hover:text-white"
                )}
              >
                <Sun className="size-3.5" aria-hidden />
                <span className="hidden md:inline">Light</span>
              </button>
              <button
                type="button"
                onClick={() => setStoredQuizTheme("night")}
                aria-pressed={isNight}
                aria-label="Mode Malam (Night)"
                title="Mode Malam (Night)"
                className={cn(
                  "inline-flex h-7 items-center gap-1 rounded-full px-2 text-xs font-medium transition-colors sm:px-2.5",
                  isNight ? "bg-primary text-white shadow-xs" : "text-[#94A3B8] hover:text-white"
                )}
              >
                <Moon className="size-3.5" aria-hidden />
                <span className="hidden md:inline">Night</span>
              </button>
            </div>

            <Sheet open={gridOpen} onOpenChange={setGridOpen}>
              <SheetTrigger
                render={
                  <Button variant="secondary" size="sm" className="h-8 gap-1.5 bg-primary text-white hover:bg-primary/90 lg:hidden" />
                }
              >
                <LayoutGrid className="size-3.5" aria-hidden />
                Grid
              </SheetTrigger>
              <SheetContent side="right" className="w-80 overflow-y-auto p-5">
                <SheetHeader className="mb-4 px-0">
                  <SheetTitle>Navigasi Soal</SheetTitle>
                </SheetHeader>
                {navigationGrid}
              </SheetContent>
            </Sheet>

            <Button
              variant="destructive"
              size="sm"
              onClick={() => setConfirmingNext(true)}
              disabled={busy}
              className="hidden h-8 bg-[#DC2626] px-3.5 font-semibold text-white hover:bg-[#B91C1C] sm:inline-flex"
            >
              {isLastSubtes ? "Selesai Ujian" : "Selesai Subtes"}
            </Button>
          </div>
        </div>
      </header>

      {/* ── Workspace 2 Kolom ────────────────────────── */}
      <main className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-6 p-4 sm:p-6 lg:grid-cols-12">
        {/* Panel Soal Kiri — proteksi copy ringan pada aset soal */}
        <Card
          data-quiz-protected="true"
          onCopy={blockCopyAction}
          onCut={blockCopyAction}
          onContextMenu={blockCopyAction}
          className="flex flex-col justify-between gap-0 rounded-2xl border border-border bg-card p-5 ring-0 sm:p-8 lg:col-span-8"
        >
          <CardContent className="flex flex-col gap-5 p-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="num border-0 bg-accent text-accent-foreground">
                  Soal No. {current.order}
                </Badge>
                <Badge variant="secondary" className="border-0">
                  {current.subtes}
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                {copyBlockedNotice && (
                  <span className="rounded-full border border-warn/35 bg-warn-tint px-2.5 py-0.5 text-[11px] font-medium text-warn">
                    Salin teks soal dinonaktifkan saat tryout
                  </span>
                )}
                <span className="num text-xs font-medium text-warn sm:hidden">
                  Soal ini: {fmtMMSS(currentQuestionMs)}
                </span>
              </div>
            </div>

            {focusNotice && (
              <div
                role="status"
                className="flex items-start justify-between gap-3 rounded-xl border border-warn/35 bg-warn-tint px-3.5 py-2.5 text-xs text-warn"
              >
                <div className="flex items-start gap-2">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>
                    Anda sempat meninggalkan tab ujian selama{" "}
                    <strong className="num">{formatAwayDuration(focusNotice.awayMs)}</strong> (total{" "}
                    <strong className="num">{focusNotice.count}×</strong> pindah tab). Timer subtes tetap berjalan di server.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFocusNotice(null)}
                  aria-label="Tutup peringatan fokus"
                  className="rounded p-0.5 hover:bg-warn-soft"
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              </div>
            )}

            <div className="select-none text-[15px] leading-relaxed text-foreground sm:text-base">
              <Markdown content={current.contentMd} images={current.images} />
            </div>

            {currentFigural && <FiguralSoal data={currentFigural} />}

            <div className="flex select-none flex-col gap-3">
              {current.options.map((o) => {
                const selected = runner.answers[current.id] === o.key;
                return (
                  <button
                    key={o.key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => choose(o.key)}
                    disabled={busy || timeUp}
                    className={cn(
                      "flex items-center gap-4 rounded-xl border p-4 text-left text-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60",
                      selected
                        ? "border-2 border-primary bg-accent-tint text-foreground"
                        : "border-border bg-card text-foreground hover:bg-secondary/70"
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold",
                        selected
                          ? "border-primary bg-primary text-white"
                          : "border-border bg-secondary text-foreground"
                      )}
                    >
                      {o.key}
                    </span>
                    <span className={cn("flex min-w-0 flex-col gap-2 leading-relaxed", selected && "font-medium")}>
                      {currentFigural && currentFigural.opsi[o.key] ? (
                        <FiguralBox shape={currentFigural.opsi[o.key]} size={92} />
                      ) : (
                        <>
                          {o.text && <span>{o.text}</span>}
                          {o.image && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={`/api/media/questions/${o.image}`}
                              alt={`Gambar pilihan ${o.key}`}
                              className="max-h-32 w-auto max-w-full self-start rounded-lg border border-border bg-card object-contain"
                            />
                          )}
                        </>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex">
              <span>Shortcut keyboard: tekan</span>
              <kbd className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                A
              </kbd>
              <span>–</span>
              <kbd className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                E
              </kbd>
              <span>untuk memilih jawaban ·</span>
              <kbd className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                ←
              </kbd>
              <span>/</span>
              <kbd className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                →
              </kbd>
              <span>pindah soal.</span>
            </p>

            {timeUp && (
              <Alert variant="destructive">
                <AlertDescription>Waktu subtes habis. Menyiapkan tahap berikutnya…</AlertDescription>
              </Alert>
            )}
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
          </CardContent>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
            <Button
              variant="outline"
              onClick={() => gotoRelative(-1)}
              disabled={currentIndex === 0}
              className="h-10 gap-1.5"
            >
              <ChevronLeft className="size-4" aria-hidden />
              Sebelumnya
            </Button>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                variant="outline"
                onClick={toggleFlag}
                className={cn(
                  "h-10 gap-1.5 border-warn/35 text-warn",
                  flagged[current.id] ? "bg-warn-soft hover:bg-warn-tint" : "bg-warn-tint hover:bg-warn-soft"
                )}
              >
                <Flag className="size-3.5" aria-hidden />
                {flagged[current.id] ? "Ditandai Ragu" : "Tandai Ragu-ragu"}
              </Button>

              {isLastQuestionInSubtes ? (
                <Button onClick={() => setConfirmingNext(true)} disabled={busy} className="h-10 gap-1.5 px-5 font-semibold">
                  {isLastSubtes ? "Selesai & Analisis AI" : "Selesai Subtes"}
                  <ChevronRight className="size-4" aria-hidden />
                </Button>
              ) : (
                <Button onClick={() => gotoRelative(1)} className="h-10 gap-1.5 px-5 font-semibold">
                  Simpan &amp; Lanjutkan
                  <ChevronRight className="size-4" aria-hidden />
                </Button>
              )}
            </div>
          </div>
        </Card>

        {/* Panel Navigasi Kanan Desktop */}
        <Card className="hidden h-fit gap-0 rounded-2xl border border-border bg-card p-6 ring-0 lg:col-span-4 lg:block">
          <CardContent className="p-0">{navigationGrid}</CardContent>
        </Card>
      </main>

      {/* Dialog Konfirmasi Selesai Subtes / Ujian */}
      <Dialog open={confirmingNext} onOpenChange={setConfirmingNext}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">
              {isResmi
                ? "Kumpulkan Jawaban Sekarang?"
                : isLastSubtes
                  ? "Akhiri Simulasi Tryout?"
                  : `Lanjut dari Subtes ${state.activeSubtes}?`}
            </DialogTitle>
            <DialogDescription>
              {isLastSubtes
                ? isResmi
                  ? "Mode Resmi: setelah dikumpulkan, seluruh jawaban dikunci dan waktu sisa tidak dapat digunakan lagi."
                  : "Setelah diselesaikan, jawaban dikunci dan AI Analisis langsung menghitung laporan waktu & saran belajar Anda."
                : `Setelah meninggalkan subtes ${state.activeSubtes}, Anda tidak dapat kembali ke soal ${state.activeSubtes}.`}
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-3 gap-3 rounded-xl border border-border bg-background p-4 text-center">
            <div className="flex flex-col gap-0.5">
              <span className="num text-xl font-semibold text-ok">{answeredCount}</span>
              <span className="text-xs text-muted-foreground">Terjawab</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="num text-xl font-semibold text-warn">{flaggedCount}</span>
              <span className="text-xs text-muted-foreground">Ragu-ragu</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="num text-xl font-semibold text-danger">{emptyCount}</span>
              <span className="text-xs text-muted-foreground">Belum Dijawab</span>
            </div>
          </div>

          {(flaggedCount > 0 || emptyCount > 0) && (
            <div className="flex items-start gap-2.5 rounded-xl border border-warn/35 bg-warn-tint p-3 text-xs text-warn">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                Masih ada {flaggedCount} soal ragu-ragu dan {emptyCount} soal belum dijawab{isResmi ? "" : ` pada subtes ${state.activeSubtes}`}.
              </span>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirmingNext(false)}>
              Kembali Mengerjakan
            </Button>
            <Button onClick={advance} disabled={busy} className="gap-1.5">
              <Sparkles className="size-3.5" aria-hidden />
              {isLastSubtes ? "Ya, Selesaikan & Analisis AI" : "Ya, Lanjut Subtes Berikutnya"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Gate / Peringatan Keras Mode Ketat */}
      <Dialog open={strictGateOpen || strictAutoSubmitting} onOpenChange={() => {}}>
        <DialogContent showCloseButton={false} className="sm:max-w-[460px]">
          <DialogHeader>
            <div className="mb-1 flex items-center gap-2">
              <Badge variant="secondary" className="gap-1.5 border-0 bg-danger-soft font-semibold text-danger">
                <ShieldAlert className="size-3.5" aria-hidden />
                Mode Ketat ({focusStats.tabSwitches}/{STRICT_MAX_STRIKES})
              </Badge>
            </div>
            <DialogTitle className="text-lg font-semibold">
              {strictAutoSubmitting
                ? "Batas Pelanggaran Tercapai"
                : strictWarning
                  ? strictWarning.count >= STRICT_MAX_STRIKES - 1
                    ? `Peringatan Terakhir (${strictWarning.count}/${STRICT_MAX_STRIKES})`
                    : `Peringatan Pelanggaran (${strictWarning.count}/${STRICT_MAX_STRIKES})`
                  : "Aktifkan Layar Penuh untuk Mengerjakan"}
            </DialogTitle>
            <DialogDescription>
              {strictAutoSubmitting
                ? "Anda melewati batas pelanggaran Mode Ketat (3×). Sistem sedang menyimpan dan menilai seluruh jawaban Anda…"
                : strictWarning
                  ? strictWarning.reason === "fullscreen"
                    ? "Anda keluar dari mode Layar Penuh saat ujian Mode Ketat berlangsung."
                    : `Anda sempat berpindah tab atau meninggalkan jendela ujian selama ${formatAwayDuration(strictWarning.awayMs)}.`
                  : "Tryout ini menggunakan Mode Ketat. Masuk ke mode Layar Penuh (Fullscreen) untuk melanjutkan simulasi."}
            </DialogDescription>
          </DialogHeader>

          {!strictAutoSubmitting && (
            <>
              <div className="rounded-xl border border-warn/35 bg-warn-tint p-3.5 text-xs leading-relaxed text-warn">
                {strictWarning && strictWarning.count >= STRICT_MAX_STRIKES - 1
                  ? "Satu kali lagi Anda berpindah tab atau keluar layar penuh, ujian akan otomatis diselesaikan!"
                  : `Timer subtes tetap berjalan. Pelanggaran ke-${STRICT_MAX_STRIKES} akan otomatis mengakhiri tryout.`}
              </div>

              <DialogFooter>
                <Button onClick={requestStrictFullscreen} className="w-full gap-2 font-semibold">
                  <Maximize2 className="size-4" aria-hidden />
                  {strictWarning ? "Kembali ke Layar Penuh & Lanjutkan" : "Masuk Layar Penuh & Mulai"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
