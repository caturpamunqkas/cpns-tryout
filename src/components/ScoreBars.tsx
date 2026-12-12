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

export default function ScoreBars({ scores }: { scores: ScoreData }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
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
          <Card key={k} className="rounded-xl border border-border bg-card p-5">
            <CardContent className="flex flex-col gap-3.5 p-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-sm font-semibold text-foreground">{k}</span>
                  <span className="text-xs text-muted-foreground">· max {max}</span>
                </div>
                <Badge
                  variant="secondary"
                  className={`gap-1 ${pass ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn"}`}
                >
                  <TrendIcon className="size-3" aria-hidden />
                  {pass ? "Lulus" : `${delta} di bawah`}
                </Badge>
              </div>

              <div className="num text-2xl font-semibold text-foreground">{raw}</div>

              <div className="relative pt-3 pb-1">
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
                  <div
                    className="absolute -top-1 -bottom-1 -ml-px w-0.5 rounded-full bg-foreground"
                    style={{ left: `${passPct}%` }}
                    aria-hidden
                  />
                </div>
                <span
                  className="num absolute -top-1 -translate-x-1/2 text-[10px] font-medium text-muted-foreground"
                  style={{ left: `clamp(26px, ${passPct}%, calc(100% - 26px))` }}
                  aria-hidden
                >
                  ambang {passing}
                </span>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
