"use client";

import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from "recharts";

export interface TrendPoint {
  label: string;
  /** Nilai kumulatif SKD (0–550). */
  score: number;
}

/** Ambang batas kumulatif formasi umum (TWK 65 + TIU 80 + TKP 166). */
const PASSING_REF = 311;
const MAX_SCORE = 550;

export default function ScoreTrend({ data }: { data: TrendPoint[] }) {
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis dataKey="label" stroke="var(--text-4)" fontSize={11} tickLine={false} />
          <YAxis
            stroke="var(--text-4)"
            fontSize={11}
            domain={[0, MAX_SCORE]}
            tickLine={false}
            axisLine={false}
            width={44}
          />
          <Tooltip
            contentStyle={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              fontSize: 12,
              color: "var(--text)",
            }}
            labelStyle={{ color: "var(--text-2)" }}
            formatter={(value) => [`${value} / ${MAX_SCORE}`, "Kumulatif"] as [string, string]}
          />
          <ReferenceLine
            y={PASSING_REF}
            stroke="var(--text)"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            label={{
              value: "ambang 311",
              position: "insideTopRight",
              fontSize: 10,
              fill: "var(--text-3)",
            }}
          />
          <Line
            type="monotone"
            dataKey="score"
            stroke="var(--accent)"
            strokeWidth={2}
            dot={{ r: 3, fill: "var(--accent)" }}
            activeDot={{ r: 4 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
