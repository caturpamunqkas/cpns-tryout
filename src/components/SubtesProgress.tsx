"use client";

import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export interface ProgressPoint {
  label: string;
  twk: number;
  tiu: number;
  tkp: number;
}

const SUBTES = [
  { key: "twk", label: "TWK", color: "var(--twk)", pass: 43 }, // 65/150
  { key: "tiu", label: "TIU", color: "var(--tiu)", pass: 46 }, // 80/175
  { key: "tkp", label: "TKP", color: "var(--tkp)", pass: 74 }, // 166/225
] as const;

function Delta({ from, to }: { from: number; to: number }) {
  const d = to - from;
  if (d === 0) return <Badge variant="secondary" className="ring-0 gap-1"><Minus className="size-3" aria-hidden />tetap</Badge>;
  const up = d > 0;
  return (
    <Badge className={`ring-0 gap-1 ${up ? "bg-ok-soft text-ok" : "bg-danger-soft text-danger"}`}>
      {up ? <TrendingUp className="size-3" aria-hidden /> : <TrendingDown className="size-3" aria-hidden />}
      {up ? "+" : ""}{d} poin
    </Badge>
  );
}

/** Perkembangan skor per subtes antar attempt — garis TWK/TIU/TKP + delta pertama→terakhir. */
export default function SubtesProgress({ data }: { data: ProgressPoint[] }) {
  const first = data[0];
  const last = data[data.length - 1];

  return (
    <div className="flex flex-col gap-4">
      {data.length >= 2 && first && last && (
        <div className="flex gap-2 flex-wrap">
          {SUBTES.map((s) => (
            <div key={s.key} className="flex items-center gap-2 rounded-md bg-secondary px-3 py-1.5">
              <span className="text-xs font-semibold">{s.label}</span>
              <span className="num text-xs text-muted-foreground">
                {first[s.key]} → {last[s.key]}
              </span>
              <Delta from={first[s.key]} to={last[s.key]} />
            </div>
          ))}
        </div>
      )}
      <div className="h-64 w-full">
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis dataKey="label" stroke="var(--text-4)" fontSize={11} tickLine={false} />
            <YAxis stroke="var(--text-4)" fontSize={11} domain={[0, 100]} tickLine={false} axisLine={false} />
            <Tooltip
              contentStyle={{
                background: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: 8,
                fontSize: 12,
                color: "var(--text)",
              }}
              labelStyle={{ color: "var(--text-2)" }}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            {SUBTES.map((s) => (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                strokeWidth={2}
                dot={{ r: 3, fill: s.color }}
                activeDot={{ r: 4 }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
