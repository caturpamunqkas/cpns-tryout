"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface Analysis {
  overview: string;
  categories: { name: string; level: string; note: string }[];
  recommendations: string[];
}

const LEVEL_STYLE: Record<string, string> = {
  kuat: "badge-ok",
  sedang: "badge-warn",
  lemah: "badge-danger",
};

export default function AnalysisClient() {
  const router = useRouter();
  const [data, setData] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError(null);
    const res = await fetch("/api/me/analysis");
    if (res.status === 403) { router.push("/app"); return; }
    if (!res.ok) { setError("Gagal memuat analisis"); setLoading(false); return; }
    setData(await res.json());
    setLoading(false);
  }

  useEffect(() => { load(); }, [router]);

  if (loading) return <div className="p-8 text-sm" style={{ color: "var(--muted)" }}>Menganalisis perilaku belajar…</div>;
  if (error) return <div className="p-8 badge badge-danger">{error}</div>;

  return (
    <main className="flex-1 p-8" style={{ maxWidth: 960, margin: "0 auto", width: "100%" }}>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Analisis AI</h1>
        <button onClick={load} className="badge badge-accent" style={{ border: "none", cursor: "pointer" }}>
          Regenerasi
        </button>
      </div>
      <p className="text-sm mt-2" style={{ color: "var(--muted)" }}>{data?.overview}</p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {data?.categories.map((c) => (
          <div key={c.name} className="card">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{c.name}</span>
              <span className={`badge ${LEVEL_STYLE[c.level] ?? "badge-accent"}`}>{c.level}</span>
            </div>
            <p className="text-sm mt-2" style={{ color: "var(--muted)" }}>{c.note}</p>
          </div>
        ))}
      </div>

      {data?.recommendations && data.recommendations.length > 0 && (
        <>
          <h2 className="mt-6 text-base font-semibold">Rekomendasi</h2>
          <ul className="mt-2 flex flex-col gap-2">
            {data.recommendations.map((r, i) => (
              <li key={i} className="card flex gap-3 text-sm">
                <span className="badge badge-accent">{i + 1}</span>
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
