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
    <div className="max-w-4xl">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-base font-semibold">
          Panduan PDF <span className="num ml-1 text-sm font-medium" style={{ color: "var(--text-3)" }}>{guides.length}</span>
        </h2>
      </div>

      <form onSubmit={upload} className="card mb-6 flex flex-col gap-3">
        <label className="flex flex-col gap-1.5 text-sm">
          Judul
          <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} required />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          File PDF
          <input type="file" accept=".pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} required className="text-sm" />
        </label>
        <div>
          <button type="submit" className="btn btn-primary px-4">Upload PDF</button>
        </div>
      </form>

      {msg && (
        <div className="card mb-4 flex items-center gap-3" style={{ borderColor: "var(--warn)" }}>
          <span className="badge badge-warn">Info</span>
          <span className="text-sm" style={{ color: "var(--text-2)" }}>{msg}</span>
        </div>
      )}

      <div className="flex flex-col gap-2">
        {guides.map((g) => (
          <div key={g.id} className="card flex items-center justify-between flex-wrap gap-3" style={{ padding: "14px 20px" }}>
            <div className="min-w-0">
              <div className="text-sm font-semibold">{g.title}</div>
              <div className="text-xs num" style={{ color: "var(--text-3)" }}>{fmt(g.sizeBytes)}</div>
            </div>
            <a href={`/api/media/guides/${g.filename}`} target="_blank" className="btn btn-secondary" style={{ minHeight: 32, padding: "0 12px", fontSize: 13 }}>
              Lihat
            </a>
          </div>
        ))}
        {guides.length === 0 && (
          <div className="card text-sm text-center" style={{ color: "var(--text-3)", padding: 32 }}>
            Belum ada panduan. Upload PDF kisi-kisi pertama di form atas.
          </div>
        )}
      </div>
    </div>
  );
}
