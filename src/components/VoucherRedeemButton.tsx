"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ticket, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function VoucherRedeemButton({ variant = "outline" }: { variant?: "outline" | "ghost" | "default" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  async function redeem(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/me/voucher/redeem", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setOk(false);
      setMsg(data.error ?? "Gagal menukar voucher");
      return;
    }
    setOk(true);
    setMsg(`Berhasil! Paket ${data.packageName} aktif, +${data.quotaAdded} kuota (total ${data.quotaRemaining}x).`);
    router.refresh();
  }

  function reset() {
    setCode("");
    setMsg(null);
    setOk(false);
  }

  return (
    <>
      <Button
        variant={variant}
        size="sm"
        className="h-9 gap-2 bg-card"
        onClick={() => { reset(); setOpen(true); }}
      >
        <Ticket className="size-4" aria-hidden />
        Tukar Voucher
      </Button>

      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Tukar Kode Voucher</DialogTitle>
            <DialogDescription>
              Masukkan kode voucher dari admin untuk mengaktifkan atau menambah kuota paket.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={redeem} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="voucher-code">Kode voucher</Label>
              <Input
                id="voucher-code"
                className="num h-10 uppercase tracking-wide"
                placeholder="LCPNS-XXXXX-XXXXX"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                required
                autoFocus
              />
            </div>
            {msg && (
              <Alert className={ok ? "" : "border-danger/40"}>
                <AlertDescription>{msg}</AlertDescription>
              </Alert>
            )}
            <DialogFooter className="gap-2">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                Tutup
              </Button>
              <Button type="submit" disabled={busy || code.trim().length < 5} className="gap-1.5">
                {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Ticket className="size-3.5" aria-hidden />}
                {busy ? "Menukar…" : "Tukar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
