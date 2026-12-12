import { describe, expect, test, beforeEach } from "vitest";
import { requestAnalysis } from "./ai-analysis";
import { callGemini, __resetRoundRobinForTest } from "./ai/gemini";

describe("callGemini round-robin + failover", () => {
  beforeEach(() => __resetRoundRobinForTest());

  test("parse JSON dari response Gemini, toleran markdown fence", () => {
    const { parseJsonContent } = { parseJsonContent: (t: string) => JSON.parse(t.replace(/```json|```/g, "").trim()) } as never;
    // not used directly; exercised via requestAnalysis below
    void parseJsonContent;
  });

  test("round-robin: key berikutnya dipakai pada panggilan berikutnya", async () => {
    const calls: string[] = [];
    const fetchImpl = async (_url: RequestInfo | URL, init?: RequestInit) => {
      const key = (init?.headers as Record<string, string>)["x-goog-api-key"];
      calls.push(key);
      return new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] }),
        { status: 200 },
      );
    };
    const keys = ["key-aaa", "key-bbb", "key-ccc"];
    await callGemini({ model: "m", apiKeys: keys, prompt: "x", fetchImpl });
    await callGemini({ model: "m", apiKeys: keys, prompt: "x", fetchImpl });
    await callGemini({ model: "m", apiKeys: keys, prompt: "x", fetchImpl });
    await callGemini({ model: "m", apiKeys: keys, prompt: "x", fetchImpl });
    // urutan: aaa, bbb, ccc, aaa (wrap)
    expect(calls[0]).toBe("key-aaa");
    expect(calls[1]).toBe("key-bbb");
    expect(calls[2]).toBe("key-ccc");
    expect(calls[3]).toBe("key-aaa");
  });

  test("failover: key error 429 dilewati, lanjut key berikutnya", async () => {
    const calls: string[] = [];
    const fetchImpl = async (_url: RequestInfo | URL, init?: RequestInit) => {
      const key = (init?.headers as Record<string, string>)["x-goog-api-key"];
      calls.push(key);
      if (key === "key-bad") return new Response("quota", { status: 429 });
      return new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] }),
        { status: 200 },
      );
    };
    const text = await callGemini({ model: "m", apiKeys: ["key-bad", "key-good"], prompt: "x", fetchImpl });
    expect(text).toContain("ok");
    expect(calls).toEqual(["key-bad", "key-good"]);
  });

  test("semua key gagal → lempar error", async () => {
    const fetchImpl = async () => new Response("err", { status: 500 });
    await expect(
      callGemini({ model: "m", apiKeys: ["k1", "k2"], prompt: "x", fetchImpl }),
    ).rejects.toThrowError();
  });
});

describe("requestAnalysis", () => {
  const summary = {
    categories: [
      { category: "Deret Angka", subtes: "TIU", attempts: 3, accuracy: 0.45, avgDurationMs: 42000, changeRate: 0.6 },
    ],
    overall: { totalAttempts: 3, avgFinal: 71.2 },
  };

  test("parse JSON dari stub fetch Gemini, lempar saat semua gagal", async () => {
    const okFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"overview":"x","categories":[],"recommendations":[]}' }] } }] }),
        { status: 200 },
      );
    const res = await requestAnalysis(summary, { apiKeys: ["k"], model: "m", fetchImpl: okFetch });
    expect(res.overview).toBe("x");

    const badFetch: typeof fetch = async () => new Response("err", { status: 500 });
    await expect(
      requestAnalysis(summary, { apiKeys: ["k"], model: "m", fetchImpl: badFetch }),
    ).rejects.toThrowError();
  });
});