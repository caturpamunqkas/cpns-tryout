"use client";

import { useEffect, useState } from "react";

interface UserRow {
  id: number;
  email: string;
  name: string;
  createdAt: string;
  packages: { id: number; code: string; name: string; quotaRemaining: number; expiresAt: string | null }[];
}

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
    <main className="p-8">
      <h1 className="text-xl font-semibold mb-5">Peserta</h1>

      <form onSubmit={create} className="card flex flex-col gap-3 sm:flex-row sm:items-end mb-6">
        <label className="flex flex-col gap-1 text-sm flex-1">
          Nama
          <input value={name} onChange={(e) => setName(e.target.value)} required className="h-9 rounded px-3 bg-black/20" style={{ border: "1px solid var(--border)" }} />
        </label>
        <label className="flex flex-col gap-1 text-sm flex-1">
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="h-9 rounded px-3 bg-black/20" style={{ border: "1px solid var(--border)" }} />
        </label>
        <button type="submit" className="h-9 rounded px-4 text-sm font-medium text-white" style={{ background: "var(--accent)" }}>
          Buat Akun
        </button>
      </form>
      {msg && <div className="mb-4 badge badge-warn">{msg}</div>}

      <div className="flex flex-col gap-2">
        {users.map((u) => (
          <div key={u.id} className="card flex items-center justify-between flex-wrap gap-3">
            <div>
              <div className="text-sm font-medium">{u.name}</div>
              <div className="text-xs" style={{ color: "var(--muted)" }}>{u.email}</div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {u.packages.map((p) => (
                <span key={p.id} className="badge badge-accent">{p.name} · {p.quotaRemaining}</span>
              ))}
              {u.packages.length === 0 && <span className="badge badge-danger">Belum aktif</span>}
              <button onClick={() => setActivate({ id: u.id, email: u.email })} className="badge badge-ok" style={{ border: "none", cursor: "pointer" }}>
                Aktivasi Paket
              </button>
            </div>
          </div>
        ))}
      </div>

      {activate && (
        <div className="fixed inset-0 flex items-center justify-center p-6" style={{ background: "rgba(0,0,0,0.6)" }}>
          <div className="card w-full max-w-sm">
            <div className="text-sm font-semibold mb-1">Aktivasi paket untuk {activate.email}</div>
            <div className="flex flex-col gap-2 mt-3">
              {["lite", "basic", "pro"].map((code) => (
                <button key={code} onClick={() => doActivate(code)} className="h-9 rounded text-sm" style={{ border: "1px solid var(--border)", background: "var(--surface-raised)" }}>
                  {code} (quota {code === "lite" ? 10 : code === "basic" ? 20 : 50})
                </button>
              ))}
              <button onClick={() => setActivate(null)} className="h-9 rounded text-sm" style={{ color: "var(--muted)" }}>Batal</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
