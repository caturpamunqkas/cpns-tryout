"use client";

import { useEffect, useState } from "react";
import { Download, Eye, EyeOff, Pencil, Search, Trash2, Upload } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import Pagination from "@/components/ui/pagination";
import Markdown from "@/components/Markdown";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface QRow {
  id: number;
  subtes: string;
  category: string;
  subcategory: string | null;
  contentMd: string;
  images: string[];
  options: { key: string; text: string; image?: string }[];
  hots: boolean;
  answerKey: string | null;
  optionScores: Record<string, number> | null;
  discussionMd: string | null;
  active: boolean;
}
interface ImportResult {
  inserted: number;
  skipped: number;
  errors: { row: number; field: string; message: string }[];
}

const SUBTES_BADGE: Record<string, string> = {
  TWK: "bg-twk-soft text-twk",
  TIU: "bg-tiu-soft text-tiu",
  TKP: "bg-tkp-soft text-tkp",
};

export default function AdminQuestionsClient() {
  const [questions, setQuestions] = useState<QRow[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState({ ALL: 0, TWK: 0, TIU: 0, TKP: 0, ACTIVE: 0, INACTIVE: 0, HOTS: 0 });
  const [page, setPage] = useState(1);
  const [subtesFilter, setSubtesFilter] = useState<"ALL" | "TWK" | "TIU" | "TKP">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [hotsFilter, setHotsFilter] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // Import CSV Modal
  const [importOpen, setImportOpen] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [report, setReport] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);

  // View / Edit / Delete
  const [editing, setEditing] = useState<QRow | null>(null);
  const [editCat, setEditCat] = useState("");
  const [editContent, setEditContent] = useState("");
  const [editHots, setEditHots] = useState(false);
  const [deleting, setDeleting] = useState<QRow | null>(null);
  const [delErr, setDelErr] = useState<string | null>(null);
  const [viewing, setViewing] = useState<QRow | null>(null);

  useEffect(() => {
    if (search === debouncedSearch) return;
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 200);
    return () => clearTimeout(timer);
  }, [search, debouncedSearch]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      page: String(page),
      subtes: subtesFilter,
      status: statusFilter,
      ...(hotsFilter ? { hots: "1" } : {}),
    });
    if (debouncedSearch.trim()) params.set("q", debouncedSearch.trim());

    fetch(`/api/admin/questions?${params.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok || controller.signal.aborted) return;
        const data = await res.json();
        if (controller.signal.aborted) return;
        setQuestions(data.questions);
        setTotal(data.total);
        if (data.counts) setCounts(data.counts);
      })
      .catch((err) => {
        if (err?.name !== "AbortError") throw err;
      });
    return () => controller.abort();
  }, [page, subtesFilter, statusFilter, hotsFilter, debouncedSearch, reloadKey]);

  async function toggleActive(q: QRow) {
    await fetch(`/api/admin/questions/${q.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !q.active }),
    });
    setReloadKey((k) => k + 1);
  }

  async function saveEdit() {
    if (!editing) return;
    await fetch(`/api/admin/questions/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category: editCat, contentMd: editContent, hots: editHots }),
    });
    setEditing(null);
    setReloadKey((k) => k + 1);
  }

  async function doDelete() {
    if (!deleting) return;
    setDelErr(null);
    const res = await fetch(`/api/admin/questions/${deleting.id}`, { method: "DELETE" });
    if (!res.ok) {
      setDelErr((await res.json()).error ?? "Gagal hapus");
      return;
    }
    setDeleting(null);
    setReloadKey((k) => k + 1);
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
    setImportOpen(false);
    setPage(1);
    setReloadKey((k) => k + 1);
  }

  const perPage = 50;
  const pages = Math.max(1, Math.ceil(total / perPage));

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Bank Soal SKD (CSV &amp; Teks)</h1>
          <p className="text-sm text-muted-foreground">
            Kelola soal TWK, TIU, TKP sesuai format CSV existing (mendukung gambar ZIP &amp; bobot TKP 1–5).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/templates/questions-template.csv"
            download
            className={buttonVariants({ variant: "outline", className: "h-10 gap-2 rounded-lg bg-card px-3.5 font-semibold" })}
          >
            <Download className="size-4" aria-hidden />
            Template CSV
          </a>
          <Button
            onClick={() => {
              setReport(null);
              setImportOpen(true);
            }}
            className="h-10 gap-2 rounded-lg px-4 font-semibold"
          >
            <Upload className="size-4" aria-hidden />
            Import CSV + ZIP
          </Button>
        </div>
      </div>

      {report && (
        <Card className="gap-0 rounded-xl border border-border bg-card p-4 ring-0">
          <CardContent className="flex flex-col gap-3 p-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <Badge className="num border-0 bg-ok-soft text-ok">Inserted {report.inserted}</Badge>
                <Badge className="num border-0 bg-accent text-[#1D4ED8]">Skipped {report.skipped}</Badge>
                <Badge className={cn("num border-0", report.errors.length ? "bg-danger-soft text-danger" : "bg-ok-soft text-ok")}>
                  Error {report.errors.length}
                </Badge>
              </div>
              <Button variant="ghost" size="xs" onClick={() => setReport(null)}>
                Tutup Ringkasan
              </Button>
            </div>
            {report.errors.length > 0 && (
              <div className="num max-h-56 overflow-auto rounded-lg border border-border bg-background p-3 text-xs">
                {report.errors.map((er, i) => (
                  <div key={i} className="border-b border-border py-1.5 last:border-0">
                    <span className="text-muted-foreground">baris {er.row}</span> · {er.field}: {er.message}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Filter Bar */}
      <Card className="gap-0 rounded-xl border border-border bg-card px-4 py-3.5 ring-0">
        <CardContent className="flex flex-col gap-3 p-0 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "ALL", label: `Semua (${counts.ALL})` },
                { id: "TWK", label: `TWK (${counts.TWK})` },
                { id: "TIU", label: `TIU (${counts.TIU})` },
                { id: "TKP", label: `TKP (${counts.TKP})` },
              ] as const
            ).map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => {
                  setSubtesFilter(sub.id);
                  setPage(1);
                }}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                  subtesFilter === sub.id
                    ? "border-[#93C5FD] bg-accent text-[#1D4ED8]"
                    : "border-border bg-background text-muted-foreground hover:text-foreground"
                )}
              >
                {sub.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => {
                setHotsFilter((v) => !v);
                setPage(1);
              }}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                hotsFilter
                  ? "border-[#E7D28A] bg-[#FBF3DC] text-[#8A6A12]"
                  : "border-border bg-background text-muted-foreground hover:text-foreground"
              )}
            >
              HOTS ({counts.HOTS})
            </button>

            <span className="mx-1 hidden h-4 w-px bg-border sm:inline-block" aria-hidden />

            {(
              [
                { id: "ALL", label: "Semua Status" },
                { id: "ACTIVE", label: `Aktif (${counts.ACTIVE})` },
                { id: "INACTIVE", label: `Nonaktif (${counts.INACTIVE})` },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  setStatusFilter(st.id);
                  setPage(1);
                }}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  statusFilter === st.id
                    ? "border-[#93C5FD] bg-accent text-[#1D4ED8]"
                    : "border-border bg-background text-muted-foreground hover:text-foreground"
                )}
              >
                {st.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari isi soal / kode..."
              className="h-9 rounded-lg border-border bg-background pl-9"
            />
          </div>
        </CardContent>
      </Card>

      {/* Tabel Bank Soal */}
      <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 ring-0">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[80px]">Kode</TableHead>
                <TableHead className="w-[180px]">Kategori &amp; Sub</TableHead>
                <TableHead className="min-w-[260px]">Cuplikan Soal</TableHead>
                <TableHead className="w-[150px]">Skema Skor</TableHead>
                <TableHead className="w-[115px]">Pembahasan</TableHead>
                <TableHead className="w-[100px]">Status</TableHead>
                <TableHead className="w-[155px] text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {questions.map((q) => {
                const snippet = q.contentMd.replace(/\s+/g, " ").trim();
                const hasDiscussion = Boolean(q.discussionMd && q.discussionMd.trim().length > 0);
                return (
                  <TableRow key={q.id}>
                    <TableCell className="num text-xs font-semibold whitespace-nowrap text-muted-foreground">
                      #{q.id}
                    </TableCell>
                    <TableCell>
                      <div className="flex max-w-[170px] flex-col gap-1">
                        <div className="flex items-center gap-1">
                          <Badge className={cn("w-fit border-0 font-semibold", SUBTES_BADGE[q.subtes] ?? "bg-secondary")}>
                            {q.subtes}
                          </Badge>
                          {q.hots && (
                            <Badge className="border-0 bg-[#FBF3DC] px-1.5 text-[10px] font-semibold text-[#8A6A12]">
                              HOTS
                            </Badge>
                          )}
                        </div>
                        <span className="truncate text-xs font-medium text-muted-foreground" title={q.category}>
                          {q.category}
                          {q.subcategory ? ` · ${q.subcategory}` : ""}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="line-clamp-2 max-w-[420px] text-sm leading-snug text-foreground" title={snippet}>
                        {snippet}
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <span className="text-xs font-medium text-muted-foreground">
                        {q.subtes === "TKP" ? "Skala Bobot 1–5" : `Kunci ${q.answerKey ?? "-"} (+5)`}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Badge
                        variant="secondary"
                        className={cn(
                          "border-0 font-semibold",
                          hasDiscussion ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn"
                        )}
                      >
                        {hasDiscussion ? "Lengkap" : "Draft"}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Badge
                        variant="secondary"
                        className={cn(
                          "border-0 font-semibold",
                          q.active ? "bg-ok-soft text-ok" : "bg-danger-soft text-danger"
                        )}
                      >
                        {q.active ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 rounded-lg bg-card px-2.5 text-xs font-medium"
                          onClick={() => setViewing(q)}
                        >
                          Detail
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Edit soal"
                          onClick={() => {
                            setEditing(q);
                            setEditCat(q.category);
                            setEditContent(q.contentMd);
                          }}
                        >
                          <Pencil className="size-3.5" aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={q.active ? "Nonaktifkan" : "Aktifkan"}
                          onClick={() => toggleActive(q)}
                        >
                          {q.active ? <EyeOff className="size-3.5" aria-hidden /> : <Eye className="size-3.5" aria-hidden />}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Hapus soal"
                          className="text-danger hover:bg-danger-soft hover:text-danger"
                          onClick={() => {
                            setDeleting(q);
                            setDelErr(null);
                          }}
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {questions.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-12 text-left text-sm text-muted-foreground sm:text-center">
                    Bank soal kosong atau tidak ada yang cocok. Klik Import CSV + ZIP untuk menambahkan soal.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {pages > 1 && <Pagination page={page} total={total} perPage={perPage} onPageChange={(p) => setPage(p)} />}

      {/* Modal Import CSV + ZIP */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Import Bank Soal via CSV</DialogTitle>
            <DialogDescription>
              Unggah CSV + ZIP gambar (untuk soal bergambar atau opsi jawaban bergambar).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={doImport} className="flex flex-col gap-4">
            <div className="flex flex-col gap-3 rounded-xl border border-dashed border-primary/60 bg-background p-5">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="csv" className="text-xs font-semibold">
                  File CSV Soal (Wajib)
                </Label>
                <Input
                  id="csv"
                  type="file"
                  accept=".csv"
                  onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)}
                  required
                  className="h-10 bg-card pt-2"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="zip" className="text-xs font-semibold">
                  File ZIP Gambar (Opsional)
                </Label>
                <Input
                  id="zip"
                  type="file"
                  accept=".zip"
                  onChange={(e) => setZipFile(e.target.files?.[0] ?? null)}
                  className="h-10 bg-card pt-2"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5 rounded-xl border border-[#BFDBFE] bg-accent-tint p-3.5 text-xs text-[#1E3A8A]">
              <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                <span>Format Kolom CSV</span>
                <span className="flex items-center gap-3">
                  <a href="/templates/questions-template.csv" download className="underline">
                    Template CSV
                  </a>
                  <a href="/templates/contoh-bank-soal.zip" download className="underline">
                    Contoh + Gambar (ZIP)
                  </a>
                </span>
              </div>
              <span className="num text-[11px] leading-relaxed">
                subtes, category, subcategory, content_md, images, option_a..option_e, option_image_a..option_image_e,
                answer_key, option_scores, discussion_md, hots (ya/tidak — opsional)
              </span>
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setImportOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={busy} className="gap-1.5">
                <Upload className="size-3.5" aria-hidden />
                {busy ? "Mengimport…" : "Validasi & Import"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog lihat detail soal */}
      <Dialog open={viewing !== null} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle className="text-sm font-semibold">Soal #{viewing?.id}</DialogTitle>
              <Badge className={cn("border-0", SUBTES_BADGE[viewing?.subtes ?? ""] ?? "bg-secondary")}>{viewing?.subtes}</Badge>
              {viewing?.hots && (
                <Badge className="border-0 bg-[#FBF3DC] text-[#8A6A12]">HOTS</Badge>
              )}
              <Badge variant="secondary" className="border-0">
                {viewing?.category}
                {viewing?.subcategory ? ` · ${viewing.subcategory}` : ""}
              </Badge>
            </div>
          </DialogHeader>
          <div className="flex flex-col gap-4 text-sm">
            <Markdown content={viewing?.contentMd ?? ""} images={viewing?.images ?? []} />
            <Separator />
            <div>
              <div className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Pilihan Jawaban
              </div>
              <div className="flex flex-col gap-1.5">
                {(viewing?.options ?? []).map((o) => {
                  const isKey = viewing?.subtes === "TKP" ? false : viewing?.answerKey === o.key;
                  const score = viewing?.optionScores?.[o.key];
                  return (
                    <div
                      key={o.key}
                      className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 ${
                        isKey || score === 5 ? "border-ok bg-ok-soft/40" : "border-border"
                      }`}
                    >
                      <span className="shrink-0 text-xs font-semibold text-muted-foreground">{o.key}.</span>
                      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                        {o.text && <span>{o.text}</span>}
                        {o.image && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={`/api/media/questions/${o.image}`}
                            alt={`Gambar pilihan ${o.key}`}
                            className="max-h-24 w-auto max-w-full self-start rounded-md border border-border bg-card object-contain"
                          />
                        )}
                      </span>
                      {isKey && <Badge className="shrink-0 border-0 bg-ok-soft text-ok">Kunci</Badge>}
                      {viewing?.subtes === "TKP" && score != null && (
                        <Badge variant="secondary" className="num shrink-0 border-0">
                          {score} poin
                        </Badge>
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
                  <div className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Pembahasan
                  </div>
                  <div className="rounded-lg bg-background p-3">
                    <Markdown content={viewing.discussionMd} />
                  </div>
                </div>
              </>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setViewing(null)}>
              Tutup
            </Button>
            <Button
              onClick={() => {
                if (viewing) {
                  setEditing(viewing);
                  setEditCat(viewing.category);
                  setEditContent(viewing.contentMd);
                  setEditHots(viewing.hots);
                }
                setViewing(null);
              }}
            >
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
            <DialogDescription className="num text-xs">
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
                className="min-h-40 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs">
              <input
                type="checkbox"
                checked={editHots}
                onChange={(e) => setEditHots(e.target.checked)}
                className="size-4 accent-[#B45309]"
              />
              <span className="font-semibold text-foreground">Tandai soal HOTS</span>
              <span className="text-muted-foreground">(Higher Order Thinking Skills)</span>
            </label>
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
            <DialogDescription className="num text-xs">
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
