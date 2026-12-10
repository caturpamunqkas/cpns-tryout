"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface QRow { id: number; subtes: string; category: string; contentMd: string; active: boolean }
interface ImportResult { inserted: number; skipped: number; errors: { row: number; field: string; message: string }[] }

const SUBTES_BADGE: Record<string, string> = { TWK: "badge-twk", TIU: "badge-tiu", TKP: "badge-tkp" };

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
    <div className="max-w-4xl">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-base font-semibold">
          Bank Soal <span className="num ml-1 text-sm font-medium" style={{ color: "var(--text-3)" }}>{total}</span>
        </h2>
      </div>

      <form onSubmit={doImport} className="card mb-6 flex flex-col gap-3">
        <div className="text-sm font-semibold">Import CSV + ZIP gambar</div>
        <div className="flex flex-wrap gap-3 items-center">
          <input type="file" accept=".csv" onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)} required className="text-sm" />
          <input type="file" accept=".zip" onChange={(e) => setZipFile(e.target.files?.[0] ?? null)} className="text-sm" />
          <button type="submit" disabled={busy} className="btn btn-primary px-4">
            {busy ? "Mengimport…" : "Import"}
          </button>
        </div>
        <div className="text-xs" style={{ color: "var(--text-3)" }}>
          Template: <a href="/templates/questions-template.csv" download className="underline" style={{ color: "var(--accent)" }}>questions-template.csv</a> · gambar di-zip dengan nama file sesuai kolom images (dipisah ;)
        </div>
      </form>

      {report && (
        <div className="card mb-6" style={{ borderColor: "var(--border-strong)" }}>
          <div className="flex gap-3 text-sm flex-wrap">
            <span className="badge badge-ok">Inserted {report.inserted}</span>
            <span className="badge badge-accent">Skipped {report.skipped}</span>
            <span className={`badge ${report.errors.length ? "badge-danger" : "badge-ok"}`}>Error {report.errors.length}</span>
          </div>
          {report.errors.length > 0 && (
            <div className="mt-3 max-h-64 overflow-auto text-xs num" style={{ background: "var(--surface-raised)", borderRadius: "var(--radius-control)", padding: 12 }}>
              {report.errors.map((er, i) => (
                <div key={i} className="py-1" style={{ borderBottom: "1px solid var(--border)" }}>
                  <span style={{ color: "var(--text-3)" }}>baris {er.row}</span> · {er.field}: {er.message}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col gap-2">
        {questions.map((q) => (
          <div key={q.id} className="card flex items-center gap-3 flex-wrap" style={{ padding: "12px 20px" }}>
            <span className={`badge ${SUBTES_BADGE[q.subtes] ?? "badge-neutral"}`}>{q.subtes}</span>
            <span className="badge badge-neutral">{q.category}</span>
            <span className="text-sm flex-1 min-w-[200px]" style={{ color: "var(--text-2)" }}>
              {q.contentMd.replace(/\n/g, " ").slice(0, 80)}
            </span>
          </div>
        ))}
        {questions.length === 0 && (
          <div className="card text-sm text-center" style={{ color: "var(--text-3)", padding: 32 }}>
            Bank soal kosong. Import CSV pertama di form atas.
          </div>
        )}
      </div>

      {pages > 1 && (
        <div className="mt-4 flex gap-3 items-center text-sm">
          <button disabled={page <= 1} onClick={() => load(page - 1)} className="btn btn-secondary" style={{ minHeight: 32, padding: "0 10px", fontSize: 13, display: "inline-flex", alignItems: "center", gap: 4 }}>
            <ChevronLeft size={14} aria-hidden /> Prev
          </button>
          <span className="num" style={{ color: "var(--text-3)" }}>{page}/{pages}</span>
          <button disabled={page >= pages} onClick={() => load(page + 1)} className="btn btn-secondary" style={{ minHeight: 32, padding: "0 10px", fontSize: 13, display: "inline-flex", alignItems: "center", gap: 4 }}>
            Next <ChevronRight size={14} aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
