"use client";

import { useEffect, useState } from "react";
import { UserPlus, KeyRound, Trash2, Pencil } from "lucide-react";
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

export default function AdminUsersClient() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [activate, setActivate] = useState<{ id: number; email: string } | null>(null);
  const [reset, setReset] = useState<{ id: number; email: string } | null>(null);
  const [resetting, setResetting] = useState(false);
  const [newPassword, setNewPassword] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: number; name: string; email: string } | null>(null);
  const [editName, setEditName] = useState("");
  const [deleting, setDeleting] = useState<{ id: number; name: string; email: string } | null>(null);

  async function load(p = 1) {
    const res = await fetch(`/api/admin/users?page=${p}`);
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users);
      setTotal(data.total);
      setPage(data.page);
    }
  }
  useEffect(() => { load(); }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, name }),
    });
    const data = await res.json();
    if (!res.ok) { setMsg(data.error); return; }
    setMsg(`Peserta dibuat. Password sementara: ${data.tempPassword}`);
    setEmail(""); setName("");
    load(1);
  }

  async function doActivate(code: string) {
    if (!activate) return;
    const res = await fetch(`/api/admin/users/${activate.id}/activate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ packageCode: code }),
    });
    if (res.ok) { setActivate(null); load(page); }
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
    load(page);
  }

  async function doDelete() {
    if (!deleting) return;
    const res = await fetch(`/api/admin/users/${deleting.id}`, { method: "DELETE" });
    if (!res.ok) { setMsg((await res.json()).error ?? "Gagal hapus"); setDeleting(null); return; }
    setDeleting(null);
    load(page);
  }

  return (
    <div className="max-w-4xl flex flex-col gap-5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-semibold">
          Peserta <span className="num ml-1 text-sm font-medium text-muted-foreground">{total}</span>
        </h2>
      </div>

      {msg && (
        <Alert>
          <AlertDescription className="num">{msg}</AlertDescription>
        </Alert>
      )}

      <Card size="sm">
        <CardContent>
          <form onSubmit={create} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex flex-col gap-1.5 flex-1">
              <Label htmlFor="new-name">Nama</Label>
              <Input id="new-name" className="h-10" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="flex flex-col gap-1.5 flex-1">
              <Label htmlFor="new-email">Email</Label>
              <Input id="new-email" type="email" className="h-10" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <Button type="submit" className="h-10 gap-2 w-full sm:w-auto">
              <UserPlus className="size-4" aria-hidden />
              Buat Akun
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="py-0 overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Peserta</TableHead>
                <TableHead>Paket</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <div className="text-sm font-semibold truncate">{u.name}</div>
                    <div className="text-xs num text-muted-foreground truncate">{u.email}</div>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1.5 flex-wrap">
                      {u.packages.map((p) => (
                        <Badge key={p.id} className="bg-accent text-accent-foreground ring-0 num">
                          {p.name} · {p.quotaRemaining}
                        </Badge>
                      ))}
                      {u.packages.length === 0 && <Badge variant="secondary">Belum aktif</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end items-center gap-1">
                      <Button variant="outline" size="sm" onClick={() => setActivate({ id: u.id, email: u.email })}>
                        Aktivasi
                      </Button>
                      <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground" onClick={() => { setNewPassword(null); setReset({ id: u.id, email: u.email }); }}>
                        <KeyRound className="size-3.5" aria-hidden />
                        Reset Password
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label="Edit nama" onClick={() => { setEditing({ id: u.id, name: u.name, email: u.email }); setEditName(u.name); }}>
                        <Pencil className="size-4" aria-hidden />
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label="Hapus peserta" className="text-danger hover:text-danger" onClick={() => setDeleting({ id: u.id, name: u.name, email: u.email })}>
                        <Trash2 className="size-4" aria-hidden />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {users.length === 0 && (
                <TableRow>
                  <TableCell colSpan={3} className="py-10 text-center text-sm text-muted-foreground">
                    Belum ada peserta. Buat akun pertama di form atas.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Pagination page={page} total={total} perPage={10} onPageChange={(p) => load(p)} />

      <Dialog open={activate !== null} onOpenChange={(open) => !open && setActivate(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">Aktivasi paket</DialogTitle>
            <DialogDescription className="text-xs num">{activate?.email}</DialogDescription>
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
                <span className="num text-xs text-muted-foreground">{p.quota} tryout</span>
              </Button>
            ))}
            <Button variant="ghost" className="mt-1" onClick={() => setActivate(null)}>Batal</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reset password — konfirmasi lalu tampilkan password baru sekali */}
      <Dialog open={reset !== null} onOpenChange={(open) => !open && setReset(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">Reset password</DialogTitle>
            <DialogDescription className="text-xs num">
              {newPassword ? "Password baru peserta:" : reset?.email}
            </DialogDescription>
          </DialogHeader>

          {newPassword ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-center rounded-md bg-secondary px-4 py-5">
                <span className="num text-xl font-semibold tracking-wide select-all">{newPassword}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Salin dan berikan ke peserta. Password ini tidak akan ditampilkan lagi.
              </p>
              <DialogFooter>
                <Button variant="outline" onClick={() => { setReset(null); setNewPassword(null); }}>Tutup</Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">
                Password lama peserta akan diganti dengan password acak baru.
              </p>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setReset(null)}>Batal</Button>
                <Button onClick={doReset} disabled={resetting}>
                  {resetting ? "Meriset…" : "Reset & buat baru"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
      {/* Dialog edit nama */}
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">Edit nama peserta</DialogTitle>
            <DialogDescription className="text-xs num">{editing?.email}</DialogDescription>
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

      {/* Dialog konfirmasi hapus peserta */}
      <Dialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">Hapus peserta?</DialogTitle>
            <DialogDescription className="text-xs num">
              {deleting?.name} ({deleting?.email}) — semua riwayat tryout & paket akan dihapus permanen.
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
