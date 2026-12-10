"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "Login gagal");
      return;
    }
    router.push(data.redirect ?? "/app");
  }

  return (
    <main className="flex-1 flex items-center justify-center p-6">
      <form onSubmit={submit} className="card w-full max-w-sm flex flex-col gap-4">
        <div>
          <h1 className="text-lg font-semibold">Masuk</h1>
          <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>
            CPNS Tryout — akun dibuat oleh administrator.
          </p>
        </div>
        {error && <span className="badge badge-danger">{error}</span>}
        <label className="flex flex-col gap-1.5 text-sm">
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-9 rounded px-3 text-sm bg-black/20"
            style={{ border: "1px solid var(--border)" }}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          Password
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-9 rounded px-3 text-sm bg-black/20"
            style={{ border: "1px solid var(--border)" }}
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="h-9 rounded text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "var(--accent)" }}
        >
          {loading ? "Memproses…" : "Masuk"}
        </button>
      </form>
    </main>
  );
}
