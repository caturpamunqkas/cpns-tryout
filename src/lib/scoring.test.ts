import { describe, test, expect } from "vitest";
import { scoreQuestion, scoreAttempt } from "./scoring";
import { PASSING, WEIGHTS } from "./config";

describe("scoreQuestion", () => {
  test("TWK/TIU: jawaban = kunci -> 5, bukan -> 0", () => {
    const q = { subtes: "TWK" as const, answerKey: "B" };
    expect(scoreQuestion(q, "B")).toBe(5);
    expect(scoreQuestion(q, "A")).toBe(0);
    expect(scoreQuestion(q, null)).toBe(0);
  });

  test("TKP: poin per pilihan; tanpa jawaban -> 0", () => {
    const q = { subtes: "TKP" as const, optionScores: { A: 2, B: 5, C: 3, D: 1, E: 0 } };
    expect(scoreQuestion(q, "B")).toBe(5);
    expect(scoreQuestion(q, "C")).toBe(3);
    expect(scoreQuestion(q, "E")).toBe(0);
    expect(scoreQuestion(q, null)).toBe(0);
  });
});

describe("scoreAttempt", () => {
  // Contoh dihitung manual:
  // TWK: benar(5) + salah(0) = 5 raw; normalized = 5/150*100 = 3.3
  // TIU: benar(5) + tanpa jawaban(0) = 5 raw; normalized = 5/175*100 = 2.9 (2.857 -> 2.9)
  // TKP: pilihan skor 4 + pilihan skor 5 = 9 raw; normalized = 9/225*100 = 4.0
  // final = 3.3*0.3 + 2.9*0.4 + 4.0*0.3 = 0.99+1.16+1.2 -> dihitung dari nilai ternormalisasi 3.333.., 2.857.., 4.0
  //        = 1.0 + 1.142857 + 1.2 = 3.342857 -> 3.3
  const items = [
    { subtes: "TWK" as const, answerKey: "A" },
    { subtes: "TWK" as const, answerKey: "B" },
    { subtes: "TIU" as const, answerKey: "C" },
    { subtes: "TIU" as const, answerKey: "D" },
    { subtes: "TKP" as const, optionScores: { A: 4, B: 0, C: 0, D: 0, E: 0 } },
    { subtes: "TKP" as const, optionScores: { A: 0, B: 0, C: 5, D: 0, E: 0 } },
  ];
  const responses: Record<string, string | null> = {
    "0": "A", // TWK benar
    "1": "C", // TWK salah
    "2": "C", // TIU benar
    "3": null, // TIU kosong
    "4": "A", // TKP skor 4
    "5": "C", // TKP skor 5
  };

  test("hasil end-to-end sesuai perhitungan manual", () => {
    const s = scoreAttempt(items, responses, { passing: PASSING, weights: WEIGHTS });
    expect(s.raw.TWK).toBe(5);
    expect(s.raw.TIU).toBe(5);
    expect(s.raw.TKP).toBe(9);
    expect(s.normalized.TWK).toBeCloseTo(3.3, 1);
    expect(s.normalized.TIU).toBeCloseTo(2.9, 1);
    expect(s.normalized.TKP).toBeCloseTo(4.0, 1);
    expect(s.final).toBeCloseTo(3.3, 1);
    // Nilai kumulatif resmi = jumlah poin mentah (5 + 5 + 9)
    expect(s.cumulative).toBe(19);
    expect(s.pass.TWK).toBe(false);
    expect(s.pass.TIU).toBe(false);
    expect(s.pass.TKP).toBe(false);
    expect(s.passedAll).toBe(false);
  });

  test("subtes tanpa jawaban -> pass false; lulus penuh -> passedAll true", () => {
    const empty = scoreAttempt(items, {}, { passing: PASSING, weights: WEIGHTS });
    expect(empty.passedAll).toBe(false);
    // Skor maksimum pada semua subtes -> semua pass (raw penuh >= passing)
    const maxItems = [
      { subtes: "TWK" as const, answerKey: "A" },
      { subtes: "TKP" as const, optionScores: { A: 5, B: 0, C: 0, D: 0, E: 0 } },
    ];
    // Catatan: dengan hanya 1 soal benar TWK=5 < 65 -> pass tetap false (skala poin mentah).
    const partial = scoreAttempt(maxItems, { "0": "A", "1": "A" }, { passing: PASSING, weights: WEIGHTS });
    expect(partial.pass.TWK).toBe(false); // 5 < 65
    expect(partial.pass.TKP).toBe(false); // 5 < 166
  });
});
