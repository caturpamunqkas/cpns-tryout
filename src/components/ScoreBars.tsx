import { TrendingUp, TrendingDown } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface ScoreData {
  raw: Record<string, number | null>;
  final: number | null;
  passing: Record<string, number>;
  max: Record<string, number>;
  pass: Record<string, boolean>;
}

const KEYS = ["TWK", "TIU", "TKP"] as const;
const SUBTES_BG: Record<string, string> = { TWK: "bg-twk", TIU: "bg-tiu", TKP: "bg-tkp" };

/**
 * Signature: garis passing hidup di dalam bar — posisi passing grade ditandai
 * garis vertikal + label "passing N"; delta "di atas/di bawah passing"
 * menggantikan badge biner.
 */
export default function ScoreBars({ scores }: { scores: ScoreData }) {
  return (
    <div className="flex flex-col gap-3">
      {KEYS.map((k) => {
        const raw = scores.raw[k] ?? 0;
        const max = scores.max[k] ?? 0;
        const passing = scores.passing[k] ?? 0;
        const pct = max > 0 ? Math.min(100, (raw / max) * 100) : 0;
        const passPct = max > 0 ? (passing / max) * 100 : 0;
        const pass = scores.pass[k];
        const delta = Math.abs(Math.round((raw - passing) * 10) / 10);
        const TrendIcon = pass ? TrendingUp : TrendingDown;

        return (
          <Card key={k} size="sm">
            <CardContent className="flex flex-col gap-3.5">
              {/* Label + skor + delta — satu baris, rapat; wrap di mobile */}
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <div className="flex items-baseline gap-1.5 min-w-0">
                  <span className="text-sm font-semibold">{k}</span>
                  <span className="text-xs text-muted-foreground">· max {max}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="num text-lg font-semibold leading-none">{raw}</span>
                  <Badge
                    variant="secondary"
                    className={`gap-1 ring-0 ${pass ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn"}`}
                  >
                    <TrendIcon className="size-3" aria-hidden />
                    {delta} {pass ? "di atas" : "di bawah"} passing
                  </Badge>
                </div>
              </div>

              {/* Bar skor dengan garis passing berlabel */}
              <div className="relative pt-1 pb-0.5">
                <div
                  className="relative h-2 w-full rounded-full bg-secondary"
                  role="meter"
                  aria-label={`${k}: ${raw} dari ${max}, passing ${passing}`}
                  aria-valuenow={raw}
                  aria-valuemin={0}
                  aria-valuemax={max}
                >
                  <div
                    className={`absolute inset-y-0 left-0 rounded-full ${SUBTES_BG[k]}`}
                    style={{ width: `${pct}%`, transition: "width 180ms cubic-bezier(0.23,1,0.32,1)" }}
                  />
                  {/* GARIS PASSING */}
                  <div
                    className="absolute -top-1 -bottom-1 w-0.5 -ml-px rounded-full bg-foreground"
                    style={{ left: `${passPct}%` }}
                    aria-hidden
                  />
                </div>
                {/* Label passing — menempel di atas garis, diklem agar tidak keluar kartu */}
                <span
                  className="absolute -top-2.5 -translate-x-1/2 text-[10px] font-medium tabular-nums text-muted-foreground"
                  style={{ left: `clamp(26px, ${passPct}%, calc(100% - 26px))` }}
                  aria-hidden
                >
                  passing {passing}
                </span>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
