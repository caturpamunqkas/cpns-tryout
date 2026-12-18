"use client";

import { useEffect, useState } from "react";
import { KeyRound, Loader2, Monitor, Save, Smartphone, Tablet, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function ProfileClient() {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  // Info sesi login aktif (dari /api/auth/check) — IP + perangkat.
  const [sessionInfo, setSessionInfo] = useState<{
    ip: string | null;
    browser: string | null;
    browserVersion: string | null;
    os: string | null;
    deviceType: string;
    createdAt: string;
    lastSeen: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/auth/check")
      .then(async (res) => {
        if (res.ok) {
          const d = await res.json();
          if (d.authenticated && d.session) setSessionInfo(d.session);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch("/api/me/profile").then(async (res) => {
      if (res.ok) {
        const d = await res.json();
        setEmail(d.email);
        setName(d.name);
      }
    });
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (newPassword && newPassword !== confirmPassword) {
      setOk(false);
      setMsg("Konfirmasi password tidak sama");
      return;
    }
    setBusy(true);
    const res = await fetch("/api/me/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name || undefined,
        currentPassword: newPassword ? currentPassword : undefined,
        newPassword: newPassword || undefined,
      }),
    });
    const data = await res.json();
    setBusy(false);
    setOk(res.ok);
    setMsg(res.ok ? "Perubahan disimpan." : (data.error ?? "Gagal menyimpan"));
    if (res.ok) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    }
  }

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-2xl flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Profil Saya</h1>
        <p className="text-sm text-muted-foreground">Ubah nama tampilan dan password akun Anda.</p>
      </div>

      {msg && (
        <Alert className={ok ? "" : "border-danger/40"}>
          <AlertDescription>{msg}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={save} className="flex flex-col gap-5">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserRound className="size-4 text-primary" aria-hidden />
              Data Akun
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pf-email">Email</Label>
              <Input id="pf-email" value={email} disabled className="num h-10 opacity-70" />
              <p className="text-[11px] text-muted-foreground">Email tidak bisa diubah.</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pf-name">Nama tampilan</Label>
              <Input id="pf-name" className="h-10" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama Anda" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="size-4 text-primary" aria-hidden />
              Ganti Password
            </CardTitle>
            <CardDescription>Kosongkan bila tidak ingin mengganti password.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pf-cur">Password lama</Label>
              <Input id="pf-cur" type="password" className="h-10" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pf-new">Password baru</Label>
                <Input id="pf-new" type="password" className="h-10" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" />
                <p className="text-[11px] text-muted-foreground">Minimal 8 karakter.</p>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pf-conf">Ulangi password baru</Label>
                <Input id="pf-conf" type="password" className="h-10" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Button type="submit" disabled={busy} className="w-full gap-1.5 sm:w-auto">
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
          {busy ? "Menyimpan…" : "Simpan Perubahan"}
        </Button>
      </form>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Monitor className="size-4 text-primary" aria-hidden />
            Sesi &amp; Perangkat Aktif
          </CardTitle>
          <CardDescription>
            Satu akun hanya bisa aktif di satu perangkat. Login di perangkat lain akan mengeluarkan sesi ini.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          {sessionInfo ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary" className="gap-1 border-0 bg-accent text-[11px] font-semibold text-[#1D4ED8]">
                  {sessionInfo.deviceType === "mobile" ? (
                    <Smartphone className="size-3" aria-hidden />
                  ) : sessionInfo.deviceType === "tablet" ? (
                    <Tablet className="size-3" aria-hidden />
                  ) : (
                    <Monitor className="size-3" aria-hidden />
                  )}
                  {sessionInfo.deviceType === "mobile" ? "Mobile" : sessionInfo.deviceType === "tablet" ? "Tablet" : "Desktop"}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  {sessionInfo.browser ?? "Lainnya"}
                  {sessionInfo.browserVersion ? ` ${sessionInfo.browserVersion}` : ""} · {sessionInfo.os ?? "-"}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-medium text-muted-foreground">Alamat IP</span>
                  <span className="num text-sm text-foreground">{sessionInfo.ip ?? "-"}</span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-medium text-muted-foreground">Login sejak</span>
                  <span className="num text-sm text-foreground">
                    {new Date(sessionInfo.createdAt).toLocaleString("id-ID", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-medium text-muted-foreground">Terakhir aktif</span>
                  <span className="num text-sm text-foreground">
                    {new Date(sessionInfo.lastSeen).toLocaleString("id-ID", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <p className="text-xs text-muted-foreground">Memuat info sesi…</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
