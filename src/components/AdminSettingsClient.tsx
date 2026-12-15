"use client";

import { useEffect, useState } from "react";
import { MessageSquare, Save, Loader2, ExternalLink } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function AdminSettingsClient() {
  const [number, setNumber] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  useEffect(() => {
    fetch("/api/admin/settings/whatsapp").then(async (res) => {
      if (res.ok) {
        const d = await res.json();
        setNumber(d.number);
        setSaved(d.number);
      }
    });
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/admin/settings/whatsapp", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ number }),
    });
    const data = await res.json().catch(() => null);
    setBusy(false);
    setOk(res.ok);
    if (!res.ok) {
      setMsg(data?.error ?? "Gagal menyimpan nomor");
      return;
    }
    setNumber(data.number);
    setSaved(data.number);
    setMsg(`Nomor tersimpan: ${data.number}. Semua tombol WhatsApp di situs langsung memakai nomor ini.`);
  }

  const preview = saved ? `https://wa.me/${saved}?text=${encodeURIComponent("Halo Admin LulusCPNS, saya ingin tanya paket tryout.")}` : "#";

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-2xl flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Pengaturan</h1>
        <p className="text-sm text-muted-foreground">Konfigurasi kontak admin yang dipakai di seluruh situs.</p>
      </div>

      {msg && (
        <Alert className={ok ? "" : "border-danger/40"}>
          <AlertDescription>{msg}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <MessageSquare className="size-4 text-primary" aria-hidden />
            Nomor WhatsApp Admin
          </CardTitle>
          <CardDescription>
            Dipakai tombol &quot;Hubungi via WhatsApp&quot;, &quot;Tambah Kuota&quot;, dan pemesanan paket di landing page.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={save} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="wa-number">Nomor WhatsApp</Label>
              <Input
                id="wa-number"
                className="num h-10"
                placeholder="081234567890 atau +62 812-3456-7890"
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                required
              />
              <p className="text-[11px] leading-snug text-muted-foreground">
                Format bebas: boleh diawali 0, 62, atau +62. Disimpan sebagai format internasional (contoh 6281234567890).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={busy} className="gap-1.5">
                {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
                {busy ? "Menyimpan…" : "Simpan"}
              </Button>
              <a
                href={preview}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "outline", size: "sm", className: "h-9 gap-2 bg-card" })}
              >
                <ExternalLink className="size-3.5" aria-hidden />
                Tes tautan
              </a>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
