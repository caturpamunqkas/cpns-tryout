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
    <main className="flex-1 flex items-center justify-center p-6" style={{ background: "var(--bg)" }}>
      <div className="w-full flex flex-col gap-4" style={{ maxWidth: 380 }}>
        {/* Hero: identitas produk */}
        <div className="card-hero text-center">
          <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.01em" }}>CPNS Tryout</div>
          <div className="text-sm mt-1" style={{ color: "rgba(255,255,255,0.8)" }}>
            Simulasi CAT SKD — TWK · TIU · TKP
          </div>
        </div>

        <form onSubmit={submit} className="card flex flex-col gap-4">
          {error && <span className="badge badge-danger self-start">{error}</span>}
          <label className="flex flex-col gap-1.5 text-sm">
            Email
            <input
              className="field"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            Password
            <input
              className="field"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button type="submit" disabled={loading} className="btn btn-primary w-full">
            {loading ? "Memproses…" : "Masuk"}
          </button>
          <div className="text-xs text-center" style={{ color: "var(--text-3)" }}>
            Akun dibuat oleh administrator.
          </div>
        </form>
      </div>
    </main>
  );
}
