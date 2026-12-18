export type FiguralShapeKind = "triangle" | "square" | "pentagon" | "hexagon" | "circle" | "flag";
export type FiguralFill = "none" | "solid" | "striped";

export interface FiguralShape {
  shape: FiguralShapeKind;
  fill: FiguralFill;
  rotation?: number;
  dots?: number;
  flipX?: boolean;
}

export type FiguralTipe = "matriks_3x3" | "serial" | "analogi" | "ketidaksamaan";

export interface GambarSoal {
  tipe: FiguralTipe;
  prompt: FiguralShape[];
  opsi: Record<string, FiguralShape>;
}

const BENTUK = new Set<FiguralShapeKind>(["triangle", "square", "pentagon", "hexagon", "circle", "flag"]);
const ARSIR = new Set<FiguralFill>(["none", "solid", "striped"]);
const TIPE = new Set<FiguralTipe>(["matriks_3x3", "serial", "analogi", "ketidaksamaan"]);

function bentukValid(v: unknown): v is FiguralShape {
  if (!v || typeof v !== "object") return false;
  const s = v as Record<string, unknown>;
  return (
    typeof s.shape === "string" &&
    BENTUK.has(s.shape as FiguralShapeKind) &&
    typeof s.fill === "string" &&
    ARSIR.has(s.fill as FiguralFill) &&
    (s.rotation === undefined || typeof s.rotation === "number") &&
    (s.dots === undefined || typeof s.dots === "number") &&
    (s.flipX === undefined || typeof s.flipX === "boolean")
  );
}

/** Parse kolom `Gambar` (JSON) dari bank soal cpns-main. Null bila kosong/rusak. */
export function parseGambar(raw: string | null | undefined): GambarSoal | null {
  if (!raw || !raw.trim()) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (typeof d.tipe !== "string" || !TIPE.has(d.tipe as FiguralTipe)) return null;
  if (!Array.isArray(d.prompt) || !d.prompt.every(bentukValid)) return null;
  if (!d.opsi || typeof d.opsi !== "object") return null;
  const opsi = d.opsi as Record<string, unknown>;
  for (const k of "ABCDE") if (!bentukValid(opsi[k])) return null;
  return { tipe: d.tipe as FiguralTipe, prompt: d.prompt, opsi: opsi as GambarSoal["opsi"] };
}

const NAMA_BENTUK: Record<FiguralShapeKind, string> = {
  triangle: "segitiga",
  square: "persegi",
  pentagon: "segilima",
  hexagon: "segienam",
  circle: "lingkaran",
  flag: "bendera",
};

/** Label aksesibilitas untuk satu gambar figural. */
export function labelGambar(s: FiguralShape): string {
  const bagian = [NAMA_BENTUK[s.shape] ?? s.shape];
  if (s.fill === "solid") bagian.push("arsiran penuh");
  if (s.fill === "striped") bagian.push("arsiran garis");
  if (s.dots) bagian.push(`${s.dots} titik`);
  if (s.rotation) bagian.push(`rotasi ${s.rotation} derajat`);
  if (s.flipX) bagian.push("cermin horizontal");
  return bagian.join(", ");
}
