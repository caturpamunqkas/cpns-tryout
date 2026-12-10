import { describe, expect, test } from "vitest";
import { requestAnalysis } from "./ai-analysis";

describe("requestAnalysis", () => {
  const summary = {
    categories: [
      { category: "Deret Angka", subtes: "TIU", attempts: 3, accuracy: 0.45, avgDurationMs: 42000, changeRate: 0.6 },
    ],
    overall: { totalAttempts: 3, avgFinal: 71.2 },
  };

  test("parse JSON dari stub fetch, lempar saat API 500", async () => {
    const okFetch = async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: '{"overview":"x","categories":[],"recommendations":[]}' } }] }), { status: 200 });
    const res = await requestAnalysis(summary, { baseUrl: "x", apiKey: "k", model: "m", fetchImpl: okFetch });
    expect(res.overview).toBe("x");

    const badFetch = async () => new Response("err", { status: 500 });
    await expect(requestAnalysis(summary, { baseUrl: "x", apiKey: "k", model: "m", fetchImpl: badFetch })).rejects.toThrowError();
  });
});
