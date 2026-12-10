interface ScoreData {
  raw: Record<string, number | null>;
  final: number | null;
  passing: Record<string, number>;
  max: Record<string, number>;
  pass: Record<string, boolean>;
}

const SUBTES_LABEL: Record<string, string> = { TWK: "TWK", TIU: "TIU", TKP: "TKP" };

export default function ScoreBars({ scores }: { scores: ScoreData }) {
  const keys = ["TWK", "TIU", "TKP"];
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {keys.map((k) => {
        const raw = scores.raw[k] ?? 0;
        const max = scores.max[k] ?? 0;
        const pct = max > 0 ? Math.min(100, (raw / max) * 100) : 0;
        const pass = scores.pass[k];
        return (
          <div key={k} className="card" style={{ padding: 16 }}>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{SUBTES_LABEL[k]}</span>
              <span className={`badge ${pass ? "badge-ok" : "badge-danger"}`}>{pass ? "Lulus" : "Belum"}</span>
            </div>
            <div className="mt-3 text-2xl font-semibold num">{raw}</div>
            <div className="text-xs" style={{ color: "var(--muted)" }}>
              passing {scores.passing[k]} · max {max}
            </div>
            <div className="mt-2 h-2 rounded" style={{ background: "var(--surface-raised)" }}>
              <div
                className="h-2 rounded"
                style={{ width: `${pct}%`, background: pass ? "var(--ok)" : "var(--accent)" }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
