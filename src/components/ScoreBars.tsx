interface ScoreData {
  raw: Record<string, number | null>;
  final: number | null;
  passing: Record<string, number>;
  max: Record<string, number>;
  pass: Record<string, boolean>;
}

import { TrendingUp, TrendingDown } from "lucide-react";

const SUBTES_LABEL: Record<string, string> = { TWK: "TWK", TIU: "TIU", TKP: "TKP" };
const SUBTES_VAR: Record<string, string> = { TWK: "var(--twk)", TIU: "var(--tiu)", TKP: "var(--tkp)" };

/**
 * Signature: garis passing hidup di dalam bar — posisi passing grade ditandai garis
 * vertikal; delta "di atas/di bawah passing" menggantikan badge biner.
 */
export default function ScoreBars({ scores }: { scores: ScoreData }) {
  const keys = ["TWK", "TIU", "TKP"];
  return (
    <div className="flex flex-col gap-3">
      {keys.map((k) => {
        const raw = scores.raw[k] ?? 0;
        const max = scores.max[k] ?? 0;
        const passing = scores.passing[k] ?? 0;
        const pct = max > 0 ? Math.min(100, (raw / max) * 100) : 0;
        const passPct = max > 0 ? (passing / max) * 100 : 0;
        const pass = scores.pass[k];
        const gap = raw - passing;
        const delta = Math.abs(Math.round(gap * 10) / 10);
        return (
          <div key={k} className="card" style={{ padding: "16px 20px 18px" }}>
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-semibold">
                {SUBTES_LABEL[k]}
                <span className="text-xs font-medium ml-1.5" style={{ color: "var(--text-3)" }}>
                  · max {max}
                </span>
              </span>
              <span className="num text-lg font-semibold" style={{ color: pass ? "var(--ok)" : "var(--warn)" }}>
                {raw}
                <span
                  className="ml-2 text-xs font-semibold inline-flex items-center gap-1"
                  style={{ color: pass ? "var(--ok)" : "var(--warn)" }}
                >
                  {pass ? <TrendingUp size={14} aria-hidden /> : <TrendingDown size={14} aria-hidden />}
                  {delta} {pass ? "di atas" : "di bawah"} passing
                </span>
              </span>
            </div>
            <div
              className="mt-3 relative"
              style={{ height: 8, borderRadius: 4, background: "var(--surface-raised)" }}
              role="meter"
              aria-label={`${SUBTES_LABEL[k]}: ${raw} dari ${max}, passing ${passing}`}
            >
              <div
                style={{
                  position: "absolute",
                  inset: "0 auto 0 0",
                  width: `${pct}%`,
                  borderRadius: 4,
                  background: SUBTES_VAR[k],
                  transition: "width var(--dur-ui) var(--ease-out)",
                }}
              />
              {/* garis passing */}
              <div
                style={{
                  position: "absolute",
                  top: -4,
                  bottom: -4,
                  left: `${passPct}%`,
                  width: 2,
                  marginLeft: -1,
                  background: "var(--text)",
                  borderRadius: 1,
                }}
                aria-hidden
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
