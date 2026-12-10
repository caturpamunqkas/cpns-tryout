"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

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
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [activate, setActivate] = useState<{ id: number; email: string } | null>(null);

  async function load() {
    const res = await fetch("/api/admin/users");
    if (res.ok) setUsers((await res.json()).users);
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
    load();
  }

  async function doActivate(code: string) {
    if (!activate) return;
    const res = await fetch(`/api/admin/users/${activate.id}/activate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ packageCode: code }),
    });
    if (res.ok) { setActivate(null); load(); }
  }

  return (
    <div className="max-w-4xl">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-base font-semibold">
          Peserta <span className="num ml-1 text-sm font-medium" style={{ color: "var(--text-3)" }}>{users.length}</span>
        </h2>
      </div>

      {msg && (
        <div className="card mb-4 flex items-center gap-3" style={{ borderColor: "var(--warn)" }}>
          <span className="badge badge-warn">Info</span>
          <span className="text-sm num" style={{ color: "var(--text-2)" }}>{msg}</span>
        </div>
      )}

      <form onSubmit={create} className="card flex flex-col gap-3 sm:flex-row sm:items-end mb-6">
        <label className="flex flex-col gap-1.5 text-sm flex-1">
          Nama
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label className="flex flex-col gap-1.5 text-sm flex-1">
          Email
          <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <Button type="submit" className="px-4">Buat Akun</Button>
      </form>

      <div className="flex flex-col gap-2">
        {users.map((u) => (
          <div key={u.id} className="card flex items-center justify-between flex-wrap gap-3" style={{ padding: "14px 20px" }}>
            <div className="min-w-0">
              <div className="text-sm font-semibold">{u.name}</div>
              <div className="text-xs num" style={{ color: "var(--text-3)" }}>{u.email}</div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {u.packages.map((p) => (
                <span key={p.id} className="badge badge-accent">{p.name} · {p.quotaRemaining}</span>
              ))}
              {u.packages.length === 0 && <span className="badge badge-neutral">Belum aktif</span>}
              <Button variant="outline" size="sm" className="h-8 px-3 text-[13px]" onClick={() => setActivate({ id: u.id, email: u.email })}>
                Aktivasi
              </Button>
            </div>
          </div>
        ))}
        {users.length === 0 && (
          <div className="card text-sm text-center" style={{ color: "var(--text-3)", padding: 32 }}>
            Belum ada peserta. Buat akun pertama di form atas.
          </div>
        )}
      </div>

      {/* Aktivasi paket — Dialog shadcn/Base UI: focus trap, Escape, ARIA lengkap */}
      <Dialog open={activate !== null} onOpenChange={(open) => !open && setActivate(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">Aktivasi paket</DialogTitle>
            <DialogDescription className="text-xs num">{activate?.email}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            {PACKAGES.map((p) => (
              <button
                key={p.code}
                onClick={() => doActivate(p.code)}
                className="flex items-center justify-between px-4 text-sm font-medium hover:bg-muted/60"
                style={{
                  minHeight: 40,
                  borderRadius: "var(--radius-control)",
                  border: "1px solid var(--border)",
                  background: "var(--surface-raised)",
                  cursor: "pointer",
                }}
              >
                <span>{p.label}</span>
                <span className="num text-xs" style={{ color: "var(--text-3)" }}>{p.quota} tryout</span>
              </button>
            ))}
            <Button variant="outline" className="mt-2" onClick={() => setActivate(null)}>Batal</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
