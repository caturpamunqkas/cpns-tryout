import type { Subtes } from "./config";

export interface AttemptLite {
  userId: number;
  name: string;
  scoreTwk: number | null;
  scoreTiu: number | null;
  scoreTkp: number | null;
  finishedAt: Date | null;
}

export interface LeaderboardRow {
  rank: number;
  name: string;
  cumulative: number;
  twk: number;
  tiu: number;
  tkp: number;
  durationMs: number;
  passedAll: boolean;
  isMe: boolean;
}

export interface LeaderboardStats {
  avg: number;
  median: number;
  max: number;
  passCount: number;
  passPercent: number;
}

export interface LeaderboardResult {
  total: number;
  stats: LeaderboardStats;
  rows: LeaderboardRow[];
  me: LeaderboardRow | null;
  viewerRank: number | null;
  viewerPercentile: number | null;
}

const round1 = (x: number) => Math.round(x * 10) / 10;

/** "Budi Santoso" → "Budi S."; nama kosong → "Peserta". */
export function maskName(full: string): string {
  const words = (full ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "Peserta";
  const [first, ...rest] = words;
  return [first, ...rest.map((w) => `${w[0].toUpperCase()}.`)].join(" ");
}

type Entry = AttemptLite & { durationMs: number };

function cumulativeOf(a: AttemptLite): number {
  return (a.scoreTwk ?? 0) + (a.scoreTiu ?? 0) + (a.scoreTkp ?? 0);
}

function better(a: Entry, b: Entry): boolean {
  const ca = cumulativeOf(a);
  const cb = cumulativeOf(b);
  if (ca !== cb) return ca > cb;
  if (a.durationMs !== b.durationMs) return a.durationMs < b.durationMs;
  return (a.finishedAt?.getTime() ?? 0) < (b.finishedAt?.getTime() ?? 0);
}

export function buildLeaderboard(
  attempts: Entry[],
  viewerId: number | null,
  passing: Record<Subtes, number>
): LeaderboardResult {
  // 1. Attempt terbaik per peserta.
  const best = new Map<number, Entry>();
  for (const a of attempts) {
    const cur = best.get(a.userId);
    if (!cur || better(a, cur)) best.set(a.userId, a);
  }

  // 2. Urutan peringkat deterministik.
  const sorted = [...best.values()].sort((a, b) => {
    const ca = cumulativeOf(a);
    const cb = cumulativeOf(b);
    if (ca !== cb) return cb - ca;
    if (a.durationMs !== b.durationMs) return a.durationMs - b.durationMs;
    const ta = a.scoreTwk ?? 0;
    const tb = b.scoreTwk ?? 0;
    if (ta !== tb) return tb - ta;
    const ta2 = a.finishedAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
    const tb2 = b.finishedAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
    if (ta2 !== tb2) return ta2 - tb2;
    return a.userId - b.userId;
  });

  const total = sorted.length;
  const all: LeaderboardRow[] = sorted.map((a, i) => {
    const twk = a.scoreTwk ?? 0;
    const tiu = a.scoreTiu ?? 0;
    const tkp = a.scoreTkp ?? 0;
    return {
      rank: i + 1,
      name: maskName(a.name),
      cumulative: twk + tiu + tkp,
      twk,
      tiu,
      tkp,
      durationMs: a.durationMs,
      passedAll: twk >= passing.TWK && tiu >= passing.TIU && tkp >= passing.TKP,
      isMe: viewerId !== null && a.userId === viewerId,
    };
  });

  // 3. Statistik papan.
  const values = all.map((r) => r.cumulative);
  const passCount = all.filter((r) => r.passedAll).length;
  const mid = Math.floor(total / 2);
  const median =
    total === 0
      ? 0
      : total % 2 === 1
        ? values[mid]
        : round1((values[mid - 1] + values[mid]) / 2);
  const stats: LeaderboardStats = {
    avg: total === 0 ? 0 : round1(values.reduce((s, v) => s + v, 0) / total),
    median,
    max: total === 0 ? 0 : Math.max(...values),
    passCount,
    passPercent: total === 0 ? 0 : Math.round((passCount / total) * 100),
  };

  // 4. Viewer.
  const viewerRow = all.find((r) => r.isMe) ?? null;
  const viewerRank = viewerRow?.rank ?? null;
  const viewerPercentile = viewerRank === null ? null : Math.round(((total - viewerRank) / total) * 100);

  return {
    total,
    stats,
    rows: all.slice(0, 20),
    me: viewerRank !== null && viewerRank > 20 ? viewerRow : null,
    viewerRank,
    viewerPercentile,
  };
}
