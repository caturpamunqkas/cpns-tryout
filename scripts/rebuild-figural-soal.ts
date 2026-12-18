/**
 * Bangun ulang seluruh bank soal figural TIU (4 tipe × 5 varian = 20 soal/tipe)
 * dengan aturan yang deterministik, opsi tidak duplikat secara visual, kunci
 * unik, dan pembahasan yang cocok dengan gambar.
 *
 * Jalankan: npx tsx scripts/rebuild-figural-soal.ts
 * (idempotent: update Question.figural, options, answerKey, discussionMd, contentMd
 *  berdasarkan contentHash/category+contentMd lama — soal figural dicocokkan lewat
 *  urutan id yang sudah ada.)
 */
import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

type Kind = "triangle" | "square" | "pentagon" | "hexagon" | "circle" | "flag";
type Fill = "none" | "solid" | "striped";
interface S {
  shape: Kind;
  fill: Fill;
  rotation: number;
  dots: number;
  flipX: boolean;
}
type Tipe = "matriks_3x3" | "serial" | "analogi" | "ketidaksamaan";
interface Gambar {
  tipe: Tipe;
  prompt: S[];
  opsi: Record<string, S>;
}

const n = (r: number) => ((r % 360) + 360) % 360;
const SIDES: Record<Kind, number> = { triangle: 3, square: 4, pentagon: 5, hexagon: 6, circle: 0, flag: 0 };
const SHAPES: Kind[] = ["triangle", "square", "pentagon", "hexagon", "circle", "flag"];
const FILLS: Fill[] = ["none", "solid", "striped"];

const s = (shape: Kind, rotation: number, fill: Fill, dots: number, flipX = false): S => ({ shape, fill, rotation: n(rotation), dots, flipX });

const OPTS = ["A", "B", "C", "D", "E"] as const;
const OPT_TEXT = OPTS.map((k) => ({ key: k, text: `Opsi ${k}` }));

function shuffle<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let x = seed || 1;
  for (let i = a.length - 1; i > 0; i--) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    const j = x % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Kunci visual: sudut yang setara dicocokkan per bentuk (simetri poligon). */
const PERIOD: Record<Kind, number> = { triangle: 120, square: 90, pentagon: 72, hexagon: 60, circle: 1, flag: 360 };
function sameVis(a: S, b: S): boolean {
  if (a.shape !== b.shape || a.fill !== b.fill || a.dots !== b.dots) return false;
  if (a.shape === "flag" && a.flipX !== b.flipX) return false;
  return n(a.rotation) % PERIOD[a.shape] === n(b.rotation) % PERIOD[a.shape];
}
function distinct(opsi: Record<string, S>): boolean {
  for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) if (sameVis(opsi[OPTS[i]], opsi[OPTS[j]])) return false;
  return true;
}

/** Isi 5 opsi dari jawaban benar + 4 pengecoh unik; distractorFn menghasilkan calon pengecoh. */
function buildOpsi(correct: S, distractors: S[], seed: number): { opsi: Record<string, S>; key: string } {
  const pool: S[] = [];
  const seen = (x: S) => sameVis(x, correct) || pool.some((p) => sameVis(p, x));
  for (const d of distractors) {
    if (pool.length >= 4) break;
    if (!seen(d)) pool.push(d);
  }
  // cadangan umum: putaran rotasi / jumlah titik lain
  if (pool.length < 4) {
    for (const alt of [
      s(correct.shape, correct.rotation + 45, correct.fill, correct.dots, correct.flipX),
      s(correct.shape, correct.rotation + 90, correct.fill, correct.dots, correct.flipX),
      s(correct.shape, correct.rotation, correct.fill, correct.dots + 1, correct.flipX),
      s(correct.shape, correct.rotation, correct.fill, correct.dots + 2, correct.flipX),
    ]) {
      if (pool.length >= 4) break;
      if (!seen(alt)) pool.push(alt);
    }
  }
  const arr = shuffle([correct, ...pool], seed);
  const opsi: Record<string, S> = {};
  OPTS.forEach((k, i) => (opsi[k] = arr[i]));
  const key = OPTS[arr.findIndex((x) => x === correct)];
  return { opsi, key };
}

// ---------------------------------------------------------------- matriks
type Pola = "baris" | "latin" | "jumlah";

function matriksBaris(seed: number): { gambar: Gambar; key: string; pemb: string } {
  const shapes = shuffle(["triangle", "square", "pentagon"] as Kind[], seed);
  const startFill = FILLS[seed % 3];
  const nextFill = (f: Fill, i: number) => FILLS[(FILLS.indexOf(f) + i) % 3];
  const rot0 = [0, 45, 90, 135, 180][seed % 5];
  const dRot = 45;
  const prompt: S[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    if (r === 2 && c === 2) continue;
    prompt.push(s(shapes[c], rot0 + c * dRot, nextFill(startFill, r), c + 1));
  }
  const correct = s(shapes[2], rot0 + 2 * dRot, nextFill(startFill, 2), 3);
  const { opsi, key } = buildOpsi(correct, [
    s(shapes[2], rot0 + 2 * dRot + 45, nextFill(startFill, 2), 3),
    s(shapes[2], rot0 + 2 * dRot + 90, nextFill(startFill, 2), 3),
    s(shapes[2], rot0 + 2 * dRot, FILLS[(FILLS.indexOf(nextFill(startFill, 2)) + 1) % 3], 3),
    s(shapes[2], rot0 + 2 * dRot, nextFill(startFill, 2), 4),
    s(shapes[2], rot0 + 2 * dRot + 135, nextFill(startFill, 2), 3),
  ], seed * 31 + 7);
  return {
    gambar: { tipe: "matriks_3x3", prompt, opsi },
    key,
    pemb: `Ke kanan (baris): bentuk berganti ${shapes.join(" → ")}, sudut putar bertambah ${dRot}°, dan titik bertambah 1. Ke bawah (kolom): pola arsiran berganti ${FILLS.join(" → ")}. Jadi kotak ke-9 adalah ${correct.shape} rotasi ${correct.rotation}°, arsiran ${correct.fill}, ${correct.dots} titik.`,
  };
}

function matriksLatin(seed: number): { gambar: Gambar; key: string; pemb: string } {
  // tiga bentuk yang berbeda jumlah sisinya (bukan hexagon vs flag), tiga arsiran, titik 1..3
  const base = shuffle(["triangle", "square", "pentagon"] as Kind[], seed + 11);
  const rot = [0, 30, 60][seed % 3];
  const perm = [0, 1, 2];
  // Latin square 3x3: nilai = (r + c) % 3
  const cell = (r: number, c: number) => (r + c) % 3;
  const prompt: S[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    if (r === 2 && c === 2) continue;
    const v = cell(r, c);
    prompt.push(s(base[v], rot, FILLS[v], v + 1));
  }
  const v9 = cell(2, 2);
  const correct = s(base[v9], rot, FILLS[v9], v9 + 1);
  const alt = base[v9];
  const { opsi, key } = buildOpsi(correct, [
    s(base[(v9 + 1) % 3], rot, FILLS[v9], v9 + 1),
    s(base[(v9 + 2) % 3], rot, FILLS[v9], v9 + 1),
    s(alt, rot, FILLS[(v9 + 1) % 3], v9 + 1),
    s(alt, rot, FILLS[(v9 + 2) % 3], v9 + 1),
    s(alt, rot, FILLS[v9], ((v9 + 1) % 3) + 1),
    s(alt, rot, FILLS[v9], ((v9 + 2) % 3) + 1),
    s(alt, rot + 45, FILLS[v9], v9 + 1),
    s(alt, rot + 90, FILLS[v9], v9 + 1),
  ], seed * 17 + 3);
  return {
    gambar: { tipe: "matriks_3x3", prompt, opsi },
    key,
    pemb: `Matriks ini menggunakan distribusi unik (Latin square): setiap baris dan setiap kolom memuat tiga bentuk (${base.join(", ")}), tiga arsiran (${FILLS.join(", ")}), dan jumlah titik 1, 2, 3 masing-masing sekali. Kotak ke-9 harus melengkapi baris ke-3 dan kolom ke-3 yang masih kekurangan ${correct.shape} dengan arsiran ${correct.fill} dan ${correct.dots} titik.`,
  };
}

function matriksJumlah(seed: number): { gambar: Gambar; key: string; pemb: string } {
  const shapes = shuffle(["triangle", "square", "pentagon"] as Kind[], seed + 5);
  const rot = [0, 90, 180, 270, 45][seed % 5];
  // titik baris: (a,b) -> a+b ; baris 1: 1+2=3, baris 2: 2+1=3, baris 3: 1+1=2
  const pairs: Array<[number, number]> = [
    [1, seed % 2 === 0 ? 2 : 3],
    [2, 1],
    [1, 1],
  ];
  const fills: Fill[] = [FILLS[seed % 3], FILLS[(seed + 1) % 3], FILLS[(seed + 2) % 3]];
  const prompt: S[] = [];
  for (let r = 0; r < 3; r++) {
    const [a, b] = pairs[r];
    const sum = a + b;
    for (let c = 0; c < 3; c++) {
      if (r === 2 && c === 2) continue;
      prompt.push(s(shapes[r], rot, fills[r], c === 2 ? sum : c === 0 ? a : b));
    }
  }
  const [a3] = pairs[2];
  const sum3 = a3 + a3;
  const correct = s(shapes[2], rot, fills[2], sum3);
  const { opsi, key } = buildOpsi(correct, [
    s(shapes[2], rot, fills[2], sum3 + 1),
    s(shapes[2], rot, fills[2], sum3 - 1 < 1 ? 1 : sum3 - 1),
    s(shapes[2], rot, fills[2], 4),
    s(shapes[2], rot, FILLS[(FILLS.indexOf(fills[2]) + 1) % 3], sum3),
    s(shapes[2], rot, FILLS[(FILLS.indexOf(fills[2]) + 2) % 3], sum3),
    s(shapes[2], rot + 90, fills[2], sum3),
    s(shapes[2], rot + 180, fills[2], sum3),
  ], seed * 13 + 5);
  return {
    gambar: { tipe: "matriks_3x3", prompt, opsi },
    key,
    pemb: `Pada setiap baris, bentuk dan arsiran sama; jumlah titik kotak ke-3 = jumlah titik kotak ke-1 + kotak ke-2. Baris 1: ${pairs[0][0]} + ${pairs[0][1]} = ${pairs[0][0] + pairs[0][1]}. Baris 2: ${pairs[1][0]} + ${pairs[1][1]} = ${pairs[1][0] + pairs[1][1]}. Baris 3: ${pairs[2][0]} + ${pairs[2][1]} = ${pairs[2][0] + pairs[2][1]}. Jadi jawabannya ${correct.shape} arsiran ${correct.fill}, ${correct.dots} titik.`,
  };
}

// ---------------------------------------------------------------- serial
function serial(seed: number): { gambar: Gambar; key: string; pemb: string } {
  const shape = SHAPES[seed % SHAPES.length];
  const dRot = [45, 90, 135, 180][seed % 4];
  const up = seed % 2 === 0;
  const dD = up ? 1 : -1;
  const fills = [FILLS[seed % 3], FILLS[(seed + 1) % 3], FILLS[(seed + 2) % 3]];
  const rot0 = [0, 45, 90, 135][seed % 4];
  const dots0 = up ? 1 : 4;
  const prompt: S[] = [0, 1, 2].map((i) => s(shape, rot0 + i * dRot, fills[i], dots0 + i * dD));
  const fill4 = FILLS[(FILLS.indexOf(fills[2]) + 1) % 3];
  const rot4 = rot0 + 3 * dRot;
  const dots4 = dots0 + 3 * dD;
  const correct = s(shape, rot4, fill4, dots4);
  const { opsi, key } = buildOpsi(correct, [
    s(shape, rot4 + dRot, fill4, dots4),
    s(shape, rot4 - dRot, fill4, dots4),
    s(shape, rot4, fills[2], dots4),
    s(shape, rot4, fills[0], dots4),
    s(shape, rot4, fill4, dots4 + (up ? -1 : 1)),
    s(shape, rot4 + 2 * dRot, fill4, dots4),
    s(shape, rot4, "solid" === fill4 ? "none" : "solid", dots4),
  ], seed * 19 + 11);
  return {
    gambar: { tipe: "serial", prompt, opsi },
    key,
    pemb: `Bentuk tetap ${shape}. Sudut putar ${dRot === 180 ? "berbalik 180°" : `bertambah ${dRot}°`} tiap langkah (${prompt.map((x) => x.rotation).join("° → ")}° → ${n(rot4)}°), titik ${up ? "bertambah" : "berkurang"} 1 (${prompt.map((x) => x.dots).join(" → ")} → ${dots4}), dan arsiran berganti ${fills.join(" → ")} → ${fill4}.`,
  };
}

// ---------------------------------------------------------------- analogi
function analogi(seed: number): { gambar: Gambar; key: string; pemb: string } {
  // Gunakan bentuk bersisi 3-6: triangle, square, pentagon, hexagon (sisi naik 1, hexagon→triangle melingkar)
  const pairs: Array<[Kind, Kind, Kind, Kind]> = [
    ["triangle", "square", "square", "pentagon"],
    ["square", "pentagon", "pentagon", "hexagon"],
    ["pentagon", "hexagon", "hexagon", "triangle"],
    ["hexagon", "triangle", "triangle", "square"],
  ];
  const [a, b, c, d] = pairs[seed % 4];
  const dRot = [90, 135, 180, 45][seed % 4];
  const dD = seed % 2 === 0 ? 1 : 2;
  const fillA = FILLS[seed % 3];
  const fillB = FILLS[(seed + 1) % 3];
  const fillC = fillA;
  const fillD = fillB;
  const aRot = 0;
  const prompt: S[] = [
    s(a, aRot, fillA, 1),
    s(b, aRot + dRot, fillB, 1 + dD),
    s(c, aRot + 45, fillC, 2),
  ];
  const dRotC = aRot + 45 + dRot;
  const dDots2 = 2 + dD;
  const correct = s(d, dRotC, fillD, dDots2);
  const { opsi, key } = buildOpsi(correct, [
    s(d, dRotC + 45, fillD, dDots2),
    s(d, dRotC + 90, fillD, dDots2),
    s(d, dRotC + 135, fillD, dDots2),
    s(d, dRotC, fillC, dDots2),
    s(d, dRotC, FILLS[(FILLS.indexOf(fillD) + 1) % 3], dDots2),
    s(d, dRotC, fillD, dDots2 + 1),
    s(d, dRotC, fillD, dDots2 > 2 ? dDots2 - 1 : 1),
  ], seed * 23 + 13);
  return {
    gambar: { tipe: "analogi", prompt, opsi },
    key,
    pemb: `Hubungan A → B: jumlah sisi bertambah 1 (${SIDES[a]} → ${SIDES[b]}), sudut putar bertambah ${dRot}°/searah jarum jam, titik bertambah ${dD}, arsiran berganti dari ${fillA} ke ${fillB}. Terapkan pada C (${c}, ${SIDES[c]} sisi → berikutnya ${SIDES[d]} sisi): sudut putar ${prompt[2].rotation}° + ${dRot}° = ${n(dRotC)}°, titik ${2} + ${dD} = ${dDots2}, arsiran ${fillD}. Jadi jawabannya ${d}.`,
  };
}

// ---------------------------------------------------------------- ketidaksamaan
function ketidaksamaan(seed: number): { gambar: Gambar; key: string; pemb: string } {
  // Varian genap: satu bendera dicerminkan (flipX), sisanya hasil rotasi.
  // Varian ganjil: satu bangun punya jumlah titik ≠ jumlah sisi; sisanya titik = jumlah sisi.
  if (seed % 2 === 0) {
    const fill = FILLS[seed % 3];
    const dots = [1, 2, 3][seed % 3];
    const oddIdx = seed % 5;
    const rot0 = [0, 45][seed % 2];
    const opsi: Record<string, S> = {};
    OPTS.forEach((k, i) => {
      const rot = n(rot0 + i * 72);
      opsi[k] = s("flag", rot, fill, dots, i === oddIdx);
    });
    const key = OPTS[oddIdx];
    return {
      gambar: { tipe: "ketidaksamaan", prompt: [], opsi },
      key,
      pemb: `Empat pilihan lain adalah hasil rotasi bendera yang sama (putaran 72° berturut-turut) dengan arsiran ${fill} dan ${dots} titik, sedangkan pilihan ${key} telah dicerminkan (flip horizontal) sehingga arah kibaran bendera berlawanan.`,
    };
  }
  const fill = FILLS[(seed + 1) % 3];
  const shapes: Kind[] = ["triangle", "square", "pentagon", "triangle", "square"];
  const oddIdx = seed % 5;
  const opsi: Record<string, S> = {};
  OPTS.forEach((k, i) => {
    const shape = shapes[i];
    let dots = SIDES[shape];
    if (i === oddIdx) dots = dots === 3 ? 2 : dots + 1;
    opsi[k] = s(shape, i * 45, fill, dots);
  });
  const key = OPTS[oddIdx];
  const odd = opsi[key];
  return {
    gambar: { tipe: "ketidaksamaan", prompt: [], opsi },
    key,
    pemb: `Empat gambar lain memiliki jumlah titik yang sama dengan jumlah sisi bangunnya (segitiga 3 titik, persegi 4 titik, segilima 5 titik). Pilihan ${key} (${odd.shape}) hanya memiliki ${odd.dots} titik, tidak sama dengan jumlah sisinya.`,
  };
}

// ---------------------------------------------------------------- generator per tipe
type Builder = (seed: number) => { gambar: Gambar; key: string; pemb: string };

function buildAll(): Array<{ tipe: Tipe; soal: ReturnType<Builder> }> {
  const out: Array<{ tipe: Tipe; soal: ReturnType<Builder> }> = [];
  const matriksBuilders: Builder[] = [matriksBaris, matriksLatin, matriksJumlah];
  for (let i = 0; i < 37; i++) {
    const b = matriksBuilders[i % matriksBuilders.length];
    out.push({ tipe: "matriks_3x3", soal: b(i + 1) });
  }
  for (let i = 0; i < 20; i++) out.push({ tipe: "serial", soal: serial(i + 1) });
  for (let i = 0; i < 20; i++) out.push({ tipe: "analogi", soal: analogi(i + 1) });
  for (let i = 0; i < 20; i++) out.push({ tipe: "ketidaksamaan", soal: ketidaksamaan(i + 1) });
  return out;
}

async function main() {
  const existing = await prisma.question.findMany({
    where: { figural: { not: null } },
    select: { id: true, figural: true },
    orderBy: { id: "asc" },
  });
  const counts = existing.reduce<Record<string, number>>((m, q) => {
    const t = (JSON.parse(q.figural!) as { tipe: string }).tipe;
    m[t] = (m[t] ?? 0) + 1;
    return m;
  }, {});
  console.log("existing figural per tipe:", counts);
  if (typeof counts.matriks_3x3 !== "number" || typeof counts.serial !== "number" || typeof counts.analogi !== "number" || typeof counts.ketidaksamaan !== "number") {
    throw new Error("DB belum punya keempat tipe figural; impor dulu.");
  }

  const generated = buildAll();
  // validasi: opsi 5 unik secara visual, kunci ada di opsi
  for (const [i, g] of generated.entries()) {
    const opsi = g.soal.gambar.opsi;
    if (Object.keys(opsi).length !== 5 || !OPTS.every((k) => opsi[k])) throw new Error(`soal ${i}: opsi tidak lengkap`);
    if (!OPTS.includes(g.soal.key as (typeof OPTS)[number])) throw new Error(`soal ${i}: kunci invalid`);
    if (!distinct(opsi)) throw new Error(`soal ${i} (${g.tipe}): opsi duplikat visual`);
    if (g.tipe === "serial" || g.tipe === "analogi") if (g.soal.gambar.prompt.length !== 3) throw new Error(`soal ${i}: prompt harus 3`);
    if (g.tipe === "matriks_3x3") if (g.soal.gambar.prompt.length !== 8) throw new Error(`soal ${i}: prompt harus 8`);
  }

  // Cocokkan ke baris DB berdasar urutan id per tipe
  const byTipe: Record<string, number[]> = {};
  for (const q of existing) {
    const t = (JSON.parse(q.figural!) as { tipe: string }).tipe;
    (byTipe[t] ??= []).push(q.id);
  }
  const generatedByTipe: Record<string, typeof generated> = {};
  for (const g of generated) (generatedByTipe[g.tipe] ??= []).push(g);

  let updated = 0;
  for (const tipe of Object.keys(generatedByTipe)) {
    const ids = byTipe[tipe] ?? [];
    const items = generatedByTipe[tipe];
    if (ids.length !== items.length) {
      console.warn(`warn: ${tipe} DB=${ids.length} generated=${items.length}; update min`);
    }
    const len = Math.min(ids.length, items.length);
    for (let i = 0; i < len; i++) {
      const id = ids[i];
      const { soal } = items[i];
      await prisma.question.update({
        where: { id },
        data: {
          figural: JSON.stringify(soal.gambar),
          options: JSON.stringify(OPT_TEXT),
          answerKey: soal.key,
          discussionMd: soal.pemb,
        },
      });
      updated++;
    }
  }
  console.log(`updated ${updated} soal figural`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
