"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface ExamRow {
  id: number;
  slug: string;
  title: string;
  description: string;
  published: boolean;
  attempts: number;
  config: { twk: { count: number; durationMin: number }; tiu: { count: number; durationMin: number }; tkp: { count: number; durationMin: number } };
}

export default function AdminExamsClient() {
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/admin/exams");
    if (res.ok) setExams((await res.json()).exams);
  }
  useEffect(() => { load(); }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/admin/exams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, slug }),
    });
    const data = await res.json();
    if (!res.ok) { setMsg(data.error); return; }
    setTitle(""); setSlug(""); load();
  }

  async function toggle(exam: ExamRow) {
    await fetch(`/api/admin/exams/${exam.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published: !exam.published }),
    });
    load();
  }

  return (
    <div className="max-w-4xl flex flex-col gap-5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-semibold">
          Tryout <span className="num ml-1 text-sm font-medium text-muted-foreground">{exams.length}</span>
        </h2>
      </div>

      {msg && (
        <Alert>
          <AlertDescription>{msg}</AlertDescription>
        </Alert>
      )}

      <Card size="sm">
        <CardContent>
          <form onSubmit={create} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex flex-col gap-1.5 flex-1">
              <Label htmlFor="exam-title">Judul</Label>
              <Input id="exam-title" className="h-10" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div className="flex flex-col gap-1.5 flex-1">
              <Label htmlFor="exam-slug">Slug</Label>
              <Input id="exam-slug" className="h-10" placeholder="tryout-1" value={slug} onChange={(e) => setSlug(e.target.value)} required />
            </div>
            <Button type="submit" className="h-10 gap-2 w-full sm:w-auto">
              <Plus className="size-4" aria-hidden />
              Buat Tryout
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-2">
        {exams.map((e) => (
          <Card key={e.id} size="sm">
            <CardContent className="flex items-center justify-between flex-wrap gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold">{e.title}</div>
                <div className="text-xs num text-muted-foreground">{e.slug} · {e.attempts} attempt</div>
                <div className="mt-2 flex gap-1.5 flex-wrap">
                  <Badge className="bg-twk text-primary-foreground ring-0">TWK {e.config.twk.count}</Badge>
                  <Badge className="bg-tiu text-primary-foreground ring-0">TIU {e.config.tiu.count}</Badge>
                  <Badge className="bg-tkp text-primary-foreground ring-0">TKP {e.config.tkp.count}</Badge>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => toggle(e)}
                className={e.published ? "border-ok/40 text-ok" : "text-muted-foreground"}
              >
                {e.published ? "Published" : "Draft"}
              </Button>
            </CardContent>
          </Card>
        ))}
        {exams.length === 0 && (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Belum ada tryout. Buat tryout pertama di form atas.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
