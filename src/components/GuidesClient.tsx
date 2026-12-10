"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FileText } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

interface Guide { id: number; title: string; filename: string; sizeBytes: number; uploadedAt: string }

export default function GuidesClient() {
  const [guides, setGuides] = useState<Guide[] | null>(null);

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/guides");
      if (res.ok) setGuides((await res.json()).guides);
      else setGuides([]);
    })();
  }, []);

  const fmt = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;

  return (
    <div className="flex flex-col gap-5 max-w-3xl mx-auto w-full">
      <div>
        <h1 className="text-xl font-semibold">Panduan & Kisi-kisi</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Dokumen resmi dari administrator.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {guides === null && (
          <>
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
          </>
        )}
        {guides?.map((g) => (
          <Link key={g.id} href={`/app/guides/${g.id}`} className="group">
            <Card size="sm" className="h-full transition-shadow group-hover:ring-primary/40">
              <CardContent className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground">
                  <FileText className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex flex-col gap-1">
                  <div className="text-sm font-medium leading-5">{g.title}</div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="ring-0 num">{fmt(g.sizeBytes)}</Badge>
                    <span className="text-xs text-muted-foreground">PDF</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
        {guides?.length === 0 && (
          <Card className="sm:col-span-2">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Belum ada panduan yang diunggah.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
