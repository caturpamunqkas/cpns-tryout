"use client";

import { useEffect, useState } from "react";

interface ExamRow { id: number; slug: string; title: string; description: string; published: boolean; attempts: number; config: { twk: { count: number; durationMin: number }; tiu: { count: number; durationMin: number }; tkp: { count: number; durationMin: number } } }

export default function AdminExamsClient() {
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/admin/exams");
    if (res.ok) setExams((await res.json()).exams);
  }
  useEffect(() => { load(); }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/admin/exams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, slug }),
    });
    const data = await res.json();
    if (!res.ok) { setMsg(data.error); return; }
    setTitle(""); setSlug(""); load();
  }

  async function toggle(exam: ExamRow) {
    await fetch(`/api/admin/exams/${exam.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published: !exam.published }),
    });
    load();
  }

  return (
    <main className="p-8">
      <h1 className="text-xl font-semibold mb-5">Tryout</h1>

      <form onSubmit={create} className="card flex flex-col gap-3 sm:flex-row sm:items-end mb-6">
        <label className="flex flex-col gap-1 text-sm flex-1">
          Judul
          <input value={title} onChange={(e) => setTitle(e.target.value)} required className="h-9 rounded px-3 bg-black/20" style={{ border: "1px solid var(--border)" }} />
        </label>
        <label className="flex flex-col gap-1 text-sm flex-1">
          Slug
          <input value={slug} onChange={(e) => setSlug(e.target.value)} required placeholder="tryout-1" className="h-9 rounded px-3 bg-black/20" style={{ border: "1px solid var(--border)" }} />
        </label>
        <button type="submit" className="h-9 rounded px-4 text-sm font-medium text-white" style={{ background: "var(--accent)" }}>
          Buat Tryout
        </button>
      </form>
      {msg && <div className="mb-4 badge badge-warn">{msg}</div>}

      <div className="flex flex-col gap-2">
        {exams.map((e) => (
          <div key={e.id} className="card flex items-center justify-between flex-wrap gap-3">
            <div>
              <div className="text-sm font-medium">{e.title}</div>
              <div className="text-xs" style={{ color: "var(--muted)" }}>
                {e.slug} · TWK {e.config.twk.count} / TIU {e.config.tiu.count} / TKP {e.config.tkp.count} · {e.attempts} attempt
              </div>
            </div>
            <button onClick={() => toggle(e)} className={`badge ${e.published ? "badge-ok" : "badge-warn"}`} style={{ border: "none", cursor: "pointer" }}>
              {e.published ? "Published" : "Draft"}
            </button>
          </div>
        ))}
      </div>
    </main>
  );
}
