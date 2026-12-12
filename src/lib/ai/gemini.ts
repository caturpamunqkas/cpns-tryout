import { prisma } from "@/lib/db";

/**
 * Gemini API provider dengan round-robin antar API key + failover.
 *
 * - Setiap request memakai key berikutnya secara bergilir (round-robin).
 * - Bila satu key gagal (HTTP 429/403/5xx), langsung coba key berikutnya.
 * - Model dan daftar key disimpan di DB (tabel AiConfig + AiKey), jadi bisa
 *   dikelola dari panel admin tanpa menyentuh env.
 */

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";

export interface GeminiConfig {
  model: string;
  apiKeys: string[];
}

/** Muat konfigurasi Gemini dari DB (fallback ke env untuk kompatibilitas). */
export async function loadGeminiConfig(): Promise<GeminiConfig> {
  const [cfg, keys] = await Promise.all([
    prisma.aiConfig.findUnique({ where: { id: 1 } }),
    prisma.aiKey.findMany({ orderBy: { id: "asc" } }),
  ]);

  const model = cfg?.model || process.env.AI_MODEL || process.env.GEMINI_MODEL || "gemini-2.5-flash";
  let apiKeys = keys.map((k) => k.key);
  if (apiKeys.length === 0) {
    // fallback env: AI_API_KEY (lama) atau GEMINI_API_KEYS (pisah koma)
    const raw = process.env.GEMINI_API_KEYS || process.env.AI_API_KEY || "";
    apiKeys = raw.split(",").map((s) => s.trim()).filter(Boolean);
  }
  return { model, apiKeys };
}

/** State round-robin. */
let rrIndex = 0;

/** Reset pointer round-robin (dipakai test). */
export function __resetRoundRobinForTest() {
  rrIndex = 0;
}

interface CallOpts {
  model: string;
  apiKeys: string[];
  prompt: string;
  /** System instruction terpisah (aturan statis, tanpa data). */
  system?: string;
  fetchImpl?: typeof fetch;
}

/**
 * Panggil Gemini `generateContent` dengan round-robin key + failover.
 * Return teks mentah dari bagian pertama response.
 */
export async function callGemini(opts: CallOpts): Promise<string> {
  const { model, apiKeys, prompt, system, fetchImpl } = opts;
  if (apiKeys.length === 0) throw new Error("Tidak ada API key Gemini. Tambahkan di Panel Admin → Integrasi AI.");

  const fetchFn = fetchImpl ?? fetch;
  const lastErrors: string[] = [];

  // mulai dari key berikutnya secara giliran
  for (let attempt = 0; attempt < apiKeys.length; attempt++) {
    const key = apiKeys[(rrIndex + attempt) % apiKeys.length];
    try {
      const url = `${GEMINI_BASE}/models/${encodeURIComponent(model)}:generateContent`;
      const res = await fetchFn(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      });

      if (!res.ok) {
        const body = await res.text().catch(() => "");
        lastErrors.push(`key …${key.slice(-4)} → HTTP ${res.status} ${body.slice(0, 120)}`);
        continue; // failover ke key berikutnya
      }

      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      rrIndex = (rrIndex + attempt + 1) % apiKeys.length; // majukan pointer
      return text;
    } catch (e) {
      lastErrors.push(`key …${key.slice(-4)} → ${(e as Error).message}`);
      // lanjut ke key berikutnya
    }
  }

  throw new Error(`Semua API key Gemini gagal: ${lastErrors.join(" | ")}`);
}

/** Parse teks JSON dari response Gemini, toleran terhadap markdown fence. */
export function parseJsonContent<T>(text: string): T {
  let t = text.trim();
  const fence = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  if (fence) t = fence[1].trim();
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start !== -1 && end !== -1 && end > start) t = t.slice(start, end + 1);
  return JSON.parse(t) as T;
}
