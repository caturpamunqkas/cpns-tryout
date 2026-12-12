"use client";

import { useEffect, useState } from "react";
import { KeyRound, Plus, Trash2, Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface KeyRow {
  id: number;
  label: string | null;
  masked: string;
  createdAt: string;
}

export default function AdminAiClient() {
  const [model, setModel] = useState("");
  const [keys, setKeys] = useState<KeyRow[]>([]);
  const [newKey, setNewKey] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/admin/ai");
    if (res.ok) {
      const data = await res.json();
      setModel(data.model);
      setKeys(data.keys);
    }
  }
  useEffect(() => { load(); }, []);

  async function saveModel() {
    setMsg(null);
    const res = await fetch("/api/admin/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model }),
    });
    const data = await res.json();
    if (!res.ok) { setMsg(data.error); return; }
    setModel(data.model);
    setMsg("Model disimpan.");
  }

  async function addKey(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!newKey.trim()) return;
    const res = await fetch("/api/admin/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: newKey.trim(), label: newLabel.trim() }),
    });
    const data = await res.json();
    if (!res.ok) { setMsg(data.error); return; }
    setKeys(data.keys);
    setNewKey(""); setNewLabel("");
    setMsg("API key ditambahkan.");
  }

  async function removeKey(id: number) {
    const res = await fetch(`/api/admin/ai/${id}`, { method: "DELETE" });
    if (res.ok) { load(); setMsg("API key dihapus."); }
  }

  async function testNow() {
    setTesting(true);
    setTestResult(null);
    setMsg(null);
    const res = await fetch("/api/admin/ai", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "test" }),
    });
    const data = await res.json();
    setTesting(false);
    if (res.ok) {
      setTestResult(`Berhasil — model ${data.model}. Respon: ${data.reply}`);
    } else {
      setTestResult(`Gagal: ${data.error}`);
    }
  }

  return (
    <div className="max-w-3xl flex flex-col gap-5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-semibold">
          Integrasi AI <span className="ml-1 text-sm font-medium text-muted-foreground">Gemini</span>
        </h2>
      </div>

      {msg && (
        <Alert>
          <AlertDescription>{msg}</AlertDescription>
        </Alert>
      )}

      {/* Model */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-primary" aria-hidden />
            Model
          </CardTitle>
          <CardDescription>Model Gemini yang dipakai untuk analisis AI. Contoh: gemini-2.5-flash, gemini-2.5-pro.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 flex flex-col gap-1.5">
            <Label htmlFor="model">Nama model</Label>
            <Input id="model" value={model} onChange={(e) => setModel(e.target.value)} placeholder="gemini-2.5-flash" />
          </div>
          <Button onClick={saveModel} className="sm:w-auto">Simpan Model</Button>
        </CardContent>
      </Card>

      {/* API Keys */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="size-4 text-primary" aria-hidden />
            API Key <Badge variant="secondary" className="num ring-0">{keys.length}</Badge>
          </CardTitle>
          <CardDescription>
            Beberapa key dipakai bergilir (round-robin). Bila satu key error (429/403/5xx), otomatis pindah ke key berikutnya.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {keys.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Label</TableHead>
                  <TableHead>Key</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {keys.map((k) => (
                  <TableRow key={k.id}>
                    <TableCell className="text-sm">{k.label ?? "—"}</TableCell>
                    <TableCell className="num text-sm text-muted-foreground">{k.masked}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon-sm" aria-label="Hapus key" className="text-danger hover:text-danger" onClick={() => removeKey(k.id)}>
                        <Trash2 className="size-4" aria-hidden />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-sm text-muted-foreground">Belum ada API key. Tambahkan di bawah.</p>
          )}

          <form onSubmit={addKey} className="flex flex-col gap-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="newkey">API key baru</Label>
                <Input id="newkey" value={newKey} onChange={(e) => setNewKey(e.target.value)} placeholder="AIza..." />
              </div>
              <div className="flex flex-col gap-1.5 sm:w-44">
                <Label htmlFor="newlabel">Label (opsional)</Label>
                <Input id="newlabel" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="mis. key utama" />
              </div>
            </div>
            <Button type="submit" variant="outline" className="w-full sm:w-auto">
              <Plus className="size-4" aria-hidden /> Tambah Key
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Test */}
      <Card>
        <CardHeader>
          <CardTitle>Uji koneksi</CardTitle>
          <CardDescription>Kirim prompt singkat untuk memastikan model & key aktif.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Button variant="outline" onClick={testNow} disabled={testing || keys.length === 0} className="w-full sm:w-auto">
            {testing ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
            {testing ? "Menguji…" : "Tes Sekarang"}
          </Button>
          {testResult && (
            <Alert className={testResult.startsWith("Berhasil") ? "" : "border-danger/40"}>
              <AlertDescription className="break-words">{testResult}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
