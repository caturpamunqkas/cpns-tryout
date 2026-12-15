"use client";

import { useEffect, useState } from "react";
import { Copy, Plus, Ticket, Trash2, Loader2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface VoucherRow {
  id: number;
  code: string;
  packageCode: string;
  expiresAt: string | null;
  quotaBonus: number | null;
  usedAt: string | null;
  usedByName: string | null;
  usedByEmail: string | null;
}

export default function AdminVouchersClient() {
  const [vouchers, setVouchers] = useState<VoucherRow[]>([]);
  const [open, setOpen] = useState(false);
  const [pkgOptions, setPkgOptions] = useState<{ code: string; name: string; quota: number }[]>([]);
  const [packageCode, setPackageCode] = useState("");
  const [count, setCount] = useState(5);
  const [quotaBonus, setQuotaBonus] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [created, setCreated] = useState<string[]>([]);
  const [copied, setCopied] = useState<number | null>(null);

  async function load() {
    const res = await fetch("/api/admin/vouchers");
    if (res.ok) setVouchers((await res.json()).vouchers);
  }
  useEffect(() => {
    load();
    // Opsi paket diambil dari master paket agar paket baru admin langsung tersedia.
    fetch("/api/admin/packages")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.packages) return;
        const opts = (d.packages as { code: string; name: string; quota: number; active: boolean }[])
          .filter((p) => p.active)
          .map((p) => ({ code: p.code, name: p.name, quota: p.quota }));
        setPkgOptions(opts);
        setPackageCode((prev) => prev || opts[0]?.code || "");
      })
      .catch(() => {});
  }, []);

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    setCreated([]);
    const res = await fetch("/api/admin/vouchers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        packageCode,
        count,
        quotaBonus: quotaBonus === "" ? null : Number(quotaBonus),
        expiresAt: expiresAt || null,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { setMsg(data.error ?? "Gagal generate"); return; }
    setCreated(data.created);
    load();
  }

  async function remove(id: number) {
    const res = await fetch(`/api/admin/vouchers/${id}`, { method: "DELETE" });
    if (!res.ok) { setMsg((await res.json()).error ?? "Gagal hapus"); return; }
    load();
  }

  function copy(code: string, id: number) {
    navigator.clipboard.writeText(code);
    setCopied(id);
    setTimeout(() => setCopied(null), 1500);
  }

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Voucher Aktivasi</h1>
          <p className="text-sm text-muted-foreground">
            Generate kode voucher; peserta menukar sendiri lewat tombol Tukar Voucher di halaman utama.
          </p>
        </div>
        <Button onClick={() => { setCreated([]); setMsg(null); setOpen(true); }} className="h-10 gap-2 rounded-lg px-4 font-semibold">
          <Plus className="size-4" aria-hidden />
          Generate Voucher
        </Button>
      </div>

      {msg && (
        <Alert>
          <AlertDescription>{msg}</AlertDescription>
        </Alert>
      )}

      {created.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Voucher baru dibuat ({created.length}) — salin dan bagikan</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {created.map((c) => (
              <Badge key={c} variant="secondary" className="num gap-1.5 bg-accent py-1.5 pl-3 pr-1.5 text-[#1D4ED8]">
                {c}
                <button type="button" aria-label={`Salin ${c}`} onClick={() => navigator.clipboard.writeText(c)} className="rounded p-1 hover:bg-accent/20">
                  <Copy className="size-3.5" aria-hidden />
                </button>
              </Badge>
            ))}
          </CardContent>
        </Card>
      )}

      <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 ring-0">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Kode</TableHead>
                <TableHead>Paket</TableHead>
                <TableHead>Kuota</TableHead>
                <TableHead>Kedaluwarsa</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {vouchers.map((v) => {
                const used = Boolean(v.usedAt);
                const expired = v.expiresAt && new Date(v.expiresAt) <= new Date();
                return (
                  <TableRow key={v.id}>
                    <TableCell>
                      <button type="button" onClick={() => copy(v.code, v.id)} className="num inline-flex items-center gap-1.5 font-semibold text-foreground hover:text-primary" title="Salin">
                        {v.code}
                        {copied === v.id ? <Check className="size-3.5 text-ok" aria-hidden /> : <Copy className="size-3.5 text-muted-foreground" aria-hidden />}
                      </button>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="uppercase">{v.packageCode}</Badge>
                    </TableCell>
                    <TableCell className="num text-sm">{v.quotaBonus ?? "default"}</TableCell>
                    <TableCell className="num text-xs text-muted-foreground">
                      {v.expiresAt ? new Date(v.expiresAt).toLocaleDateString("id-ID") : "—"}
                    </TableCell>
                    <TableCell>
                      {used ? (
                        <Badge variant="secondary" className="bg-ok-soft text-ok">
                          Dipakai {v.usedByName ? `oleh ${v.usedByName}` : ""}
                        </Badge>
                      ) : expired ? (
                        <Badge variant="secondary" className="bg-danger-soft text-danger">Kedaluwarsa</Badge>
                      ) : (
                        <Badge variant="secondary" className="bg-secondary text-muted-foreground">Belum dipakai</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {!used && (
                        <Button variant="ghost" size="icon-sm" aria-label="Hapus voucher" className="text-danger hover:text-danger" onClick={() => remove(v.id)}>
                          <Trash2 className="size-4" aria-hidden />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
              {vouchers.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center text-sm text-muted-foreground">
                    Belum ada voucher. Klik Generate Voucher untuk membuat.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Generate Voucher</DialogTitle>
            <DialogDescription>Kode unik otomatis (format LCPNS-XXXXX-XXXXX).</DialogDescription>
          </DialogHeader>
          <form onSubmit={generate} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="v-pkg">Paket</Label>
              <select
                id="v-pkg"
                value={packageCode}
                onChange={(e) => setPackageCode(e.target.value)}
                className="h-10 rounded-lg border border-border bg-background px-3 text-sm"
              >
                {pkgOptions.length === 0 && <option value="">Memuat paket…</option>}
                {pkgOptions.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name} ({p.quota}x)
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="v-count">Jumlah</Label>
                <Input id="v-count" type="number" min={1} max={100} className="num h-10" value={count} onChange={(e) => setCount(Math.max(1, Math.min(100, Number(e.target.value) || 1)))} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="v-bonus">Kuota custom (opsional)</Label>
                <Input id="v-bonus" type="number" min={0} className="num h-10" placeholder="default paket" value={quotaBonus} onChange={(e) => setQuotaBonus(e.target.value)} />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="v-exp">Kedaluwarsa kode (opsional)</Label>
              <Input id="v-exp" type="date" className="num h-10" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
            </div>
            {msg && !created.length && (
              <Alert className="border-danger/40">
                <AlertDescription>{msg}</AlertDescription>
              </Alert>
            )}
            <DialogFooter className="gap-2">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Tutup</Button>
              <Button type="submit" disabled={busy} className="gap-1.5">
                {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Ticket className="size-3.5" aria-hidden />}
                {busy ? "Membuat…" : "Generate"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
