"use client";

import { useEffect, useState } from "react";
import Markdown from "@/components/Markdown";
import ScoreBars from "@/components/ScoreBars";

interface ResultData {
  attemptId: number;
  examTitle: string;
  startedAt: string;
  finishedAt: string;
  scores: {
    raw: Record<string, number | null>;
    final: number | null;
    passing: Record<string, number>;
    max: Record<string, number>;
    pass: Record<string, boolean>;
  };
  perQuestion: {
    order: number;
    subtes: string;
    category: string;
    contentMd: string;
    images: string[];
    options: { key: string; text: string }[];
    yourChoice: string | null;
    earnedScore: number;
    maxScore: number;
    correct: boolean;
    durationMs: number;
    changeCount: number;
    answerKey?: string;
    discussionMd?: string;
  }[];
  features: { answerKey: boolean; discussion: boolean };
}

export default function ResultClient({ attemptId }: { attemptId: number }) {
  const [data, setData] = useState<ResultData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const res = await fetch(`/api/attempts/${attemptId}/result`);
      if (!res.ok) {
        setError((await res.json()).error ?? "Gagal memuat hasil");
        return;
      }
      setData(await res.json());
    })();
  }, [attemptId]);

  if (error) return <div className="p-8 badge badge-danger">{error}</div>;
  if (!data) return <div className="p-8 text-sm" style={{ color: "var(--muted)" }}>Memuat hasil…</div>;

  const fmt = (ms: number) => `${Math.round(ms / 1000)}s`;

  return (
    <div className="flex-1 p-8" style={{ maxWidth: 960, margin: "0 auto", width: "100%" }}>
      <h1 className="text-xl font-semibold">{data.examTitle}</h1>

      {/* Focal: nilai akhir — display 28/600 + ekspresi bobot SKD 30/40/30 */}
      <div className="card-hero mt-4 flex items-center justify-between flex-wrap gap-4">
        <div>
          <div className="text-xs font-semibold" style={{ letterSpacing: "0.08em", textTransform: "uppercase", color: "rgba(255,255,255,0.75)" }}>
            Nilai Akhir · bobot TWK 30 · TIU 40 · TKP 30
          </div>
          <div className="num mt-1" style={{ fontSize: 34, fontWeight: 600, lineHeight: 1.1 }}>
            {data.scores.final ?? "—"}
          </div>
        </div>
        <div className="text-sm" style={{ color: "rgba(255,255,255,0.85)" }}>
          Selesai {new Date(data.finishedAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}
        </div>
      </div>

      <div className="mt-6">
        <ScoreBars scores={data.scores} />
      </div>

      <h2 className="mt-8 text-base font-semibold">Review Soal</h2>
      <div className="mt-3 flex flex-col gap-3">
        {data.perQuestion.map((q) => (
          <div key={q.order} className="card">
            <div className="flex items-center gap-2 mb-2">
              <span className="badge badge-accent">#{q.order} · {q.subtes}</span>
              {q.subtes === "TKP" ? (
                <span className={`badge ${q.earnedScore === q.maxScore ? "badge-ok" : q.earnedScore > 0 ? "badge-warn" : "badge-danger"}`}>
                  Skor {q.earnedScore}/{q.maxScore}
                </span>
              ) : (
                <span className={`badge ${q.correct ? "badge-ok" : "badge-danger"}`}>{q.correct ? "Benar" : "Salah"}</span>
              )}
              <span className="text-xs" style={{ color: "var(--muted)" }}>waktu {fmt(q.durationMs)} · ganti {q.changeCount}×</span>
            </div>
            <Markdown content={q.contentMd} images={q.images} />
            <div className="mt-3 flex flex-col gap-1.5 text-sm">
              {q.options.map((o) => (
                <div
                  key={o.key}
                  className="flex items-center gap-2 rounded px-3 py-1.5"
                  style={{
                    background: o.key === q.yourChoice ? "var(--accent-tint)" : "transparent",
                    border: `1px solid ${o.key === q.answerKey ? "var(--ok)" : "var(--border)"}`,
                  }}
                >
                  <span className="text-xs font-semibold" style={{ color: "var(--muted)" }}>{o.key}.</span>
                  <span>{o.text}</span>
                  {o.key === q.yourChoice && <span className="badge badge-accent">Jawabanmu</span>}
                  {data.features.answerKey && o.key === q.answerKey && <span className="badge badge-ok">Kunci</span>}
                </div>
              ))}
            </div>
            {data.features.discussion && q.discussionMd ? (
              <div className="mt-3 p-3 rounded text-sm" style={{ background: "var(--surface-raised)" }}>
                <div className="font-medium mb-1">Pembahasan</div>
                <Markdown content={q.discussionMd} />
              </div>
            ) : data.features.discussion ? null : (
              <div className="mt-3 badge badge-warn">Pembahasan tersedia di paket Basic/Pro</div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
