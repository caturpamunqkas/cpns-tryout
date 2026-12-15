"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Check, Loader2, Package as PackageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { formatRupiah } from "@/lib/format";
import { FEATURE_KEYS } from "@/lib/packages";

interface PkgRow {
  id: number;
  code: string;
  name: string;
  quota: number;
  durationDays: number | null;
  price: number;
  tagline: string | null;
  highlights: string[];
  badge: string | null;
  sortOrder: number;
  active: boolean;
  features: string[];
  usedBy: number;
}

const FEATURE_LABEL: Record<string, string> = {
  answer_key: "Kunci jawaban & skor otomatis",
  written_discussion: "Pembahasan soal tertulis",
  score_graph: "Grafik perkembangan skor",
  ai_analysis: "AI Analisis waktu & saran belajar",
};

const FEATURE_LIST: string[] = [...FEATURE_KEYS];

const EMPTY_FORM = {
  name: "",
  code: "",
  price: "0",
  quota: "10",
  durationDays: "",
  tagline: "",
  badge: "",
  sortOrder: "0",
  highlights: "",
  features: ["answer_key"] as string[],
  active: true,
};

export default function AdminPackagesClient() {
  const [packages, setPackages] = useState<PkgRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [msgOk, setMsgOk] = useState(true);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PkgRow | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<PkgRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/packages");
    if (res.ok) {
      const d = await res.json();
      setPackages(d.packages ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setFormError(null);
    setOpen(true);
  }

  function openEdit(p: PkgRow) {
    setEditing(p);
    setForm({
      name: p.name,
      code: p.code,
      price: String(p.price ?? 0),
      quota: String(p.quota),
      durationDays: p.durationDays ? String(p.durationDays) : "",
      tagline: p.tagline ?? "",
      badge: p.badge ?? "",
      sortOrder: String(p.sortOrder ?? 0),
      highlights: (p.highlights ?? []).join("\n"),
      features: p.features ?? [],
      active: p.active,
    });
    setFormError(null);
    setOpen(true);
  }

  function toggleFeature(key: string) {
    setForm((f) => ({
      ...f,
      features: f.features.includes(key) ? f.features.filter((x) => x !== key) : [...f.features, key],
    }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    const payload = {
      name: form.name,
      code: editing ? undefined : form.code || undefined,
      price: Number(form.price),
      quota: Number(form.quota),
      durationDays: form.durationDays === "" ? null : Number(form.durationDays),
      tagline: form.tagline,
      badge: form.badge,
      sortOrder: Number(form.sortOrder),
      highlights: form.highlights.split("\n").map((s) => s.trim()).filter(Boolean),
      features: form.features,
      active: form.active,
    };
    const res = await fetch(editing ? `/api/admin/packages/${editing.id}` : "/api/admin/packages", {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    setSaving(false);
    if (!res.ok) {
      setFormError(data?.error ?? `Gagal menyimpan paket (HTTP ${res.status})`);
      return;
    }
    setOpen(false);
    setMsgOk(true);
    setMsg(editing ? `Paket "${form.name}" diperbarui.` : `Paket "${form.name}" dibuat.`);
    await load();
  }

  async function remove() {
    if (!deleting) return;
    const res = await fetch(`/api/admin/packages/${deleting.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      setMsgOk(false);
      setMsg(data?.error ?? "Gagal menghapus paket");
      setDeleting(null);
      return;
    }
    setMsgOk(true);
    setMsg(`Paket "${deleting.name}" dihapus.`);
    setDeleting(null);
    await load();
  }

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Paket Tryout</h1>
          <p className="text-sm text-muted-foreground">
            Atur paket yang tampil di landing page: harga, kuota, masa berlaku, fitur, dan poin keunggulan.
          </p>
        </div>
        <Button onClick={openCreate} className="h-10 gap-2 rounded-lg px-4 font-semibold">
          <Plus className="size-4" aria-hidden />
          Buat Paket
        </Button>
      </div>

      {msg && (
        <Alert className={cn("rounded-xl", msgOk ? "border-border bg-card" : "border-danger/40")}>
          <AlertDescription>{msg}</AlertDescription>
        </Alert>
      )}

      <Card className="rounded-xl border border-border bg-card p-0 ring-0">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Paket</TableHead>
                <TableHead>Harga</TableHead>
                <TableHead>Kuota</TableHead>
                <TableHead>Masa Berlaku</TableHead>
                <TableHead>Fitur</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                    Memuat paket…
                  </TableCell>
                </TableRow>
              ) : packages.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                    Belum ada paket. Klik &quot;Buat Paket&quot; untuk menambah.
                  </TableCell>
                </TableRow>
              ) : (
                packages.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-1.5">
                          <PackageIcon className="size-3.5 text-primary" aria-hidden />
                          <span className="text-sm font-semibold text-foreground">{p.name}</span>
                          {p.badge && (
                            <Badge variant="secondary" className="bg-accent text-[10px] font-semibold text-[#1D4ED8]">
                              {p.badge}
                            </Badge>
                          )}
                        </div>
                        <span className="num text-[11px] text-muted-foreground">{p.code}</span>
                        {p.tagline && <span className="text-[11px] text-muted-foreground">{p.tagline}</span>}
                      </div>
                    </TableCell>
                    <TableCell className="num text-sm font-semibold">{formatRupiah(p.price)}</TableCell>
                    <TableCell className="num text-sm">{p.quota}x</TableCell>
                    <TableCell className="num text-sm text-muted-foreground">
                      {p.durationDays ? `${p.durationDays} hari` : "—"}
                    </TableCell>
                    <TableCell>
                      <span className="num text-xs text-muted-foreground">{p.features.length}/4 fitur</span>
                    </TableCell>
                    <TableCell>
                      {p.active ? (
                        <Badge variant="secondary" className="bg-ok-soft text-[11px] font-semibold text-ok">
                          Tampil
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="bg-secondary text-[11px] font-medium text-muted-foreground">
                          Disembunyikan
                        </Badge>
                      )}
                      <div className="num mt-1 text-[11px] text-muted-foreground">{p.usedBy} pemakai</div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1.5">
                        <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={() => openEdit(p)}>
                          <Pencil className="size-3.5" aria-hidden />
                          Ubah
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 gap-1.5 text-danger hover:text-danger"
                          onClick={() => setDeleting(p)}
                          disabled={p.usedBy > 0}
                          title={p.usedBy > 0 ? "Sudah dipakai peserta — nonaktifkan saja" : "Hapus paket"}
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Dialog buat / ubah */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">
              {editing ? `Ubah Paket ${editing.name}` : "Buat Paket Baru"}
            </DialogTitle>
            <DialogDescription>
              Paket aktif tampil di landing page dan bisa dipilih saat aktivasi peserta / voucher.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={save} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor="pkg-name">Nama Paket</Label>
                <Input
                  id="pkg-name"
                  className="h-10"
                  placeholder="Paket Pejuang Basic I"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pkg-price">Harga (Rp)</Label>
                <Input
                  id="pkg-price"
                  className="num h-10"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="29900"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value.replace(/[^\d]/g, "").slice(0, 12) })}
                  required
                />
                <p className="text-[11px] text-muted-foreground">
                  Tulis angka saja, mis. <span className="num">29900</span> (titik/koma otomatis diabaikan) → tampil{" "}
                  <span className="num font-semibold text-foreground">{formatRupiah(Number(form.price || 0))}</span>
                </p>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pkg-quota">Kuota Tryout</Label>
                <Input
                  id="pkg-quota"
                  className="num h-10"
                  type="number"
                  min={0}
                  value={form.quota}
                  onChange={(e) => setForm({ ...form, quota: e.target.value })}
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pkg-duration">Masa Berlaku (hari)</Label>
                <Input
                  id="pkg-duration"
                  className="num h-10"
                  type="number"
                  min={1}
                  placeholder="Kosong = tanpa batas"
                  value={form.durationDays}
                  onChange={(e) => setForm({ ...form, durationDays: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pkg-code">Kode Paket</Label>
                <Input
                  id="pkg-code"
                  className="num h-10"
                  placeholder="Otomatis dari nama"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  disabled={Boolean(editing)}
                />
                <p className="text-[11px] text-muted-foreground">
                  {editing ? "Kode tetap (dipakai voucher & riwayat)." : "Kosongkan untuk dibuat otomatis dari nama."}
                </p>
              </div>
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor="pkg-tagline">Tagline (opsional)</Label>
                <Input
                  id="pkg-tagline"
                  className="h-10"
                  placeholder="5–10 tryout mandiri · berlaku 3 bulan"
                  value={form.tagline}
                  onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pkg-badge">Badge (opsional)</Label>
                <Input
                  id="pkg-badge"
                  className="h-10"
                  placeholder="Paling Populer"
                  value={form.badge}
                  onChange={(e) => setForm({ ...form, badge: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pkg-sort">Urutan Tampil</Label>
                <Input
                  id="pkg-sort"
                  className="num h-10"
                  type="number"
                  value={form.sortOrder}
                  onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pkg-highlights">Poin Keunggulan (satu per baris)</Label>
              <textarea
                id="pkg-highlights"
                rows={4}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
                placeholder={"5–10 tryout mandiri\nPembahasan lengkap\nBerlaku 3 bulan"}
                value={form.highlights}
                onChange={(e) => setForm({ ...form, highlights: e.target.value })}
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label>Fitur Terbuka</Label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {FEATURE_LIST.map((f) => {
                  const active = form.features.includes(f);
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => toggleFeature(f)}
                      className={cn(
                        "flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors",
                        active
                          ? "border-primary bg-accent text-[#1D4ED8]"
                          : "border-border bg-card text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-4 shrink-0 items-center justify-center rounded border",
                          active ? "border-primary bg-primary text-white" : "border-border"
                        )}
                      >
                        {active && <Check className="size-3" aria-hidden />}
                      </span>
                      {FEATURE_LABEL[f] ?? f}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label>Status di Landing Page</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, active: true })}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-xs font-semibold transition-colors",
                    form.active ? "border-2 border-primary bg-accent-tint text-[#1D4ED8]" : "border-border bg-card text-muted-foreground"
                  )}
                >
                  Tampilkan
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, active: false })}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-xs font-semibold transition-colors",
                    !form.active ? "border-2 border-[#0F172A] bg-secondary text-foreground" : "border-border bg-card text-muted-foreground"
                  )}
                >
                  Sembunyikan
                </button>
              </div>
            </div>

            {formError && (
              <Alert variant="destructive" className="rounded-lg">
                <AlertDescription className="text-xs">{formError}</AlertDescription>
              </Alert>
            )}

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={saving} className="gap-1.5">
                {saving && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
                {editing ? "Simpan Perubahan" : "Buat Paket"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog hapus */}
      <Dialog open={deleting !== null} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Hapus paket?</DialogTitle>
            <DialogDescription>
              Paket <span className="font-semibold text-foreground">{deleting?.name}</span> ({deleting?.code}) akan
              dihapus permanen.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDeleting(null)}>
              Batal
            </Button>
            <Button variant="destructive" onClick={remove}>
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
