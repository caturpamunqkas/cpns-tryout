"use client";

import { useEffect, useState } from "react";
import { Check, Copy, KeyRound, MessageSquare, Pencil, Plus, Search, Trash2, UserPlus } from "lucide-react";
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
import { cn } from "@/lib/utils";

interface UserRow {
  id: number;
  email: string;
  name: string;
  createdAt: string;
  packages: { id: number; code: string; name: string; quotaRemaining: number; expiresAt: string | null }[];
}

const PACKAGES = [
  { code: "lite", label: "Lite", quota: 10 },
  { code: "basic", label: "Basic", quota: 20 },
  { code: "pro", label: "Pro", quota: 50 },
];

const PACKAGE_BADGE: Record<string, string> = {
  lite: "bg-accent text-[#1D4ED8]",
  basic: "bg-secondary text-foreground",
  pro: "bg-ok-soft text-ok",
};

export default function AdminUsersClient() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState({ all: 0, lite: 0, basic: 0, pro: 0, none: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [planFilter, setPlanFilter] = useState<"all" | "lite" | "basic" | "pro" | "none">("all");
  const [reloadKey, setReloadKey] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // Modal Generate Akun Manual
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [initialPkg, setInitialPkg] = useState<string>("lite");
  const [creating, setCreating] = useState(false);
  const [createdCreds, setCreatedCreds] = useState<{ name: string; email: string; tempPassword: string; pkgCode: string } | null>(null);

  // Dialogs lain
  const [activate, setActivate] = useState<{ id: number; email: string } | null>(null);
  const [reset, setReset] = useState<{ id: number; email: string } | null>(null);
  const [resetting, setResetting] = useState(false);
  const [newPassword, setNewPassword] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: number; name: string; email: string } | null>(null);
  const [editName, setEditName] = useState("");
  const [deleting, setDeleting] = useState<{ id: number; name: string; email: string } | null>(null);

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
      plan: planFilter,
    });
    if (debouncedSearch.trim()) params.set("q", debouncedSearch.trim());

    fetch(`/api/admin/users?${params.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok || controller.signal.aborted) return;
        const data = await res.json();
        if (controller.signal.aborted) return;
        setUsers(data.users);
        setTotal(data.total);
        if (data.counts) setCounts(data.counts);
      })
      .catch((err) => {
        if (err?.name !== "AbortError") throw err;
      });
    return () => controller.abort();
  }, [page, planFilter, debouncedSearch, reloadKey]);

  async function handleGenerateUser(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setMsg(null);
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, name }),
    });
    const data = await res.json();
    if (!res.ok) {
      setCreating(false);
      setMsg(data.error ?? "Gagal membuat akun");
      return;
    }

    if (initialPkg !== "none") {
      await fetch(`/api/admin/users/${data.id}/activate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageCode: initialPkg }),
      });
    }

    setCreating(false);
    setCreatedCreds({ name, email: data.email, tempPassword: data.tempPassword, pkgCode: initialPkg });
    setEmail("");
    setName("");
    setPage(1);
    setReloadKey((k) => k + 1);
  }

  async function copyText(text: string, uid?: number) {
    try {
      await navigator.clipboard.writeText(text);
      if (uid != null) {
        setCopiedId(uid);
        setTimeout(() => setCopiedId((prev) => (prev === uid ? null : prev)), 2000);
      }
      setMsg("Teks pesan WhatsApp disalin ke clipboard.");
    } catch {
      setMsg(text);
    }
  }

  async function doActivate(code: string) {
    if (!activate) return;
    const res = await fetch(`/api/admin/users/${activate.id}/activate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ packageCode: code }),
    });
    if (res.ok) {
      setActivate(null);
      setReloadKey((k) => k + 1);
    }
  }

  async function doReset() {
    if (!reset) return;
    setResetting(true);
    setNewPassword(null);
    const res = await fetch(`/api/admin/users/${reset.id}/reset-password`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error ?? "Gagal reset password");
      setReset(null);
    } else {
      setNewPassword(data.tempPassword);
    }
    setResetting(false);
  }

  async function saveEdit() {
    if (!editing) return;
    await fetch(`/api/admin/users/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: editName }),
    });
    setEditing(null);
    setReloadKey((k) => k + 1);
  }

  async function doDelete() {
    if (!deleting) return;
    const res = await fetch(`/api/admin/users/${deleting.id}`, { method: "DELETE" });
    if (!res.ok) {
      setMsg((await res.json()).error ?? "Gagal hapus");
      setDeleting(null);
      return;
    }
    setDeleting(null);
    setReloadKey((k) => k + 1);
  }

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Manajemen Akun &amp; Kuota Peserta</h1>
          <p className="text-sm text-muted-foreground">
            Generate akun manual dan atur kuota tryout pembeli paket Lite, Basic, dan Pro via WhatsApp.
          </p>
        </div>
        <Button
          onClick={() => {
            setCreatedCreds(null);
            setCreateOpen(true);
          }}
          className="h-10 gap-2 rounded-lg px-4 font-semibold"
        >
          <UserPlus className="size-4" aria-hidden />
          Generate Akun Manual
        </Button>
      </div>

      {/* 4 Kartu KPI */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Card className="gap-0 rounded-xl border border-border bg-card px-4 py-3.5 ring-0 sm:px-5 sm:py-4">
          <CardContent className="flex flex-col gap-1.5 p-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Total Peserta</span>
              <Badge variant="secondary" className="shrink-0 border-0 bg-ok-soft text-[11px] font-semibold text-ok">
                Live
              </Badge>
            </div>
            <span className="num text-2xl font-bold tracking-tight text-foreground">{counts.all}</span>
            <span className="text-xs text-muted-foreground">Terdaftar di database</span>
          </CardContent>
        </Card>
        <Card className="gap-0 rounded-xl border border-border bg-card px-4 py-3.5 ring-0 sm:px-5 sm:py-4">
          <CardContent className="flex flex-col gap-1.5 p-0">
            <span className="text-xs font-medium text-muted-foreground">Lite (10x)</span>
            <span className="num text-2xl font-bold tracking-tight text-foreground">{counts.lite}</span>
            <span className="text-xs text-muted-foreground">Akun paket aktif</span>
          </CardContent>
        </Card>
        <Card className="gap-0 rounded-xl border border-border bg-card px-4 py-3.5 ring-0 sm:px-5 sm:py-4">
          <CardContent className="flex flex-col gap-1.5 p-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Basic (20x)</span>
              <Badge variant="secondary" className="shrink-0 border-0 bg-accent text-[11px] font-semibold text-[#1D4ED8]">
                Populer
              </Badge>
            </div>
            <span className="num text-2xl font-bold tracking-tight text-foreground">{counts.basic}</span>
            <span className="text-xs text-muted-foreground">Akun paket aktif</span>
          </CardContent>
        </Card>
        <Card className="gap-0 rounded-xl border border-border bg-card px-4 py-3.5 ring-0 sm:px-5 sm:py-4">
          <CardContent className="flex flex-col gap-1.5 p-0">
            <span className="text-xs font-medium text-muted-foreground">Pro (50x)</span>
            <span className="num text-2xl font-bold tracking-tight text-foreground">{counts.pro}</span>
            <span className="text-xs text-muted-foreground">AI Analisis aktif</span>
          </CardContent>
        </Card>
      </div>

      {msg && (
        <Alert className="rounded-xl border-border bg-card">
          <AlertDescription className="num">{msg}</AlertDescription>
        </Alert>
      )}

      {/* Filter Toolbar */}
      <Card className="gap-0 rounded-xl border border-border bg-card px-4 py-3.5 ring-0">
        <CardContent className="flex flex-col gap-3 p-0 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full md:w-80">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau email peserta..."
              className="h-9 rounded-lg border-border bg-background pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: `Semua (${counts.all})` },
                { id: "lite", label: `Lite 10x (${counts.lite})` },
                { id: "basic", label: `Basic 20x (${counts.basic})` },
                { id: "pro", label: `Pro 50x (${counts.pro})` },
                { id: "none", label: `Belum Aktif (${counts.none})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setPlanFilter(f.id);
                  setPage(1);
                }}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                  planFilter === f.id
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

      {/* Tabel Peserta */}
      <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 ring-0">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[220px]">Peserta</TableHead>
                <TableHead className="w-[150px]">Paket</TableHead>
                <TableHead className="w-[190px]">Kuota Tryout</TableHead>
                <TableHead className="w-[140px]">Status</TableHead>
                <TableHead className="w-[270px] text-right">Aksi Cepat</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => {
                const pkg = u.packages[0];
                const pkgMeta = PACKAGES.find((p) => p.code === pkg?.code);
                const maxQ = pkgMeta ? Math.max(pkgMeta.quota, pkg?.quotaRemaining ?? 0) : pkg?.quotaRemaining ?? 0;
                const pct = maxQ > 0 && pkg ? Math.min(100, Math.round((pkg.quotaRemaining / maxQ) * 100)) : 0;
                const isExhausted = Boolean(pkg && pkg.quotaRemaining <= 0);
                const waInfo = `Halo ${u.name}, akun LulusCPNS Anda aktif (Email: ${u.email}${pkg ? `, Paket: ${pkg.name}, Sisa kuota: ${pkg.quotaRemaining}x` : ""}). Silakan login di ${typeof window !== "undefined" ? window.location.origin : ""}/login`;

                return (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="flex max-w-[260px] flex-col gap-0.5">
                        <span className="truncate text-sm font-semibold text-foreground">{u.name}</span>
                        <span className="num truncate text-xs text-muted-foreground">{u.email}</span>
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {pkg ? (
                        <Badge
                          variant="secondary"
                          className={cn("border-0 font-semibold", PACKAGE_BADGE[pkg.code] ?? "bg-accent text-[#1D4ED8]")}
                        >
                          {pkg.name} · {maxQ}x
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="border-0 font-medium text-muted-foreground">
                          Belum Aktif
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {pkg ? (
                        <div className="flex w-36 flex-col gap-1.5">
                          <span className="num text-xs font-medium text-foreground">
                            {pkg.quotaRemaining} / {maxQ}x tersisa
                          </span>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                            <div
                              className={cn("h-full rounded-full transition-all", isExhausted ? "bg-destructive" : "bg-primary")}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {!pkg ? (
                        <Badge variant="secondary" className="border-0 font-medium text-muted-foreground">
                          Menunggu Aktivasi
                        </Badge>
                      ) : isExhausted ? (
                        <Badge variant="secondary" className="border-0 bg-danger-soft font-semibold text-danger">
                          Kuota Habis
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="border-0 bg-ok-soft font-semibold text-ok">
                          Aktif
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 gap-1.5 rounded-lg bg-card px-2.5 text-xs font-medium"
                          onClick={() => copyText(waInfo, u.id)}
                        >
                          {copiedId === u.id ? <Check className="size-3.5 text-ok" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                          Salin WA
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 rounded-lg border-[#BFDBFE] bg-accent px-2.5 text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
                          onClick={() => setActivate({ id: u.id, email: u.email })}
                        >
                          + Kuota
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Reset password"
                          onClick={() => {
                            setNewPassword(null);
                            setReset({ id: u.id, email: u.email });
                          }}
                        >
                          <KeyRound className="size-3.5" aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Edit nama"
                          onClick={() => {
                            setEditing({ id: u.id, name: u.name, email: u.email });
                            setEditName(u.name);
                          }}
                        >
                          <Pencil className="size-3.5" aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Hapus peserta"
                          className="text-danger hover:bg-danger-soft hover:text-danger"
                          onClick={() => setDeleting({ id: u.id, name: u.name, email: u.email })}
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {users.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-12 text-left text-sm text-muted-foreground sm:text-center">
                    Tidak ada peserta yang cocok dengan filter.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Pagination page={page} total={total} perPage={10} onPageChange={(p) => setPage(p)} />

      {/* Modal Generate Akun Manual */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Generate Akun Peserta Manual</DialogTitle>
            <DialogDescription>
              Buat kredensial peserta baru dan aktifkan kuota paket sesuai konfirmasi WhatsApp.
            </DialogDescription>
          </DialogHeader>

          {createdCreds ? (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2 rounded-xl border border-[#A7F3D0] bg-ok-soft p-4">
                <div className="text-sm font-semibold text-ok">Akun Berhasil Dibuat</div>
                <div className="num text-xs leading-relaxed text-foreground">
                  Nama: <strong>{createdCreds.name}</strong>
                  <br />
                  Email: <strong>{createdCreds.email}</strong>
                  <br />
                  Password Sementara: <strong>{createdCreds.tempPassword}</strong>
                  <br />
                  Paket: <strong>{createdCreds.pkgCode.toUpperCase()}</strong>
                </div>
              </div>
              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={() => setCreateOpen(false)}>
                  Tutup
                </Button>
                <Button
                  className="gap-1.5"
                  onClick={() =>
                    copyText(
                      `Halo ${createdCreds.name}, akun LulusCPNS Anda sudah siap!\nEmail: ${createdCreds.email}\nPassword: ${createdCreds.tempPassword}\nPaket: ${createdCreds.pkgCode.toUpperCase()}\nLogin di: ${window.location.origin}/login`
                    )
                  }
                >
                  <MessageSquare className="size-3.5" aria-hidden />
                  Salin Format Pesan WA
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <form onSubmit={handleGenerateUser} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="new-name">Nama Lengkap Peserta</Label>
                <Input id="new-name" className="h-10" value={name} onChange={(e) => setName(e.target.value)} required placeholder="Rina Kusumawati" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="new-email">Email Login</Label>
                <Input id="new-email" type="email" className="h-10" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="rina@email.com" />
              </div>

              <div className="flex flex-col gap-2">
                <Label>Pilih Kuota Paket Awal</Label>
                <div className="grid grid-cols-3 gap-2">
                  {PACKAGES.map((p) => {
                    const active = initialPkg === p.code;
                    return (
                      <button
                        key={p.code}
                        type="button"
                        onClick={() => setInitialPkg(p.code)}
                        className={cn(
                          "flex flex-col items-start rounded-xl border p-3 text-left transition-colors",
                          active ? "border-2 border-primary bg-accent-tint" : "border-border bg-card hover:bg-secondary"
                        )}
                      >
                        <span className={cn("text-xs font-semibold", active ? "text-[#1D4ED8]" : "text-foreground")}>
                          {p.label}
                        </span>
                        <span className="num text-sm font-semibold text-foreground">{p.quota}x Tryout</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <DialogFooter className="gap-2">
                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" disabled={creating} className="gap-1.5">
                  <Plus className="size-3.5" aria-hidden />
                  {creating ? "Membuat…" : "Buat Akun & Password"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog Aktivasi / Tambah Kuota */}
      <Dialog open={activate !== null} onOpenChange={(open) => !open && setActivate(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">Aktivasi / Tambah Kuota Paket</DialogTitle>
            <DialogDescription className="num text-xs">{activate?.email}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            {PACKAGES.map((p) => (
              <Button
                key={p.code}
                variant="outline"
                onClick={() => doActivate(p.code)}
                className="h-10 justify-between px-4 font-medium"
              >
                <span>{p.label}</span>
                <span className="num text-xs text-muted-foreground">+{p.quota} tryout</span>
              </Button>
            ))}
            <Button variant="ghost" className="mt-1" onClick={() => setActivate(null)}>
              Batal
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reset Password */}
      <Dialog open={reset !== null} onOpenChange={(open) => !open && setReset(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">Reset Password</DialogTitle>
            <DialogDescription className="num text-xs">
              {newPassword ? "Password baru peserta:" : reset?.email}
            </DialogDescription>
          </DialogHeader>
          {newPassword ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-center rounded-lg bg-secondary px-4 py-5">
                <span className="num select-all text-xl font-semibold tracking-wide">{newPassword}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Salin dan kirimkan ke peserta via WhatsApp. Password ini hanya ditampilkan sekali.
              </p>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => {
                    setReset(null);
                    setNewPassword(null);
                  }}
                >
                  Tutup
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">
                Password lama peserta akan diganti dengan password acak baru.
              </p>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setReset(null)}>
                  Batal
                </Button>
                <Button onClick={doReset} disabled={resetting}>
                  {resetting ? "Meriset…" : "Reset & Buat Baru"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Nama */}
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">Edit Nama Peserta</DialogTitle>
            <DialogDescription className="num text-xs">{editing?.email}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-name" className="text-xs">Nama</Label>
            <Input id="edit-name" className="h-10" value={editName} onChange={(e) => setEditName(e.target.value)} />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setEditing(null)}>Batal</Button>
            <Button onClick={saveEdit}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Konfirmasi Hapus */}
      <Dialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">Hapus peserta?</DialogTitle>
            <DialogDescription className="num text-xs">
              {deleting?.name} ({deleting?.email}) — semua riwayat tryout &amp; paket akan dihapus permanen.
            </DialogDescription>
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
