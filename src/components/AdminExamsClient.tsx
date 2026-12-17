"use client";

import { useEffect, useState } from "react";
import { CalendarClock, KeyRound, Plus, Search, ShieldAlert, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import Pagination from "@/components/ui/pagination";
import { DEFAULT_EXAM_CONFIG, examMode, hotsCount, type ExamMode } from "@/lib/config";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface ExamRow {
  id: number;
  slug: string;
  title: string;
  description: string;
  published: boolean;
  attempts: number;
  opensAt: string | null;
  closesAt: string | null;
  accessCode: string | null;
  config: {
    twk: { count: number; durationMin: number };
    tiu: { count: number; durationMin: number };
    tkp: { count: number; durationMin: number };
    strictMode?: boolean;
    mode?: ExamMode;
    hotsPercent?: number;
  };
}

export default function AdminExamsClient() {
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState({ ALL: 0, PUBLISHED: 0, DRAFT: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PUBLISHED" | "DRAFT">("ALL");
  const [reloadKey, setReloadKey] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);

  // Modal Buat Tryout
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false); // true = slug diedit manual, berhenti ikut judul
  const [createMode, setCreateMode] = useState<ExamMode>("casual");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  // Jumlah soal per subtes — default dari DEFAULT_EXAM_CONFIG (30/35/45)
  const [countTwk, setCountTwk] = useState(DEFAULT_EXAM_CONFIG.twk.count);
  const [countTiu, setCountTiu] = useState(DEFAULT_EXAM_CONFIG.tiu.count);
  const [countTkp, setCountTkp] = useState(DEFAULT_EXAM_CONFIG.tkp.count);
  const [hotsPercent, setHotsPercent] = useState(0);

  // Modal Pengaturan Tryout
  const [editing, setEditing] = useState<ExamRow | null>(null);
  const [opensAt, setOpensAt] = useState("");
  const [closesAt, setClosesAt] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [editMode, setEditMode] = useState<ExamMode>("casual");
  const [editHotsPercent, setEditHotsPercent] = useState(0);
  const [saving, setSaving] = useState(false);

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
      status: statusFilter,
    });
    if (debouncedSearch.trim()) params.set("q", debouncedSearch.trim());

    fetch(`/api/admin/exams?${params.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok || controller.signal.aborted) return;
        const data = await res.json();
        if (controller.signal.aborted) return;
        setExams(data.exams);
        setTotal(data.total);
        if (data.counts) setCounts(data.counts);
      })
      .catch((err) => {
        if (err?.name !== "AbortError") throw err;
      });
    return () => controller.abort();
  }, [page, statusFilter, debouncedSearch, reloadKey]);

  /** Slugify: huruf kecil, spasi/simbol -> "-", rapatkan dan potong tepinya. */
  const slugify = (v: string) =>
    v
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "") // buang aksen
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setCreateError(null);
    setCreating(true);
    const finalSlug = slug || slugify(title); // jaga-jaga bila slug kosong
    const res = await fetch("/api/admin/exams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        slug: finalSlug,
        mode: createMode,
        config: {
          twk: { ...DEFAULT_EXAM_CONFIG.twk, count: countTwk },
          tiu: { ...DEFAULT_EXAM_CONFIG.tiu, count: countTiu },
          tkp: { ...DEFAULT_EXAM_CONFIG.tkp, count: countTkp },
          hotsPercent,
        },
      }),
    });
    const data = await res.json().catch(() => null);
    setCreating(false);
    if (!res.ok) {
      // Tampilkan alasan gagal di dalam dialog (tidak tersembunyi di halaman).
      setCreateError(data?.error ?? `Gagal membuat paket tryout (HTTP ${res.status})`);
      return;
    }
    setTitle("");
    setSlug("");
    setSlugTouched(false);
    setCreateMode("casual");
    setCountTwk(DEFAULT_EXAM_CONFIG.twk.count);
    setCountTiu(DEFAULT_EXAM_CONFIG.tiu.count);
    setCountTkp(DEFAULT_EXAM_CONFIG.tkp.count);
    setHotsPercent(0);
    setCreateOpen(false);
    setPage(1);
    setReloadKey((k) => k + 1);
  }

  async function toggle(exam: ExamRow) {
    await fetch(`/api/admin/exams/${exam.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published: !exam.published }),
    });
    setReloadKey((k) => k + 1);
  }

  function openEdit(exam: ExamRow) {
    setEditing(exam);
    setOpensAt(exam.opensAt ? toLocalInput(exam.opensAt) : "");
    setClosesAt(exam.closesAt ? toLocalInput(exam.closesAt) : "");
    setAccessCode(exam.accessCode ?? "");
    setEditMode(examMode(exam.config ?? {}));
    setEditHotsPercent(exam.config?.hotsPercent ?? 0);
  }

  async function saveEvent() {
    if (!editing) return;
    setSaving(true);
    setMsg(null);
    const res = await fetch(`/api/admin/exams/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        opensAt: opensAt || null,
        closesAt: closesAt || null,
        accessCode: accessCode || null,
        mode: editMode,
        hotsPercent: editHotsPercent,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      setMsg((await res.json()).error ?? "Gagal menyimpan");
      return;
    }
    setEditing(null);
    setReloadKey((k) => k + 1);
  }

  const toLocalInput = (iso: string) => {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  const fmtWhen = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : null;

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Paket Tryout &amp; Jadwal</h1>
          <p className="text-sm text-muted-foreground">
            Atur sesi tryout CAT SKD, jadwal buka/tutup, dan kode akses peserta.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="h-10 gap-2 rounded-lg px-4 font-semibold">
          <Plus className="size-4" aria-hidden />
          Buat Tryout Baru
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
              placeholder="Cari judul atau slug tryout..."
              className="h-9 rounded-lg border-border bg-background pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "ALL", label: `Semua (${counts.ALL})` },
                { id: "PUBLISHED", label: `Published (${counts.PUBLISHED})` },
                { id: "DRAFT", label: `Draft (${counts.DRAFT})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setStatusFilter(f.id);
                  setPage(1);
                }}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                  statusFilter === f.id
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

      {/* Tabel Paket Tryout */}
      <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 ring-0">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[220px]">Tryout</TableHead>
                <TableHead className="w-[240px]">Komposisi Soal</TableHead>
                <TableHead className="min-w-[210px]">Jadwal &amp; Kode</TableHead>
                <TableHead className="w-[120px]">Status</TableHead>
                <TableHead className="w-[220px] text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {exams.map((e) => {
                const totalDur = e.config.twk.durationMin + e.config.tiu.durationMin + e.config.tkp.durationMin;
                return (
                  <TableRow key={e.id}>
                    <TableCell>
                      <div className="flex max-w-[260px] flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-semibold text-foreground">{e.title}</span>
                          {examMode(e.config ?? {}) === "resmi" ? (
                            <Badge variant="secondary" className="gap-1 border-0 bg-[#0F172A] text-[10px] font-semibold text-white">
                              <ShieldAlert className="size-3" aria-hidden />
                              Resmi
                            </Badge>
                          ) : examMode(e.config ?? {}) === "ketat" ? (
                            <Badge variant="secondary" className="gap-1 border-0 bg-danger-soft text-[10px] font-semibold text-danger">
                              <ShieldAlert className="size-3" aria-hidden />
                              Ketat
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="gap-1 border-0 bg-secondary text-[10px] font-medium text-muted-foreground">
                              <ShieldCheck className="size-3" aria-hidden />
                              Kasual
                            </Badge>
                          )}
                        </div>
                        <span className="num flex flex-wrap items-center gap-1.5 truncate text-xs text-muted-foreground">
                          {e.slug} · {e.attempts} attempt
                          {(e.config?.hotsPercent ?? 0) > 0 && (
                            <Badge className="num border-0 bg-[#FBF3DC] font-semibold text-[#8A6A12]">
                              HOTS {e.config.hotsPercent}%
                            </Badge>
                          )}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-1.5">
                          <Badge className="border-0 bg-twk-soft font-semibold text-twk">TWK {e.config.twk.count}</Badge>
                          <Badge className="border-0 bg-tiu-soft font-semibold text-tiu">TIU {e.config.tiu.count}</Badge>
                          <Badge className="border-0 bg-tkp-soft font-semibold text-tkp">TKP {e.config.tkp.count}</Badge>
                        </div>
                        <span className="num text-[11px] text-muted-foreground">Total {totalDur} menit</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        {e.accessCode && (
                          <Badge variant="secondary" className="num w-fit border-0 bg-accent font-semibold text-[#1D4ED8]">
                            <KeyRound className="mr-1 size-3" aria-hidden />
                            {e.accessCode}
                          </Badge>
                        )}
                        {(e.opensAt || e.closesAt) && (
                          <span className="num inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <CalendarClock className="size-3.5 shrink-0" aria-hidden />
                            <span>
                              {fmtWhen(e.opensAt) ?? "…"} → {fmtWhen(e.closesAt) ?? "…"}
                            </span>
                          </span>
                        )}
                        {!e.accessCode && !e.opensAt && !e.closesAt && (
                          <span className="text-xs text-muted-foreground">Selalu terbuka</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Badge
                        variant="secondary"
                        className={cn(
                          "border-0 font-semibold",
                          e.published ? "bg-ok-soft text-ok" : "bg-secondary text-muted-foreground"
                        )}
                      >
                        {e.published ? "Published" : "Draft"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 rounded-lg bg-card px-2.5 text-xs font-medium"
                          onClick={() => openEdit(e)}
                        >
                          Pengaturan
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => toggle(e)}
                          className={cn(
                            "h-8 rounded-lg px-2.5 text-xs font-semibold",
                            e.published
                              ? "border-[#A7F3D0] bg-ok-soft text-ok hover:bg-ok-soft"
                              : "bg-card text-foreground"
                          )}
                        >
                          {e.published ? "Tarik Draft" : "Publish"}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {exams.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-12 text-left text-sm text-muted-foreground sm:text-center">
                    Tidak ada paket tryout yang cocok. Klik Buat Tryout Baru untuk menambahkan sesi.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Pagination page={page} total={total} perPage={10} onPageChange={(p) => setPage(p)} />

      {/* Modal Buat Tryout */}
      <Dialog
        open={createOpen}
        onOpenChange={(o) => {
          setCreateOpen(o);
          if (!o) {
            setCreateError(null);
            setSlugTouched(false);
            setTitle("");
            setSlug("");
          }
        }}
      >
        <DialogContent className="sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Buat Paket Tryout Baru</DialogTitle>
            <DialogDescription>
              Tambahkan sesi simulasi CAT SKD baru. Pengaturan jadwal &amp; kode akses bisa diatur setelah dibuat.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={create} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="exam-title">Judul Tryout</Label>
              <Input
                id="exam-title"
                className="h-10"
                placeholder="Tryout SKD Nasional #4"
                value={title}
                onChange={(e) => {
                  const v = e.target.value;
                  setTitle(v);
                  if (!slugTouched) setSlug(slugify(v)); // slug ikut judul selama belum diedit manual
                }}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="exam-slug">Slug URL</Label>
              <Input
                id="exam-slug"
                className="num h-10"
                placeholder="tryout-skd-nasional-4"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(slugify(e.target.value));
                }}
                required
              />
              <p className="text-[11px] leading-snug text-muted-foreground">
                Otomatis dari judul (spasi jadi <span className="num">-</span>). Bisa diubah manual.
                {slugTouched && (
                  <button
                    type="button"
                    className="ml-1 font-semibold text-primary hover:underline"
                    onClick={() => {
                      setSlugTouched(false);
                      setSlug(slugify(title));
                    }}
                  >
                    Ikuti judul lagi
                  </button>
                )}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Label>Jumlah Soal per Subtes</Label>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="flex flex-col gap-1">
                  <Label htmlFor="count-twk" className="text-[11px] font-semibold text-twk">TWK</Label>
                  <Input
                    id="count-twk"
                    type="number"
                    min={0}
                    className="num h-10"
                    value={countTwk}
                    onChange={(e) => setCountTwk(Math.max(0, Number(e.target.value) || 0))}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor="count-tiu" className="text-[11px] font-semibold text-tiu">TIU</Label>
                  <Input
                    id="count-tiu"
                    type="number"
                    min={0}
                    className="num h-10"
                    value={countTiu}
                    onChange={(e) => setCountTiu(Math.max(0, Number(e.target.value) || 0))}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor="count-tkp" className="text-[11px] font-semibold text-tkp">TKP</Label>
                  <Input
                    id="count-tkp"
                    type="number"
                    min={0}
                    className="num h-10"
                    value={countTkp}
                    onChange={(e) => setCountTkp(Math.max(0, Number(e.target.value) || 0))}
                  />
                </div>
              </div>
              <p className="text-[11px] leading-snug text-muted-foreground">
                Soal diacak dari bank sesuai subtes. Isi 0 untuk melewati subtes tersebut.
              </p>
              <div className="flex flex-col gap-2 border-t border-border pt-3">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="hots-percent" className="text-xs font-semibold">
                    Sisipkan soal HOTS (%)
                  </Label>
                  <span className="num text-xs font-semibold text-primary">
                    {hotsPercent}% · ≈{hotsCount(countTwk, hotsPercent)}/{hotsCount(countTiu, hotsPercent)}/{hotsCount(countTkp, hotsPercent)} soal
                  </span>
                </div>
                <Input
                  id="hots-percent"
                  type="number"
                  min={0}
                  max={100}
                  step={5}
                  className="num h-10"
                  value={hotsPercent}
                  onChange={(e) => setHotsPercent(Math.min(100, Math.max(0, Math.round(Number(e.target.value) || 0))))}
                />
                <p className="text-[11px] leading-snug text-muted-foreground">
                  Persentase soal HOTS per subtes (dibulatkan ke soal terdekat). Total HOTS untuk tryout ini ≈{" "}
                  <strong className="num text-foreground">
                    {hotsCount(countTwk, hotsPercent) + hotsCount(countTiu, hotsPercent) + hotsCount(countTkp, hotsPercent)}
                  </strong>{" "}
                  dari {countTwk + countTiu + countTkp} soal. Isi 0 = acak tanpa komposisi HOTS. Pastikan bank soal
                  HOTS mencukupi tiap subtes.
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Label>Mode Tryout</Label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {(
                  [
                    { key: "casual", label: "Kasual", desc: "Timer per subtes, urutan TWK→TIU→TKP, pengawasan ringan.", icon: "shield" },
                    { key: "ketat", label: "Ketat", desc: "Seperti kasual + wajib fullscreen, auto-selesai pada 3× pindah tab.", icon: "alert" },
                    { key: "resmi", label: "Resmi", desc: "SKD 674/2026: 100 menit satu blok, 110 soal bebas dijawab urutan apa pun, pengawasan ketat.", icon: "badge" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setCreateMode(m.key)}
                    className={cn(
                      "flex flex-col gap-1 rounded-xl border p-3 text-left transition-colors",
                      createMode === m.key
                        ? m.key === "resmi"
                          ? "border-2 border-[#0F172A] bg-secondary"
                          : m.key === "ketat"
                            ? "border-2 border-[#DC2626] bg-danger-tint"
                            : "border-2 border-primary bg-accent-tint"
                        : "border-border bg-card hover:bg-secondary/60"
                    )}
                  >
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 text-xs font-semibold",
                        m.key === "resmi" ? "text-[#0F172A]" : m.key === "ketat" ? "text-danger" : "text-primary"
                      )}
                    >
                      {m.key === "casual" ? (
                        <ShieldCheck className="size-3.5" aria-hidden />
                      ) : (
                        <ShieldAlert className="size-3.5" aria-hidden />
                      )}
                      Mode {m.label}
                    </span>
                    <span className="text-[11px] leading-snug text-muted-foreground">{m.desc}</span>
                  </button>
                ))}
              </div>
            </div>
            {createError && (
              <Alert variant="destructive" className="rounded-lg">
                <AlertDescription className="text-xs">{createError}</AlertDescription>
              </Alert>
            )}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={creating} className="gap-1.5">
                <Plus className="size-3.5" aria-hidden />
                {creating ? "Menyimpan…" : "Buat Tryout"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog pengaturan mode, jadwal + kode akses */}
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">Pengaturan Tryout (Mode, Jadwal &amp; Kode)</DialogTitle>
            <DialogDescription className="num text-xs">{editing?.title}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs">Mode Ujian</Label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { key: "casual", label: "Kasual" },
                    { key: "ketat", label: "Ketat" },
                    { key: "resmi", label: "Resmi" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setEditMode(m.key)}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-semibold transition-colors",
                      editMode === m.key
                        ? m.key === "resmi"
                          ? "border-2 border-[#0F172A] bg-secondary text-foreground"
                          : m.key === "ketat"
                            ? "border-2 border-[#DC2626] bg-danger-tint text-danger"
                            : "border-2 border-primary bg-accent-tint text-[#1D4ED8]"
                        : "border-border bg-card text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {m.key === "casual" ? (
                      <ShieldCheck className="size-3.5 shrink-0" aria-hidden />
                    ) : (
                      <ShieldAlert className="size-3.5 shrink-0" aria-hidden />
                    )}
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="editHotsPercent" className="text-xs">
                Sisipkan soal HOTS (%) — 0 = tanpa komposisi HOTS
              </Label>
              <Input
                id="editHotsPercent"
                type="number"
                min={0}
                max={100}
                step={5}
                className="num h-10"
                value={editHotsPercent}
                onChange={(e) => setEditHotsPercent(Math.min(100, Math.max(0, Math.round(Number(e.target.value) || 0))))}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="opensAt" className="text-xs">Dibuka (kosong = selalu)</Label>
              <Input id="opensAt" type="datetime-local" className="num h-10" value={opensAt} onChange={(e) => setOpensAt(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="closesAt" className="text-xs">Ditutup (kosong = selalu)</Label>
              <Input id="closesAt" type="datetime-local" className="num h-10" value={closesAt} onChange={(e) => setClosesAt(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="accessCode" className="text-xs">Kode akses (kosong = tanpa kode)</Label>
              <Input id="accessCode" className="num h-10 uppercase" placeholder="mis. NASIONAL12" value={accessCode} onChange={(e) => setAccessCode(e.target.value)} />
            </div>
            <DialogFooter className="gap-2">
              <Button variant="ghost" onClick={() => setEditing(null)}>Batal</Button>
              <Button onClick={saveEvent} disabled={saving}>
                {saving ? "Menyimpan…" : "Simpan"}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
