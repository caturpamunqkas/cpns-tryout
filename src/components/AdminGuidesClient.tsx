"use client";

import { useEffect, useState } from "react";

interface Guide { id: number; title: string; filename: string; sizeBytes: number; uploadedAt: string }

export default function AdminGuidesClient() {
  const [guides, setGuides] = useState<Guide[]>([]);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/admin/guides");
    if (res.ok) setGuides((await res.json()).guides);
  }
  useEffect(() => { load(); }, []);

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setMsg(null);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("title", title);
    const res = await fetch("/api/admin/guides", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) { setMsg(data.error); return; }
    setTitle(""); setFile(null); load();
  }

  const fmt = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;

  return (
    <main className="p-8">
      <h1 className="text-xl font-semibold mb-5">Panduan PDF (kisi-kisi)</h1>

      <form onSubmit={upload} className="card mb-6 flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm flex-1">
          Judul
          <input value={title} onChange={(e) => setTitle(e.target.value)} required className="h-9 rounded px-3 bg-black/20" style={{ border: "1px solid var(--border)" }} />
        </label>
        <input type="file" accept=".pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} required className="text-sm" />
        <button type="submit" className="h-9 rounded px-4 text-sm font-medium text-white" style={{ background: "var(--accent)" }}>
          Upload PDF
        </button>
      </form>
      {msg && <div className="mb-4 badge badge-warn">{msg}</div>}

      <div className="flex flex-col gap-2">
        {guides.map((g) => (
          <div key={g.id} className="card flex items-center justify-between flex-wrap gap-3">
            <div>
              <div className="text-sm font-medium">{g.title}</div>
              <div className="text-xs" style={{ color: "var(--muted)" }}>{fmt(g.sizeBytes)}</div>
            </div>
            <a href={`/media/guides/${g.filename}`} target="_blank" className="badge badge-accent">Lihat</a>
          </div>
        ))}
      </div>
    </main>
  );
}
