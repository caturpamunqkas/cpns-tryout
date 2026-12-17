"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, MessageSquare, Sparkles } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import BrandMark from "@/components/BrandMark";
import WaNumberLink from "@/components/WaNumberLink";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("error");
    if (!code) return;
    const messages: Record<string, string> = {
      google_config: "Login Google belum dikonfigurasi. Masuk dengan email & password atau hubungi admin.",
      google_denied: "Login Google dibatalkan.",
      google_state: "Sesi login Google kedaluwarsa. Coba lagi.",
      google_unverified: "Email Google kamu belum terverifikasi.",
    };
    setError(messages[code] ?? "Login Google gagal. Coba lagi atau masuk dengan email & password.");
  }, []);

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
    <div className="grid min-h-screen grid-cols-1 bg-card lg:grid-cols-2">
      {/* ── Panel Kiri: Dark Branding & AI Insight ───── */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0F172A] to-[#1E3A8A] p-12 text-white lg:flex">
        <div className="pointer-events-none absolute top-10 right-10 size-64 rounded-full bg-[#3B82F6]/20 blur-2xl" aria-hidden />
        <svg className="pointer-events-none absolute right-6 bottom-8 h-48 w-[520px] text-[#60A5FA]/30" viewBox="0 0 520 192" fill="none" aria-hidden>
          <path d="M0 160 C150 40 300 175 440 65 C485 30 505 12 520 0" stroke="currentColor" strokeWidth="2" />
        </svg>

        <Link href="/" className="relative w-fit">
          <BrandMark label="LulusCPNS" dark />
        </Link>

        <div className="relative flex max-w-[520px] flex-col gap-6">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#334155] bg-[#1E293B] px-3 py-1.5 text-xs font-semibold text-[#93C5FD]">
            <Sparkles className="size-3.5" aria-hidden />
            Simulasi CAT SKD · AI Analisis
          </span>
          <h1 className="text-4xl leading-tight font-semibold tracking-tight text-white">
            Ukur Kesiapan SKD &amp; Temukan Bottleneck Waktu dengan AI
          </h1>
          <p className="text-[15px] leading-relaxed text-[#CBD5E1]">
            Masuk ke akun tryout Anda untuk mengerjakan simulasi CAT 110 soal dan membaca rekomendasi perbaikan berbasis durasi per soal.
          </p>

          <div className="flex flex-col gap-3 rounded-2xl border border-[#334155] bg-[#1E293B]/90 p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-white">TIU · Tes Logika (Silogisme)</span>
              <span className="num rounded-full bg-[#451A03] px-2.5 py-0.5 text-xs font-semibold text-[#FCD34D]">
                1m 42d / soal · Lambat
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#CBD5E1]">
              Saran AI: Fokus teknik diagram Venn &amp; eliminasi 2 langkah agar sesi TIU lebih hemat ±12 menit.
            </p>
          </div>
        </div>

        <p className="relative text-xs text-[#94A3B8]">
          CAT BKN 110 Soal · TWK 65 · TIU 80 · TKP 166
        </p>
      </div>

      {/* ── Panel Kanan: Form Masuk ──────────────────── */}
      <main className="flex flex-col items-center justify-center bg-background p-6 sm:p-10 lg:bg-card">
        <div className="mb-6 w-full max-w-[420px] lg:hidden">
          <Link href="/" className="inline-flex">
            <BrandMark label="LulusCPNS" />
          </Link>
        </div>

        <div className="flex w-full max-w-[420px] flex-col gap-6 rounded-2xl border border-border bg-card p-6 shadow-xs lg:border-0 lg:p-0 lg:shadow-none">
          <div className="flex flex-col gap-2">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">Masuk ke Akun Anda</h2>
            <p className="text-sm text-muted-foreground">
              Masuk dengan akun yang dibuatkan tim kami, atau daftar mandiri menggunakan akun Google.
            </p>
          </div>

          <form onSubmit={submit} className="flex flex-col gap-4">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                required
                autoComplete="email"
                placeholder="nama@email.com"
                className="h-10"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="h-10 pr-10"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                </button>
              </div>
            </div>

            <Button type="submit" disabled={loading} className="h-11 w-full font-semibold">
              {loading ? "Memproses…" : "Masuk ke Panel"}
            </Button>
          </form>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" aria-hidden />
            <span>atau</span>
            <span className="h-px flex-1 bg-border" aria-hidden />
          </div>

          <div className="flex flex-col gap-2">
            <a
              href="/api/auth/google"
              className={buttonVariants({ variant: "outline", className: "h-11 w-full gap-2.5 bg-card font-semibold" })}
            >
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              Masuk dengan Google
            </a>
            <p className="text-xs leading-relaxed text-muted-foreground">
              <span className="font-semibold text-foreground">Belum punya akun?</span> Daftar mandiri dengan Google —
              akun peserta dibuat otomatis tanpa perlu password.
            </p>
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4">
            <div className="text-sm font-semibold text-foreground">Lupa password atau butuh kuota?</div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Hubungi admin kami via WhatsApp untuk reset password, aktivasi paket, atau pertanyaan lain seputar akun.
            </p>
            <WaNumberLink
              message="Halo Admin LulusCPNS, saya butuh bantuan akun tryout CPNS."
              className={buttonVariants({ variant: "outline", size: "sm", className: "h-9 w-full gap-2 bg-card font-semibold" })}
            >
              <MessageSquare data-icon="inline-start" aria-hidden />
              Hubungi via WhatsApp
            </WaNumberLink>
          </div>
        </div>
      </main>
    </div>
  );
}
