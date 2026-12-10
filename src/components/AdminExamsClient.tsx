"use client";

import { useEffect, useState } from "react";
import { Plus, CalendarClock, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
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
  config: { twk: { count: number; durationMin: number }; tiu: { count: number; durationMin: number }; tkp: { count: number; durationMin: number } };
}

export default function AdminExamsClient() {
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [editing, setEditing] = useState<ExamRow | null>(null);
  const [opensAt, setOpensAt] = useState("");
  const [closesAt, setClosesAt] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [saving, setSaving] = useState(false);

  async function load(p = 1) {
    const res = await fetch(`/api/admin/exams?page=${p}`);
    if (res.ok) {
      const data = await res.json();
      setExams(data.exams);
      setTotal(data.total);
      setPage(data.page);
    }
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
    setTitle(""); setSlug(""); load(1);
  }

  async function toggle(exam: ExamRow) {
    await fetch(`/api/admin/exams/${exam.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published: !exam.published }),
    });
    load(page);
  }

  function openEdit(exam: ExamRow) {
    setEditing(exam);
    setOpensAt(exam.opensAt ? toLocalInput(exam.opensAt) : "");
    setClosesAt(exam.closesAt ? toLocalInput(exam.closesAt) : "");
    setAccessCode(exam.accessCode ?? "");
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
      }),
    });
    setSaving(false);
    if (!res.ok) { setMsg((await res.json()).error ?? "Gagal menyimpan"); return; }
    setEditing(null);
    load(page);
  }

  const toLocalInput = (iso: string) => {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  const fmtWhen = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : null;

  return (
    <div className="max-w-4xl flex flex-col gap-5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-semibold">
          Tryout <span className="num ml-1 text-sm font-medium text-muted-foreground">{total}</span>
        </h2>
      </div>

      {msg && (
        <Alert>
          <AlertDescription>{msg}</AlertDescription>
        </Alert>
      )}

      <Card size="sm">
        <CardContent>
          <form onSubmit={create} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex flex-col gap-1.5 flex-1">
              <Label htmlFor="exam-title">Judul</Label>
              <Input id="exam-title" className="h-10" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div className="flex flex-col gap-1.5 flex-1">
              <Label htmlFor="exam-slug">Slug</Label>
              <Input id="exam-slug" className="h-10" placeholder="tryout-1" value={slug} onChange={(e) => setSlug(e.target.value)} required />
            </div>
            <Button type="submit" className="h-10 gap-2 w-full sm:w-auto">
              <Plus className="size-4" aria-hidden />
              Buat Tryout
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="py-0 overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tryout</TableHead>
                <TableHead>Komposisi</TableHead>
                <TableHead>Jadwal & Kode</TableHead>
                <TableHead className="text-right">Status & Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {exams.map((e) => (
                <TableRow key={e.id}>
                  <TableCell>
                    <div className="text-sm font-semibold">{e.title}</div>
                    <div className="text-xs num text-muted-foreground">{e.slug} · {e.attempts} attempt</div>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1.5 flex-wrap">
                      <Badge className="bg-twk text-primary-foreground ring-0">TWK {e.config.twk.count}</Badge>
                      <Badge className="bg-tiu text-primary-foreground ring-0">TIU {e.config.tiu.count}</Badge>
                      <Badge className="bg-tkp text-primary-foreground ring-0">TKP {e.config.tkp.count}</Badge>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1.5 flex-wrap">
                      {e.accessCode && (
                        <Badge variant="secondary" className="ring-0 num">
                          <KeyRound className="size-3 mr-1" aria-hidden />
                          {e.accessCode}
                        </Badge>
                      )}
                      {(e.opensAt || e.closesAt) && (
                        <Badge variant="secondary" className="ring-0 num">
                          <CalendarClock className="size-3 mr-1" aria-hidden />
                          {fmtWhen(e.opensAt) ?? "…"} → {fmtWhen(e.closesAt) ?? "…"}
                        </Badge>
                      )}
                      {!e.accessCode && !e.opensAt && !e.closesAt && (
                        <span className="text-xs text-muted-foreground">Selalu terbuka</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end items-center gap-1">
                      <Button variant="outline" size="sm" onClick={() => openEdit(e)}>
                        Jadwal & Kode
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toggle(e)}
                        className={e.published ? "border-ok/40 text-ok" : "text-muted-foreground"}
                      >
                        {e.published ? "Published" : "Draft"}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {exams.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="py-10 text-center text-sm text-muted-foreground">
                    Belum ada tryout. Buat tryout pertama di form atas.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Pagination page={page} total={total} perPage={10} onPageChange={(p) => load(p)} />

      {/* Dialog jadwal + kode akses */}
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">Jadwal & Kode Akses</DialogTitle>
            <DialogDescription className="text-xs num">{editing?.title}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="opensAt" className="text-xs">Dibuka (kosong = selalu)</Label>
              <Input id="opensAt" type="datetime-local" className="h-10 num" value={opensAt} onChange={(e) => setOpensAt(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="closesAt" className="text-xs">Ditutup (kosong = selalu)</Label>
              <Input id="closesAt" type="datetime-local" className="h-10 num" value={closesAt} onChange={(e) => setClosesAt(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="accessCode" className="text-xs">Kode akses (kosong = tanpa kode)</Label>
              <Input id="accessCode" className="h-10 num uppercase" placeholder="mis. NASIONAL12" value={accessCode} onChange={(e) => setAccessCode(e.target.value)} />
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
