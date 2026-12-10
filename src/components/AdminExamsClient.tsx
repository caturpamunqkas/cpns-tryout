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
    <div className="max-w-4xl">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-base font-semibold">
          Tryout <span className="num ml-1 text-sm font-medium" style={{ color: "var(--text-3)" }}>{exams.length}</span>
        </h2>
      </div>

      {msg && (
        <div className="card mb-4 flex items-center gap-3" style={{ borderColor: "var(--warn)" }}>
          <span className="badge badge-warn">Info</span>
          <span className="text-sm" style={{ color: "var(--text-2)" }}>{msg}</span>
        </div>
      )}

      <form onSubmit={create} className="card flex flex-col gap-3 sm:flex-row sm:items-end mb-6">
        <label className="flex flex-col gap-1.5 text-sm flex-1">
          Judul
          <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} required />
        </label>
        <label className="flex flex-col gap-1.5 text-sm flex-1">
          Slug
          <input className="field" value={slug} onChange={(e) => setSlug(e.target.value)} required placeholder="tryout-1" />
        </label>
        <button type="submit" className="btn btn-primary px-4">Buat Tryout</button>
      </form>

      <div className="flex flex-col gap-2">
        {exams.map((e) => (
          <div key={e.id} className="card flex items-center justify-between flex-wrap gap-3" style={{ padding: "14px 20px" }}>
            <div className="min-w-0">
              <div className="text-sm font-semibold">{e.title}</div>
              <div className="text-xs num" style={{ color: "var(--text-3)" }}>
                {e.slug} · {e.attempts} attempt
              </div>
              <div className="mt-2 flex gap-2">
                <span className="badge badge-twk">TWK {e.config.twk.count}</span>
                <span className="badge badge-tiu">TIU {e.config.tiu.count}</span>
                <span className="badge badge-tkp">TKP {e.config.tkp.count}</span>
              </div>
            </div>
            <button onClick={() => toggle(e)} className={`badge ${e.published ? "badge-ok" : "badge-neutral"}`} style={{ border: "none", cursor: "pointer", height: 32 }}>
              {e.published ? "Published" : "Draft"}
            </button>
          </div>
        ))}
        {exams.length === 0 && (
          <div className="card text-sm text-center" style={{ color: "var(--text-3)", padding: 32 }}>
            Belum ada tryout. Buat tryout pertama di form atas.
          </div>
        )}
      </div>
    </div>
  );
}
