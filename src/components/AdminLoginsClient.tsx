"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, LogOut, Monitor, RefreshCw, Smartphone, Tablet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

interface SessionRow {
  id: number;
  userId: number;
  name: string;
  email: string;
  role: string;
  ip: string | null;
  browser: string | null;
  browserVersion: string | null;
  os: string | null;
  deviceType: string;
  deviceLabel: string;
  createdAt: string;
  lastSeen: string;
}

interface LogRow {
  id: number;
  email: string;
  ip: string | null;
  browser: string | null;
  browserVersion: string | null;
  os: string | null;
  deviceType: string | null;
  deviceLabel: string;
  success: boolean;
  reason: string | null;
  createdAt: string;
}

interface Stats {
  activeSessions: number;
  totalLogs: number;
  failedLogs: number;
}

const DEVICE_CLASS: Record<string, string> = {
  mobile: "bg-warn-soft text-warn",
  tablet: "bg-accent text-[#1D4ED8]",
  desktop: "bg-ok-soft text-ok",
};

function deviceName(t: string | null | undefined): string {
  if (t === "mobile") return "Mobile";
  if (t === "tablet") return "Tablet";
  return "Desktop";
}

function deviceIcon(t: string | null | undefined) {
  if (t === "mobile") return Smartphone;
  if (t === "tablet") return Tablet;
  return Monitor;
}

function fmtTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

function duration(from: string, to: string): string {
  const ms = new Date(to).getTime() - new Date(from).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "-";
  const m = Math.floor(ms / 60000);
  if (m < 1) return "<1 mnt";
  if (m < 60) return `${m} mnt`;
  const h = Math.floor(m / 60);
  return `${h}j ${m % 60}m`;
}

export default function AdminLoginsClient() {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [stats, setStats] = useState<Stats>({ activeSessions: 0, totalLogs: 0, failedLogs: 0 });
  const [loading, setLoading] = useState(true);
  const [kicking, setKicking] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/api/admin/logins", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setSessions(d.sessions ?? []);
        setLogs(d.logs ?? []);
        setStats(d.stats ?? { activeSessions: 0, totalLogs: 0, failedLogs: 0 });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(() => load(true), 15000);
    return () => clearInterval(timer);
  }, [load]);

  async function kick(s: SessionRow) {
    setKicking(s.userId);
    setMsg(null);
    const res = await fetch(`/api/admin/logins?uid=${s.userId}`, { method: "DELETE" });
    const data = await res.json().catch(() => null);
    setKicking(null);
    setMsg(res.ok ? `Sesi ${s.email} diputus. Perangkat tersebut harus login ulang.` : (data?.error ?? "Gagal memutus sesi"));
    load(true);
  }

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Log Login &amp; Perangkat</h1>
          <p className="text-sm text-muted-foreground">
            Pantau IP, browser, dan jenis perangkat yang login. Satu akun hanya aktif di satu perangkat.
          </p>
        </div>
        <Button variant="outline" onClick={() => load()} disabled={loading} className="h-10 gap-2 rounded-lg px-4">
          {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <RefreshCw className="size-4" aria-hidden />}
          Muat Ulang
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:gap-4">
        <Card className="gap-0 rounded-xl border border-border bg-card px-4 py-3.5 ring-0 sm:px-5 sm:py-4">
          <CardContent className="flex flex-col gap-1.5 p-0">
            <span className="text-xs font-medium text-muted-foreground">Sesi Aktif</span>
            <span className="num text-2xl font-bold tracking-tight text-foreground">{stats.activeSessions}</span>
            <span className="text-xs text-muted-foreground">Perangkat sedang login</span>
          </CardContent>
        </Card>
        <Card className="gap-0 rounded-xl border border-border bg-card px-4 py-3.5 ring-0 sm:px-5 sm:py-4">
          <CardContent className="flex flex-col gap-1.5 p-0">
            <span className="text-xs font-medium text-muted-foreground">Total Riwayat Login</span>
            <span className="num text-2xl font-bold tracking-tight text-foreground">{stats.totalLogs}</span>
            <span className="text-xs text-muted-foreground">Semua percobaan tercatat</span>
          </CardContent>
        </Card>
        <Card className="gap-0 rounded-xl border border-border bg-card px-4 py-3.5 ring-0 sm:px-5 sm:py-4">
          <CardContent className="flex flex-col gap-1.5 p-0">
            <span className="text-xs font-medium text-muted-foreground">Login Gagal</span>
            <span className="num text-2xl font-bold tracking-tight text-foreground">{stats.failedLogs}</span>
            <span className="text-xs text-muted-foreground">Password salah / dibatasi</span>
          </CardContent>
        </Card>
      </div>

      {msg && (
        <Alert className="rounded-xl border-border bg-card">
          <AlertDescription>{msg}</AlertDescription>
        </Alert>
      )}

      <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 ring-0">
        <CardContent className="p-0">
          <div className="border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold text-foreground">Sesi Login Aktif</h2>
            <p className="text-xs text-muted-foreground">Login di perangkat lain otomatis mengeluarkan sesi sebelumnya.</p>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[200px]">Akun</TableHead>
                  <TableHead className="w-[110px]">Peran</TableHead>
                  <TableHead className="w-[130px]">IP</TableHead>
                  <TableHead className="min-w-[170px]">Browser</TableHead>
                  <TableHead className="w-[110px]">Perangkat</TableHead>
                  <TableHead className="w-[130px]">Login</TableHead>
                  <TableHead className="w-[100px]">Durasi</TableHead>
                  <TableHead className="w-[120px] text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sessions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-8 text-center text-sm text-muted-foreground">
                      {loading ? "Memuat…" : "Belum ada sesi login aktif."}
                    </TableCell>
                  </TableRow>
                ) : (
                  sessions.map((s) => {
                    const Icon = deviceIcon(s.deviceType);
                    return (
                      <TableRow key={s.id}>
                        <TableCell>
                          <div className="flex max-w-[240px] flex-col gap-0.5">
                            <span className="truncate text-sm font-semibold text-foreground">{s.name}</span>
                            <span className="num truncate text-xs text-muted-foreground">{s.email}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="border-0 bg-accent text-[11px] font-semibold text-[#1D4ED8]">
                            {s.role === "ADMIN" ? "Admin" : "Peserta"}
                          </Badge>
                        </TableCell>
                        <TableCell className="num text-xs text-foreground">{s.ip ?? "-"}</TableCell>
                        <TableCell className="text-xs text-foreground">
                          <div className="flex flex-col">
                            <span>{s.browser ?? "Lainnya"}{s.browserVersion ? ` ${s.browserVersion}` : ""}</span>
                            <span className="text-[11px] text-muted-foreground">{s.os ?? "-"}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className={cn("gap-1 border-0 text-[11px] font-semibold", DEVICE_CLASS[s.deviceType] ?? DEVICE_CLASS.desktop)}>
                            <Icon className="size-3" aria-hidden />
                            {deviceName(s.deviceType)}
                          </Badge>
                        </TableCell>
                        <TableCell className="num text-xs text-muted-foreground">{fmtTime(s.createdAt)}</TableCell>
                        <TableCell className="num text-xs text-muted-foreground">{duration(s.createdAt, s.lastSeen)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => kick(s)}
                            disabled={kicking === s.userId}
                            className="h-8 gap-1.5 rounded-lg border-danger/30 text-xs text-danger hover:bg-danger-soft"
                          >
                            {kicking === s.userId ? <Loader2 className="size-3 animate-spin" aria-hidden /> : <LogOut className="size-3" aria-hidden />}
                            Keluarkan
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 ring-0">
        <CardContent className="p-0">
          <div className="border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold text-foreground">Riwayat Login</h2>
            <p className="text-xs text-muted-foreground">100 percobaan login terbaru (berhasil maupun gagal).</p>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[140px]">Waktu</TableHead>
                  <TableHead className="min-w-[190px]">Email</TableHead>
                  <TableHead className="w-[130px]">IP</TableHead>
                  <TableHead className="min-w-[170px]">Browser</TableHead>
                  <TableHead className="w-[110px]">Perangkat</TableHead>
                  <TableHead className="w-[130px]">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                      {loading ? "Memuat…" : "Belum ada riwayat login."}
                    </TableCell>
                  </TableRow>
                ) : (
                  logs.map((l) => {
                    const Icon = deviceIcon(l.deviceType);
                    return (
                      <TableRow key={l.id}>
                        <TableCell className="num text-xs text-muted-foreground">{fmtTime(l.createdAt)}</TableCell>
                        <TableCell className="num max-w-[240px] truncate text-xs text-foreground">{l.email}</TableCell>
                        <TableCell className="num text-xs text-foreground">{l.ip ?? "-"}</TableCell>
                        <TableCell className="text-xs text-foreground">
                          <div className="flex flex-col">
                            <span>{l.browser ?? "Lainnya"}{l.browserVersion ? ` ${l.browserVersion}` : ""}</span>
                            <span className="text-[11px] text-muted-foreground">{l.os ?? "-"}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className={cn("gap-1 border-0 text-[11px] font-semibold", DEVICE_CLASS[l.deviceType ?? "desktop"] ?? DEVICE_CLASS.desktop)}>
                            <Icon className="size-3" aria-hidden />
                            {deviceName(l.deviceType)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-0.5">
                            <Badge variant="secondary" className={cn("w-fit border-0 text-[11px] font-semibold", l.success ? "bg-ok-soft text-ok" : "bg-danger-soft text-danger")}>
                              {l.success ? "Berhasil" : "Gagal"}
                            </Badge>
                            {!l.success && l.reason && (
                              <span className="max-w-[180px] truncate text-[11px] text-muted-foreground">{l.reason}</span>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
