import { FiguralBox } from "@/components/FiguralBox";
import type { GambarSoal } from "@/lib/figural";

function Slot() {
  return (
    <div
      className="flex size-20 items-center justify-center rounded-lg border-2 border-dashed border-border bg-secondary text-2xl font-bold text-muted-foreground"
      aria-label="gambar yang dicari"
    >
      ?
    </div>
  );
}

/**
 * Stimulus gambar untuk soal figural TIU.
 * Opsi (A-E) dirender terpisah di daftar jawaban Runner.
 */
export function FiguralSoal({ data }: { data: GambarSoal }) {
  if (data.tipe === "ketidaksamaan") return null;

  if (data.tipe === "matriks_3x3") {
    return (
      <div className="my-4 flex flex-col gap-3">
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          {data.prompt.slice(0, 8).map((s, i) => (
            <FiguralBox key={i} shape={s} size={88} />
          ))}
          <Slot />
        </div>
      </div>
    );
  }

  if (data.tipe === "serial") {
    return (
      <div className="my-4 flex flex-wrap items-center gap-2">
        {data.prompt.map((s, i) => (
          <div key={i} className="flex items-center gap-2">
            <FiguralBox shape={s} size={80} />
            <span className="text-2xl text-muted-foreground" aria-hidden="true">
              →
            </span>
          </div>
        ))}
        <Slot />
      </div>
    );
  }

  // analogi: A : B = C : ?
  const [a, b, c] = data.prompt;
  return (
    <div className="my-4 flex flex-wrap items-center gap-2.5">
      {a && <FiguralBox shape={a} size={80} />}
      <span className="text-2xl text-muted-foreground" aria-hidden="true">
        :
      </span>
      {b && <FiguralBox shape={b} size={80} />}
      <span className="text-2xl text-muted-foreground" aria-hidden="true">
        =
      </span>
      {c && <FiguralBox shape={c} size={80} />}
      <span className="text-2xl text-muted-foreground" aria-hidden="true">
        :
      </span>
      <Slot />
    </div>
  );
}
