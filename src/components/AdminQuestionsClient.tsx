"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Upload, Pencil, Trash2, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import Markdown from "@/components/Markdown";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface QRow {
  id: number;
  subtes: string;
  category: string;
  subcategory: string | null;
  contentMd: string;
  images: string[];
  options: { key: string; text: string }[];
  answerKey: string | null;
  optionScores: Record<string, number> | null;
  discussionMd: string | null;
  active: boolean;
}
interface ImportResult { inserted: number; skipped: number; errors: { row: number; field: string; message: string }[] }

const SUBTES_BADGE: Record<string, string> = {
  TWK: "bg-twk-soft text-twk",
  TIU: "bg-tiu-soft text-tiu",
  TKP: "bg-tkp-soft text-tkp",
};

export default function AdminQuestionsClient() {
  const [questions, setQuestions] = useState<QRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [report, setReport] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<QRow | null>(null);
  const [editCat, setEditCat] = useState("");
  const [editContent, setEditContent] = useState("");
  const [deleting, setDeleting] = useState<QRow | null>(null);
  const [delErr, setDelErr] = useState<string | null>(null);
  const [viewing, setViewing] = useState<QRow | null>(null);

  async function load(p = 1) {
    const res = await fetch(`/api/admin/questions?page=${p}`);
    const data = await res.json();
    setQuestions(data.questions);
    setTotal(data.total);
    setPage(data.page);
  }
  useEffect(() => { load(); }, []);

  async function toggleActive(q: QRow) {
    await fetch(`/api/admin/questions/${q.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !q.active }),
    });
    load(page);
  }

  async function saveEdit() {
    if (!editing) return;
    await fetch(`/api/admin/questions/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category: editCat, contentMd: editContent }),
    });
    setEditing(null);
    load(page);
  }

  async function doDelete() {
    if (!deleting) return;
    setDelErr(null);
    const res = await fetch(`/api/admin/questions/${deleting.id}`, { method: "DELETE" });
    if (!res.ok) { setDelErr((await res.json()).error ?? "Gagal hapus"); return; }
    setDeleting(null);
    load(page);
  }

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
    <div className="max-w-5xl flex flex-col gap-5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-semibold">
          Bank Soal <span className="num ml-1 text-sm font-medium text-muted-foreground">{total}</span>
        </h2>
      </div>

      <Card size="sm">
        <CardContent className="flex flex-col gap-3">
          <div className="text-sm font-semibold">Import CSV + ZIP gambar</div>
          <form onSubmit={doImport} className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-3 items-end">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="csv" className="text-xs">CSV</Label>
                <Input id="csv" type="file" accept=".csv" onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)} required className="h-10 pt-2" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="zip" className="text-xs">ZIP gambar (opsional)</Label>
                <Input id="zip" type="file" accept=".zip" onChange={(e) => setZipFile(e.target.files?.[0] ?? null)} className="h-10 pt-2" />
              </div>
              <Button type="submit" disabled={busy} className="h-10 gap-2">
                <Upload className="size-4" aria-hidden />
                {busy ? "Mengimport…" : "Import"}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Template:{" "}
              <a href="/templates/questions-template.csv" download className="underline underline-offset-2 text-primary">
                questions-template.csv
              </a>{" "}
              · gambar di-zip dengan nama file sesuai kolom images (dipisah ;)
            </p>
          </form>
        </CardContent>
      </Card>

      {report && (
        <Card size="sm">
          <CardContent className="flex flex-col gap-3">
            <div className="flex gap-2 flex-wrap">
              <Badge className="bg-ok-soft text-ok ring-0 num">Inserted {report.inserted}</Badge>
              <Badge className="bg-accent text-accent-foreground ring-0 num">Skipped {report.skipped}</Badge>
              <Badge className={`${report.errors.length ? "bg-danger-soft text-danger" : "bg-ok-soft text-ok"} ring-0 num`}>
                Error {report.errors.length}
              </Badge>
            </div>
            {report.errors.length > 0 && (
              <div className="max-h-64 overflow-auto rounded-md bg-secondary p-3 text-xs num">
                {report.errors.map((er, i) => (
                  <div key={i} className="py-1 border-b border-border/70 last:border-0">
                    <span className="text-muted-foreground">baris {er.row}</span> · {er.field}: {er.message}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card className="py-0 overflow-hidden">
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-20">Subtes</TableHead>
                <TableHead className="w-36">Kategori</TableHead>
                <TableHead>Soal</TableHead>
                <TableHead className="w-16 text-center">Status</TableHead>
                <TableHead className="w-28 text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {questions.map((q) => (
                <TableRow key={q.id}>
                  <TableCell>
                    <Badge className={`${SUBTES_BADGE[q.subtes] ?? "bg-secondary"} ring-0`}>{q.subtes}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="ring-0">{q.category}</Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {q.contentMd.replace(/\n/g, " ").slice(0, 90)}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant="secondary" className={`ring-0 ${q.active ? "bg-ok-soft text-ok" : "bg-danger-soft text-danger"}`}>
                      {q.active ? "Aktif" : "Nonaktif"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon-sm" aria-label="Lihat detail" onClick={() => setViewing(q)}>
                        <Eye className="size-4" aria-hidden />
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label="Edit soal" onClick={() => { setEditing(q); setEditCat(q.category); setEditContent(q.contentMd); }}>
                        <Pencil className="size-4" aria-hidden />
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label={q.active ? "Nonaktifkan" : "Aktifkan"} onClick={() => toggleActive(q)}>
                        {q.active ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label="Hapus soal" className="text-danger hover:text-danger" onClick={() => { setDeleting(q); setDelErr(null); }}>
                        <Trash2 className="size-4" aria-hidden />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {questions.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-sm text-muted-foreground">
                    Bank soal kosong. Import CSV pertama di form atas.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {pages > 1 && (
        <div className="flex gap-3 items-center text-sm">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => load(page - 1)} className="gap-1">
            <ChevronLeft className="size-4" aria-hidden /> Prev
          </Button>
          <span className="num text-muted-foreground">{page}/{pages}</span>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => load(page + 1)} className="gap-1">
            Next <ChevronRight className="size-4" aria-hidden />
          </Button>
        </div>
      )}

      {/* Dialog lihat detail soal */}
      <Dialog open={viewing !== null} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center gap-2 flex-wrap">
              <DialogTitle className="text-sm font-semibold">Soal #{viewing?.id}</DialogTitle>
              <Badge className={`${SUBTES_BADGE[viewing?.subtes ?? ""] ?? "bg-secondary"} ring-0`}>{viewing?.subtes}</Badge>
              <Badge variant="secondary" className="ring-0">{viewing?.category}{viewing?.subcategory ? ` · ${viewing.subcategory}` : ""}</Badge>
            </div>
          </DialogHeader>
          <div className="flex flex-col gap-4 text-sm">
            <div>
              <Markdown content={viewing?.contentMd ?? ""} images={viewing?.images ?? []} />
            </div>
            <Separator />
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Pilihan Jawaban</div>
              <div className="flex flex-col gap-1.5">
                {(viewing?.options ?? []).map((o) => {
                  const isKey = viewing?.subtes === "TKP" ? false : viewing?.answerKey === o.key;
                  const score = viewing?.optionScores?.[o.key];
                  return (
                    <div
                      key={o.key}
                      className={`flex items-center gap-2.5 rounded-md border px-3 py-2 ${
                        isKey || score === 5 ? "border-ok bg-ok-soft/40" : "border-border"
                      }`}
                    >
                      <span className="text-xs font-semibold text-muted-foreground shrink-0">{o.key}.</span>
                      <span className="flex-1 min-w-0">{o.text}</span>
                      {isKey && <Badge className="bg-ok-soft text-ok ring-0 shrink-0">Kunci</Badge>}
                      {viewing?.subtes === "TKP" && score != null && (
                        <Badge variant="secondary" className="ring-0 num shrink-0">{score} poin</Badge>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            {viewing?.discussionMd && (
              <>
                <Separator />
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Pembahasan</div>
                  <div className="rounded-md bg-secondary p-3">
                    <Markdown content={viewing.discussionMd} />
                  </div>
                </div>
              </>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setViewing(null)}>Tutup</Button>
            <Button onClick={() => { if (viewing) { setEditing(viewing); setEditCat(viewing.category); setEditContent(viewing.contentMd); } setViewing(null); }}>
              Edit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog edit soal */}
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">Edit Soal #{editing?.id}</DialogTitle>
            <DialogDescription className="text-xs num">
              {editing?.subtes} · aktifkan/nonaktifkan dari tabel
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-cat" className="text-xs">Kategori</Label>
              <Input id="edit-cat" className="h-10" value={editCat} onChange={(e) => setEditCat(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-content" className="text-xs">Soal (Markdown)</Label>
              <textarea
                id="edit-content"
                className="min-h-40 w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
              />
            </div>
            <DialogFooter className="gap-2">
              <Button variant="ghost" onClick={() => setEditing(null)}>Batal</Button>
              <Button onClick={saveEdit}>Simpan</Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog konfirmasi hapus soal */}
      <Dialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">Hapus soal #{deleting?.id}?</DialogTitle>
            <DialogDescription className="text-xs num">
              {delErr ?? "Soal akan dihapus permanen. Tidak bisa dibatalkan."}
            </DialogDescription>
          </DialogHeader>
          {!delErr && (
            <DialogFooter className="gap-2">
              <Button variant="ghost" onClick={() => setDeleting(null)}>Batal</Button>
              <Button variant="destructive" onClick={doDelete}>Hapus</Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
