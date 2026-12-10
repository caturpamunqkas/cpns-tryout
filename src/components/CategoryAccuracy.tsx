"use client";

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from "recharts";

export interface CategoryStat {
  category: string;
  subtes: string;
  accuracy: number; // 0..1
}

const SUBTES_COLOR: Record<string, string> = { TWK: "var(--twk)", TIU: "var(--tiu)", TKP: "var(--tkp)" };

/** Bar akurasi per kategori — warna bar = identitas subtes. */
export default function CategoryAccuracy({ data }: { data: CategoryStat[] }) {
  const rows = data.map((d) => ({
    name: `${d.category} (${d.subtes})`,
    akurasi: Math.round(d.accuracy * 100),
    subtes: d.subtes,
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer>
        <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" stroke="var(--text-4)" fontSize={11} tickLine={false} interval={0} angle={-25} textAnchor="end" height={60} />
          <YAxis stroke="var(--text-4)" fontSize={11} domain={[0, 100]} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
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
          <Bar dataKey="akurasi" name="Akurasi" unit="%" radius={[4, 4, 0, 0]} maxBarSize={44}>
            {rows.map((r, i) => (
              <Cell key={i} fill={SUBTES_COLOR[r.subtes] ?? "var(--accent)"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
