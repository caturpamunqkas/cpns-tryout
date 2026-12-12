"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, FileText, Search, Trash2, Upload } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import Pagination from "@/components/ui/pagination";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface Guide {
  id: number;
  title: string;
  filename: string;
  sizeBytes: number;
  uploadedAt: string;
  visible: boolean;
}

export default function AdminGuidesClient() {
  const [guides, setGuides] = useState<Guide[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState({ ALL: 0, VISIBLE: 0, HIDDEN: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [visFilter, setVisFilter] = useState<"ALL" | "VISIBLE" | "HIDDEN">("ALL");
  const [reloadKey, setReloadKey] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);

  // Modal Upload PDF
  const [uploadOpen, setUploadOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Dialog Hapus
  const [deleting, setDeleting] = useState<Guide | null>(null);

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
      visibility: visFilter,
    });
    if (debouncedSearch.trim()) params.set("q", debouncedSearch.trim());

    fetch(`/api/admin/guides?${params.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok || controller.signal.aborted) return;
        const data = await res.json();
        if (controller.signal.aborted) return;
        setGuides(data.guides);
        setTotal(data.total);
        if (data.counts) setCounts(data.counts);
      })
      .catch((err) => {
        if (err?.name !== "AbortError") throw err;
      });
    return () => controller.abort();
  }, [page, visFilter, debouncedSearch, reloadKey]);

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setMsg(null);
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("title", title);
    const res = await fetch("/api/admin/guides", { method: "POST", body: fd });
    const data = await res.json();
    setUploading(false);
    if (!res.ok) {
      setMsg(data.error ?? "Gagal mengunggah PDF");
      return;
    }
    setTitle("");
    setFile(null);
    setUploadOpen(false);
    setPage(1);
    setReloadKey((k) => k + 1);
  }

  async function toggleVisible(g: Guide) {
    await fetch(`/api/admin/guides/${g.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visible: !g.visible }),
    });
    setReloadKey((k) => k + 1);
  }

  async function doDelete() {
    if (!deleting) return;
    await fetch(`/api/admin/guides/${deleting.id}`, { method: "DELETE" });
    setDeleting(null);
    setReloadKey((k) => k + 1);
  }

  const fmt = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;
  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Panduan PDF</h1>
          <p className="text-sm text-muted-foreground">
            Unggah dokumen kisi-kisi resmi CPNS agar dapat diakses peserta di Ruang Tryout.
          </p>
        </div>
        <Button onClick={() => setUploadOpen(true)} className="h-10 gap-2 rounded-lg px-4 font-semibold">
          <Upload className="size-4" aria-hidden />
          Upload Panduan PDF
        </Button>
      </div>

      {msg && (
        <Alert className="rounded-xl border-border bg-card">
          <AlertDescription>{msg}</AlertDescription>
        </Alert>
      )}

      {/* Filter Bar */}
      <Card className="gap-0 rounded-xl border border-border bg-card px-4 py-3.5 ring-0">
        <CardContent className="flex flex-col gap-3 p-0 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full md:w-80">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul atau nama file PDF..."
              className="h-9 rounded-lg border-border bg-background pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "ALL", label: `Semua (${counts.ALL})` },
                { id: "VISIBLE", label: `Tampil (${counts.VISIBLE})` },
                { id: "HIDDEN", label: `Disembunyikan (${counts.HIDDEN})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setVisFilter(f.id);
                  setPage(1);
                }}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                  visFilter === f.id
                    ? "border-[#93C5FD] bg-accent text-[#1D4ED8]"
                    : "border-border bg-background text-muted-foreground hover:text-foreground"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Tabel Panduan PDF */}
      <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 ring-0">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[260px]">Panduan</TableHead>
                <TableHead className="w-[120px]">Ukuran</TableHead>
                <TableHead className="w-[190px]">Diunggah</TableHead>
                <TableHead className="w-[140px]">Status</TableHead>
                <TableHead className="w-[170px] text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {guides.map((g) => (
                <TableRow key={g.id}>
                  <TableCell>
                    <div className="flex max-w-[320px] items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                        <FileText className="size-4" aria-hidden />
                      </span>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="truncate text-sm font-semibold text-foreground">{g.title}</span>
                        <span className="num truncate text-xs text-muted-foreground">{g.filename}</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="num whitespace-nowrap text-xs font-medium text-muted-foreground">
                    {fmt(g.sizeBytes)}
                  </TableCell>
                  <TableCell className="num whitespace-nowrap text-xs text-muted-foreground">
                    {fmtDate(g.uploadedAt)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <Badge
                      variant="secondary"
                      className={cn(
                        "border-0 font-semibold",
                        g.visible ? "bg-ok-soft text-ok" : "bg-danger-soft text-danger"
                      )}
                    >
                      {g.visible ? "Tampil" : "Disembunyikan"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5">
                      <a
                        href={`/api/media/guides/${g.filename}`}
                        target="_blank"
                        rel="noreferrer"
                        className={buttonVariants({ variant: "outline", size: "sm", className: "h-8 rounded-lg bg-card px-2.5 text-xs font-medium" })}
                      >
                        Lihat
                      </a>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={g.visible ? "Sembunyikan" : "Tampilkan"}
                        onClick={() => toggleVisible(g)}
                      >
                        {g.visible ? <EyeOff className="size-3.5" aria-hidden /> : <Eye className="size-3.5" aria-hidden />}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Hapus panduan"
                        className="text-danger hover:bg-danger-soft hover:text-danger"
                        onClick={() => setDeleting(g)}
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {guides.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-12 text-left text-sm text-muted-foreground sm:text-center">
                    Tidak ada panduan yang cocok. Klik Upload Panduan PDF untuk menambahkan dokumen.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Pagination page={page} total={total} perPage={10} onPageChange={(p) => setPage(p)} />

      {/* Modal Upload PDF */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Upload Panduan PDF</DialogTitle>
            <DialogDescription>
              Unggah file PDF resmi kisi-kisi atau panduan tryout agar dapat diunduh peserta.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={upload} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="guide-title">Judul Panduan</Label>
              <Input
                id="guide-title"
                className="h-10"
                placeholder="Kisi-Kisi SKD PermenPAN-RB Terbaru"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5 rounded-xl border border-dashed border-primary/60 bg-background p-4">
              <Label htmlFor="guide-file" className="text-xs font-semibold">
                File PDF (Wajib)
              </Label>
              <Input
                id="guide-file"
                type="file"
                accept=".pdf"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                required
                className="h-10 bg-card pt-2"
              />
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setUploadOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={uploading} className="gap-1.5">
                <Upload className="size-3.5" aria-hidden />
                {uploading ? "Mengunggah…" : "Upload PDF"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog konfirmasi hapus panduan */}
      <Dialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">Hapus panduan?</DialogTitle>
            <DialogDescription className="text-xs">{deleting?.title}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setDeleting(null)}>Batal</Button>
            <Button variant="destructive" onClick={doDelete}>Hapus</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
