"use client";

import { useState } from "react";
import Reveal from "@/components/landing/Reveal";

const STAGES = [
  { clause: "Pertama, pilih tryout", label: "tryout-skd-1", meta: "TWK 30 · TIU 35 · TKP 45" },
  { clause: "Kedua, kerjakan tiap subtes", label: "TIU — sedang berjalan", meta: "Soal 12/35 · sisa 27:41" },
  { clause: "Ketiga, lihat hasil & pembahasan", label: "Skor akhir", meta: "2.8 / 100 · lihat pembahasan" },
  { clause: "Terakhir, pantau perkembangan", label: "Grafik skor", meta: "TWK +4 · TIU +7 · TKP +3" },
];

function StageFrag({ label, meta }: { label: string; meta: string }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="text-sm font-semibold text-foreground">{label}</div>
      <div className="num text-xs text-muted-foreground">{meta}</div>
      <div className="mt-1 flex h-16 items-end gap-1.5">
        {[30, 45, 38, 60, 52, 74].map((v, i) => (
          <div key={i} className="flex-1 rounded-t bg-primary/70" style={{ height: `${v}px` }} />
        ))}
      </div>
    </div>
  );
}

export default function HowItWorks() {
  const [stage, setStage] = useState(0);

  return (
    <section id="cara" className="bg-secondary/40">
      <div className="mx-auto grid w-full max-w-[1200px] grid-cols-1 gap-6 px-6 pt-16 md:grid-cols-2">
        <Reveal>
          <h2 className="text-[clamp(36px,4.4vw,64px)] font-bold leading-[1.08] tracking-[-0.02em]">
            {STAGES[stage].clause}
          </h2>
        </Reveal>
        <Reveal delay={80}>
          <div data-ui className="flex h-full min-h-[180px] items-center justify-center rounded-xl border border-foreground/10 bg-card p-6 shadow-sm">
            <StageFrag label={STAGES[stage].label} meta={STAGES[stage].meta} />
          </div>
        </Reveal>
      </div>
      <div className="mx-auto w-full max-w-[1200px] px-6 pb-14">
        <input
          type="range"
          min={0}
          max={STAGES.length - 1}
          step={1}
          value={stage}
          onChange={(e) => setStage(Number(e.target.value))}
          className="how-range w-full"
          aria-label="Tahapan cara kerja"
        />
        <div className="mt-2 flex justify-between text-[15px]">
          {STAGES.map((s, i) => (
            <span key={i} className={i === stage ? "font-semibold text-foreground" : "text-muted-foreground"}>
              {s.clause.split(",")[0]}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
