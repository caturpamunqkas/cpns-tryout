export interface QuizFocusStats {
  tracked: boolean;
  tabSwitches: number;
  totalAwayMs: number;
  lastAwayMs: number;
}

const FOCUS_EVENT = "cpns-quiz-focus-change";
const EMPTY_STATS: QuizFocusStats = { tracked: false, tabSwitches: 0, totalAwayMs: 0, lastAwayMs: 0 };
const snapshotCache = new Map<string, { raw: string; parsed: QuizFocusStats }>();

function storageKey(attemptId: number): string {
  return `cpns-quiz-focus-${attemptId}`;
}

/** Format durasi keluar tab menjadi teks singkat berbahasa Indonesia. */
export function formatAwayDuration(ms: number): string {
  const sec = Math.max(1, Math.round(ms / 1000));
  if (sec < 60) return `${sec} detik`;
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  return rem > 0 ? `${min} menit ${rem} detik` : `${min} menit`;
}

function writeSnapshot(attemptId: number, next: QuizFocusStats) {
  try {
    const key = storageKey(attemptId);
    const raw = JSON.stringify(next);
    window.sessionStorage.setItem(key, raw);
    snapshotCache.set(key, { raw, parsed: next });
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(FOCUS_EVENT));
  }
}

/** Tandai sesi fokus aktif tanpa menimpa hitungan pindah tab yang sudah tercatat. */
export function initFocusSession(attemptId: number): void {
  if (typeof window === "undefined") return;
  try {
    if (window.sessionStorage.getItem(storageKey(attemptId))) return;
  } catch {
    return;
  }
  writeSnapshot(attemptId, { tracked: true, tabSwitches: 0, totalAwayMs: 0, lastAwayMs: 0 });
}

/** Catat satu perpindahan tab saat peserta kembali ke layar kuis. */
export function recordTabReturn(attemptId: number, awayMs: number): QuizFocusStats {
  const current = getFocusSnapshot(attemptId);
  const next: QuizFocusStats = {
    tracked: true,
    tabSwitches: current.tabSwitches + 1,
    totalAwayMs: current.totalAwayMs + Math.max(0, Math.round(awayMs)),
    lastAwayMs: Math.max(0, Math.round(awayMs)),
  };
  writeSnapshot(attemptId, next);
  return next;
}

export function subscribeFocusStats(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(FOCUS_EVENT, onChange);
  return () => window.removeEventListener(FOCUS_EVENT, onChange);
}

/** Snapshot stabil untuk useSyncExternalStore agar reference identik selama nilai sama. */
export function getFocusSnapshot(attemptId: number): QuizFocusStats {
  if (typeof window === "undefined") return EMPTY_STATS;
  const key = storageKey(attemptId);
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return EMPTY_STATS;
    const cached = snapshotCache.get(key);
    if (cached && cached.raw === raw) return cached.parsed;
    const parsed = JSON.parse(raw) as Partial<QuizFocusStats>;
    const normalized: QuizFocusStats = {
      tracked: parsed.tracked ?? true,
      tabSwitches: typeof parsed.tabSwitches === "number" ? parsed.tabSwitches : 0,
      totalAwayMs: typeof parsed.totalAwayMs === "number" ? parsed.totalAwayMs : 0,
      lastAwayMs: typeof parsed.lastAwayMs === "number" ? parsed.lastAwayMs : 0,
    };
    snapshotCache.set(key, { raw, parsed: normalized });
    return normalized;
  } catch {
    return EMPTY_STATS;
  }
}

export function getFocusServerSnapshot(): QuizFocusStats {
  return EMPTY_STATS;
}
