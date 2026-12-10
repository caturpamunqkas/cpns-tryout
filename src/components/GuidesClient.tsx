"use client";

import { useEffect, useState } from "react";

interface Guide { id: number; title: string; filename: string; sizeBytes: number; uploadedAt: string }

export default function GuidesClient() {
  const [guides, setGuides] = useState<Guide[]>([]);

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/guides");
      if (res.ok) setGuides((await res.json()).guides);
    })();
  }, []);

  const fmt = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;

  return (
    <main className="flex-1 p-8" style={{ maxWidth: 960, margin: "0 auto", width: "100%" }}>
      <h1 className="text-xl font-semibold">Panduan & Kisi-kisi</h1>
      <div className="grid gap-3 mt-5 sm:grid-cols-2">
        {guides.map((g) => (
          <a key={g.id} href={`/app/guides/${g.id}`} className="card hover:border-[var(--accent)] transition-colors">
            <div className="text-sm font-medium">{g.title}</div>
            <div className="text-xs mt-1" style={{ color: "var(--muted)" }}>{fmt(g.sizeBytes)} · PDF</div>
          </a>
        ))}
      </div>
    </main>
  );
}
