"use client";

import { useEffect, useState } from "react";
import { FileText, Upload, Trash2, Eye, EyeOff } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface Guide { id: number; title: string; filename: string; sizeBytes: number; uploadedAt: string; visible: boolean }

export default function AdminGuidesClient() {
  const [guides, setGuides] = useState<Guide[]>([]);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Guide | null>(null);

  async function load() {
    const res = await fetch("/api/admin/guides");
    if (res.ok) setGuides((await res.json()).guides);
  }
  useEffect(() => { load(); }, []);

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setMsg(null);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("title", title);
    const res = await fetch("/api/admin/guides", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) { setMsg(data.error); return; }
    setTitle(""); setFile(null); load();
  }

  async function toggleVisible(g: Guide) {
    await fetch(`/api/admin/guides/${g.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visible: !g.visible }),
    });
    load();
  }

  async function doDelete() {
    if (!deleting) return;
    await fetch(`/api/admin/guides/${deleting.id}`, { method: "DELETE" });
    setDeleting(null);
    load();
  }

  const fmt = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;

  return (
    <div className="max-w-4xl flex flex-col gap-5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-semibold">
          Panduan PDF <span className="num ml-1 text-sm font-medium text-muted-foreground">{guides.length}</span>
        </h2>
      </div>

      <Card size="sm">
        <CardContent>
          <form onSubmit={upload} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="guide-title">Judul</Label>
              <Input id="guide-title" className="h-10" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="guide-file">File PDF</Label>
              <Input id="guide-file" type="file" accept=".pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} required className="h-10 pt-2" />
            </div>
            <div>
              <Button type="submit" className="h-10 gap-2">
                <Upload className="size-4" aria-hidden />
                Upload PDF
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {msg && (
        <Alert>
          <AlertDescription>{msg}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-2">
        {guides.map((g) => (
          <Card key={g.id} size="sm">
            <CardContent className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground">
                  <FileText className="size-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{g.title}</div>
                  <div className="text-xs num text-muted-foreground">
                    {fmt(g.sizeBytes)} · <span className={g.visible ? "text-ok" : "text-danger"}>{g.visible ? "Tampil" : "Disembunyikan"}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <a
                  href={`/api/media/guides/${g.filename}`}
                  target="_blank"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Lihat
                </a>
                <Button variant="ghost" size="icon-sm" aria-label={g.visible ? "Sembunyikan" : "Tampilkan"} onClick={() => toggleVisible(g)}>
                  {g.visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                </Button>
                <Button variant="ghost" size="icon-sm" aria-label="Hapus panduan" className="text-danger hover:text-danger" onClick={() => setDeleting(g)}>
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {guides.length === 0 && (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Belum ada panduan. Upload PDF kisi-kisi pertama di form atas.
            </CardContent>
          </Card>
        )}
      </div>

      {/* Dialog konfirmasi hapus panduan */}
      <Dialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">Hapus panduan?</DialogTitle>
            <DialogDescription className="text-xs">{deleting?.title}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setDeleting(null)}>Batal</Button>
            <Button variant="destructive" onClick={doDelete}>Hapus</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
