"use client";

import { useEffect, useState } from "react";

interface QRow { id: number; subtes: string; category: string; contentMd: string; active: boolean }
interface ImportResult { inserted: number; skipped: number; errors: { row: number; field: string; message: string }[] }

export default function AdminQuestionsClient() {
  const [questions, setQuestions] = useState<QRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [report, setReport] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);

  async function load(p = 1) {
    const res = await fetch(`/api/admin/questions?page=${p}`);
    const data = await res.json();
    setQuestions(data.questions);
    setTotal(data.total);
    setPage(data.page);
  }
  useEffect(() => { load(); }, []);

  async function doImport(e: React.FormEvent) {
    e.preventDefault();
    if (!csvFile) return;
    setBusy(true);
    setReport(null);
    const fd = new FormData();
    fd.append("csv", csvFile);
    if (zipFile) fd.append("zip", zipFile);
    const res = await fetch("/api/admin/questions/import", { method: "POST", body: fd });
    setReport(await res.json());
    setBusy(false);
    load(1);
  }

  const perPage = 50;
  const pages = Math.max(1, Math.ceil(total / perPage));

  return (
    <main className="p-8">
      <h1 className="text-xl font-semibold mb-5">Bank Soal</h1>

      <form onSubmit={doImport} className="card mb-6 flex flex-col gap-3">
        <div className="text-sm font-medium">Import CSV + ZIP gambar</div>
        <div className="flex flex-wrap gap-3 items-center">
          <input type="file" accept=".csv" onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)} required className="text-sm" />
          <input type="file" accept=".zip" onChange={(e) => setZipFile(e.target.files?.[0] ?? null)} className="text-sm" />
          <button type="submit" disabled={busy} className="h-9 rounded px-4 text-sm font-medium text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>
            {busy ? "Mengimport…" : "Import"}
          </button>
        </div>
        <div className="text-xs" style={{ color: "var(--muted)" }}>
          Template: <a href="/templates/questions-template.csv" download className="underline">questions-template.csv</a> · gambar di-zip dengan nama file sesuai kolom images (dipisah ;)
        </div>
      </form>

      {report && (
        <div className="card mb-6" style={{ borderColor: "var(--accent)" }}>
          <div className="flex gap-3 text-sm">
            <span className="badge badge-ok">Inserted {report.inserted}</span>
            <span className="badge badge-accent">Skipped {report.skipped}</span>
            <span className={`badge ${report.errors.length ? "badge-danger" : "badge-ok"}`}>Error {report.errors.length}</span>
          </div>
          {report.errors.length > 0 && (
            <div className="mt-3 max-h-64 overflow-auto text-xs" style={{ background: "var(--surface-raised)", borderRadius: 6, padding: 8 }}>
              {report.errors.map((er, i) => (
                <div key={i} className="py-1" style={{ borderBottom: "1px solid var(--border)" }}>
                  <span className="num" style={{ color: "var(--muted)" }}>baris {er.row}</span> · {er.field}: {er.message}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="text-sm mb-2" style={{ color: "var(--muted)" }}>{total} soal</div>
      <div className="flex flex-col gap-2">
        {questions.map((q) => (
          <div key={q.id} className="card flex items-center gap-3">
            <span className="badge badge-accent">{q.subtes}</span>
            <span className="badge" style={{ background: "var(--surface-raised)" }}>{q.category}</span>
            <span className="text-sm flex-1 truncate">{q.contentMd.replace(/\n/g, " ").slice(0, 80)}</span>
          </div>
        ))}
      </div>
      <div className="mt-4 flex gap-2 items-center text-sm">
        <button disabled={page <= 1} onClick={() => load(page - 1)} className="badge badge-accent" style={{ border: "none", cursor: "pointer" }}>‹ Prev</button>
        <span className="num" style={{ color: "var(--muted)" }}>{page}/{pages}</span>
        <button disabled={page >= pages} onClick={() => load(page + 1)} className="badge badge-accent" style={{ border: "none", cursor: "pointer" }}>Next ›</button>
      </div>
    </main>
  );
}
