"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

interface Opt {
  key: string;
  text: string;
}

interface Props {
  id: number;
  subtes: string;
  category: string;
  contentMd: string;
  options: Opt[];
  answerKey: string | null;
}

const SUBTES_COLOR: Record<string, string> = {
  TWK: "bg-twk",
  TIU: "bg-tiu",
  TKP: "bg-tkp",
};

/** Hero fragment: satu soal SKD asli yang bisa dijawab; setelah menjawab
 *  garis passing muncul dan skormu mendarat di atas/bawahnya. */
export default function HeroQuestion({ id, subtes, category, contentMd, options, answerKey }: Props) {
  const [picked, setPicked] = useState<string | null>(null);

  const answered = picked !== null;
  const correct = picked === answerKey;

  return (
    <div
      data-ui
      className="mx-auto w-full max-w-[620px] rounded-xl border border-foreground/10 bg-card shadow-sm taste-skill-ignore"
    >
      {/* header soal */}
      <div className="flex items-center justify-between gap-3 border-b border-foreground/8 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className={cn("rounded px-1.5 py-0.5 text-[11px] font-bold text-white", SUBTES_COLOR[subtes] ?? "bg-primary")}>
            {subtes}
          </span>
          <span className="text-xs text-muted-foreground">{category}</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="num">Soal {id}</span>
          <span className="num flex items-center gap-1 rounded bg-secondary px-1.5 py-0.5 font-medium text-foreground">
            <span aria-hidden>◷</span> 00:42
          </span>
        </div>
      </div>

      {/* teks soal */}
      <div className="px-4 py-4">
        <p className="text-[15px] leading-relaxed text-foreground">{contentMd}</p>
      </div>

      {/* opsi */}
      <div className="flex flex-col gap-1.5 px-4 pb-4">
        {!answered && (
          <div className="mb-1 text-[13px] font-medium text-muted-foreground">
            Pilih satu jawaban untuk mencoba — garis passing muncul setelah kamu menjawab.
          </div>
        )}
        {options.map((o) => {
          const isPicked = picked === o.key;
          const isKey = o.key === answerKey;
          const showState = answered;
          return (
            <button
              key={o.key}
              type="button"
              disabled={answered}
              onClick={() => setPicked(o.key)}
              className={cn(
                "group flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors",
                !showState && "border-foreground/12 hover:border-primary hover:bg-primary/5 cursor-pointer",
                showState && isKey && "border-ok bg-ok-soft/50",
                showState && isPicked && !isKey && "border-danger bg-danger-soft/40",
                showState && !isPicked && !isKey && "border-foreground/8 opacity-50",
              )}
            >
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-md border text-xs font-bold",
                  !showState && "border-foreground/15 text-muted-foreground",
                  showState && isKey && "border-ok bg-ok text-white",
                  showState && isPicked && !isKey && "border-danger bg-danger text-white",
                  showState && !isPicked && !isKey && "border-foreground/10 text-muted-foreground",
                )}
              >
                {o.key}
              </span>
              <span className="flex-1">{o.text}</span>
              {showState && isKey && <span className="text-xs font-semibold text-ok">Kunci</span>}
              {showState && isPicked && !isKey && <span className="text-xs font-semibold text-danger">Jawabanmu</span>}
            </button>
          );
        })}
      </div>

      {/* garis passing — muncul setelah menjawab */}
      {answered && (
        <div className="border-t border-foreground/8 px-4 py-3 taste-skill-ignore">
          <div className="mb-2 flex items-baseline justify-between text-xs">
            <span className="text-muted-foreground">Skormu pada subtes ini</span>
            <span className={cn("num font-bold", correct ? "text-ok" : "text-danger")}>
              {correct ? "di atas passing" : "di bawah passing"}
            </span>
          </div>
          <div className="relative h-2.5 w-full rounded-full bg-secondary">
            {/* fill = 100 bila benar, kecil bila salah */}
            <div
              className={cn(
                "absolute left-0 top-0 h-full rounded-full transition-[width] duration-700",
                correct ? "bg-ok" : "bg-danger",
              )}
              style={{ width: correct ? "100%" : "14%" }}
            />
            {/* garis passing */}
            <div className="absolute top-[-4px] h-[18px] w-[2px] rounded bg-foreground/70" style={{ left: "65%" }}>
              <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] text-muted-foreground whitespace-nowrap">
                passing 65
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
