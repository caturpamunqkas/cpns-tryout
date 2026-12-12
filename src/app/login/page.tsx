"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, MessageSquare, Sparkles } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import BrandMark from "@/components/BrandMark";
import { getWhatsAppUrl } from "@/lib/whatsapp";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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

  const waUrl = getWhatsAppUrl("Halo Admin LulusCPNS, saya ingin membuat akun tryout CPNS.");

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
              Gunakan email &amp; password yang dibuatkan oleh tim kami setelah konfirmasi WhatsApp.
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

          <div className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4">
            <div className="text-sm font-semibold text-foreground">Belum punya akun tryout?</div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Pendaftaran tidak dilakukan mandiri. Hubungi admin kami via WhatsApp untuk mendapatkan akun dan kuota tryout.
            </p>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "outline", size: "sm", className: "h-9 w-full gap-2 bg-card font-semibold" })}
            >
              <MessageSquare data-icon="inline-start" aria-hidden />
              Hubungi via WhatsApp
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
