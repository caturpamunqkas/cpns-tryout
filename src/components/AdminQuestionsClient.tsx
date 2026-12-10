"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface QRow { id: number; subtes: string; category: string; contentMd: string; active: boolean }
interface ImportResult { inserted: number; skipped: number; errors: { row: number; field: string; message: string }[] }

const SUBTES_BADGE: Record<string, string> = {
  TWK: "bg-twk-soft text-twk",
  TIU: "bg-tiu-soft text-tiu",
  TKP: "bg-tkp-soft text-tkp",
};

export default function AdminQuestionsClient() {
  const [questions, setQuestions] = useState<QRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [report, setReport] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);

  async function load(p = 1) {
    const res = await fetch(`/api/admin/questions?page=${p}`);
    const data = await res.json();
    setQuestions(data.questions);
    setTotal(data.total);
    setPage(data.page);
  }
  useEffect(() => { load(); }, []);

  async function doImport(e: React.FormEvent) {
    e.preventDefault();
    if (!csvFile) return;
    setBusy(true);
    setReport(null);
    const fd = new FormData();
    fd.append("csv", csvFile);
    if (zipFile) fd.append("zip", zipFile);
    const res = await fetch("/api/admin/questions/import", { method: "POST", body: fd });
    setReport(await res.json());
    setBusy(false);
    load(1);
  }

  const perPage = 50;
  const pages = Math.max(1, Math.ceil(total / perPage));

  return (
    <div className="max-w-5xl flex flex-col gap-5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-semibold">
          Bank Soal <span className="num ml-1 text-sm font-medium text-muted-foreground">{total}</span>
        </h2>
      </div>

      <Card size="sm">
        <CardContent className="flex flex-col gap-3">
          <div className="text-sm font-semibold">Import CSV + ZIP gambar</div>
          <form onSubmit={doImport} className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-3 items-end">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="csv" className="text-xs">CSV</Label>
                <Input id="csv" type="file" accept=".csv" onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)} required className="h-10 pt-2" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="zip" className="text-xs">ZIP gambar (opsional)</Label>
                <Input id="zip" type="file" accept=".zip" onChange={(e) => setZipFile(e.target.files?.[0] ?? null)} className="h-10 pt-2" />
              </div>
              <Button type="submit" disabled={busy} className="h-10 gap-2">
                <Upload className="size-4" aria-hidden />
                {busy ? "Mengimport…" : "Import"}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Template:{" "}
              <a href="/templates/questions-template.csv" download className="underline underline-offset-2 text-primary">
                questions-template.csv
              </a>{" "}
              · gambar di-zip dengan nama file sesuai kolom images (dipisah ;)
            </p>
          </form>
        </CardContent>
      </Card>

      {report && (
        <Card size="sm">
          <CardContent className="flex flex-col gap-3">
            <div className="flex gap-2 flex-wrap">
              <Badge className="bg-ok-soft text-ok ring-0 num">Inserted {report.inserted}</Badge>
              <Badge className="bg-accent text-accent-foreground ring-0 num">Skipped {report.skipped}</Badge>
              <Badge className={`${report.errors.length ? "bg-danger-soft text-danger" : "bg-ok-soft text-ok"} ring-0 num`}>
                Error {report.errors.length}
              </Badge>
            </div>
            {report.errors.length > 0 && (
              <div className="max-h-64 overflow-auto rounded-md bg-secondary p-3 text-xs num">
                {report.errors.map((er, i) => (
                  <div key={i} className="py-1 border-b border-border/70 last:border-0">
                    <span className="text-muted-foreground">baris {er.row}</span> · {er.field}: {er.message}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card className="py-0 overflow-hidden">
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-20">Subtes</TableHead>
                <TableHead className="w-40">Kategori</TableHead>
                <TableHead>Soal</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {questions.map((q) => (
                <TableRow key={q.id}>
                  <TableCell>
                    <Badge className={`${SUBTES_BADGE[q.subtes] ?? "bg-secondary"} ring-0`}>{q.subtes}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="ring-0">{q.category}</Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {q.contentMd.replace(/\n/g, " ").slice(0, 90)}
                  </TableCell>
                </TableRow>
              ))}
              {questions.length === 0 && (
                <TableRow>
                  <TableCell colSpan={3} className="py-10 text-center text-sm text-muted-foreground">
                    Bank soal kosong. Import CSV pertama di form atas.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {pages > 1 && (
        <div className="flex gap-3 items-center text-sm">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => load(page - 1)} className="gap-1">
            <ChevronLeft className="size-4" aria-hidden /> Prev
          </Button>
          <span className="num text-muted-foreground">{page}/{pages}</span>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => load(page + 1)} className="gap-1">
            Next <ChevronRight className="size-4" aria-hidden />
          </Button>
        </div>
      )}
    </div>
  );
}
