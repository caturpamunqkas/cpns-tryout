import { describe, expect, it } from "vitest";
import { buildLeaderboard, maskName, type AttemptLite } from "./leaderboard";

const PASSING = { TWK: 65, TIU: 80, TKP: 166 };
const mk = (over: Partial<AttemptLite & { durationMs: number }> = {}) => ({
  userId: 1,
  name: "Budi Santoso",
  scoreTwk: 70,
  scoreTiu: 90,
  scoreTkp: 170,
  finishedAt: new Date("2026-12-01T10:00:00Z") as Date | null,
  durationMs: 5_000_000,
  ...over,
});

describe("maskName", () => {
  it("kata pertama + inisial", () => {
    expect(maskName("Budi Santoso")).toBe("Budi S.");
    expect(maskName("Ani Putri Lestari")).toBe("Ani P. L.");
    expect(maskName("Budi")).toBe("Budi");
    expect(maskName("  ")).toBe("Peserta");
  });
});

describe("buildLeaderboard", () => {
  it("satu baris per peserta pakai kumulatif tertinggi", () => {
    const r = buildLeaderboard(
      [
        mk({ userId: 1, scoreTwk: 60, scoreTiu: 80, scoreTkp: 150 }), // 290
        mk({ userId: 1, scoreTwk: 80, scoreTiu: 100, scoreTkp: 180 }), // 360
        mk({ userId: 2, name: "Ani", scoreTwk: 100, scoreTiu: 120, scoreTkp: 200 }), // 420
      ],
      null,
      PASSING
    );
    expect(r.total).toBe(2);
    expect(r.rows.map((x) => [x.name, x.cumulative, x.rank])).toEqual([
      ["Ani", 420, 1],
      ["Budi S.", 360, 2],
    ]);
  });

  it("tie-break durasi lebih cepat menang; skor null dianggap 0", () => {
    const r = buildLeaderboard(
      [
        mk({ userId: 1, name: "Lambat", scoreTwk: 100, scoreTiu: 100, scoreTkp: 200, durationMs: 9_000 }),
        mk({ userId: 2, name: "Cepat", scoreTwk: 100, scoreTiu: 100, scoreTkp: 200, durationMs: 4_000 }),
        mk({ userId: 3, name: "Null", scoreTwk: null, scoreTiu: null, scoreTkp: null, durationMs: 1_000 }),
      ],
      null,
      PASSING
    );
    expect(r.rows.map((x) => x.name)).toEqual(["Cepat", "Lambat", "Null"]);
    expect(r.rows[2].cumulative).toBe(0);
  });

  it("statistik & lulus ambang", () => {
    const r = buildLeaderboard(
      [
        mk({ userId: 1, scoreTwk: 65, scoreTiu: 80, scoreTkp: 166 }), // lulus, 311
        mk({ userId: 2, scoreTwk: 50, scoreTiu: 60, scoreTkp: 120 }), // gagal, 230
      ],
      null,
      PASSING
    );
    expect(r.stats).toEqual({ avg: 270.5, median: 270.5, max: 311, passCount: 1, passPercent: 50 });
    expect(r.rows[0].passedAll).toBe(true);
    expect(r.rows[1].passedAll).toBe(false);
  });

  it("kosong", () => {
    const r = buildLeaderboard([], 7, PASSING);
    expect(r).toMatchObject({ total: 0, rows: [], me: null, viewerRank: null, viewerPercentile: null });
  });

  it("top 20; viewer > 20 dikembalikan di me dengan peringkat asli", () => {
    const many = Array.from({ length: 30 }, (_, i) =>
      mk({ userId: i + 1, name: `Peserta ${i + 1}`, scoreTwk: 100 - i, scoreTiu: 100, scoreTkp: 100 })
    );
    const r = buildLeaderboard(many, 25, PASSING);
    expect(r.rows).toHaveLength(20);
    expect(r.me).toMatchObject({ rank: 25, isMe: true, name: "Peserta 2." });
    expect(r.viewerRank).toBe(25);
    expect(r.viewerPercentile).toBe(17); // (30-25)/30 = 16.67 -> 17
  });

  it("viewer di 20 besar → me null, baris isMe true", () => {
    const many = Array.from({ length: 25 }, (_, i) =>
      mk({ userId: i + 1, name: `Peserta ${i + 1}`, scoreTwk: 100 - i, scoreTiu: 100, scoreTkp: 100 })
    );
    const r = buildLeaderboard(many, 3, PASSING);
    expect(r.me).toBeNull();
    expect(r.rows.find((x) => x.isMe)?.rank).toBe(3);
    expect(r.viewerRank).toBe(3);
  });

  it("viewer tanpa attempt FINISHED → me null, viewerRank null", () => {
    const r = buildLeaderboard([{ ...mk({ userId: 1 }), finishedAt: null }], 99, PASSING);
    expect(r.me).toBeNull();
    expect(r.viewerRank).toBeNull();
    expect(r.viewerPercentile).toBeNull();
  });
});
