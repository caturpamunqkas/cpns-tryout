/**
 * Import bank soal CPNS dari CSV cpns-main ke database cpns-tryout.
 *
 * Pemakaian:
 *   npx tsx scripts/import-bank-soal.ts [dirBankSoal]
 * Default dirBankSoal: ../cpns-main/cpns-main/bank_soal
 *
 * Sumber: twk.csv, tiu.csv, tkp.csv, tiu_figural.csv + file kunci/pembahasan.
 * Hasil dipetakan ke template CSV cpns-tryout lalu masuk lewat importQuestions
 * (validasi + dedup contentHash sama dengan upload manual admin).
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import Papa from "papaparse";
import { PrismaClient } from "@prisma/client";
import { importQuestions } from "../src/lib/csv-import";

const prisma = new PrismaClient();

const ROOT = process.cwd();
const DIR = resolve(ROOT, process.argv[2] ?? "../cpns-main/cpns-main/bank_soal");

type Row = Record<string, string>;

function readCsv(name: string): Row[] {
  const p = resolve(DIR, name);
  if (!existsSync(p)) return [];
  const txt = readFileSync(p, "utf-8").replace(/^\uFEFF/, "");
  const out = Papa.parse<Row>(txt, { header: true, skipEmptyLines: "greedy" }).data;
  return out.map((r) => {
    const clean: Row = {};
    for (const [k, v] of Object.entries(r)) clean[k.trim()] = (v ?? "").trim();
    return clean;
  });
}

function pick(r: Row, ...keys: string[]): string {
  for (const k of keys) {
    if (r[k] !== undefined && r[k] !== "") return r[k];
  }
  return "";
}

/** Normalisasi nama tema jadi nama kategori yang rapi. */
function category(tema: string, subtes: string, figural: boolean): string {
  const t = tema.trim();
  if (figural) return "Figural";
  if (/^tema\s*\d+$/i.test(t)) {
    if (subtes === "TWK") return "TWK Tema " + t.replace(/^tema\s*/i, "");
    if (subtes === "TIU") return "TIU Tema " + t.replace(/^tema\s*/i, "");
  }
  return t || (subtes === "TKP" ? "TKP" : `${subtes} Umum`);
}

interface Built {
  subtes: "TWK" | "TIU" | "TKP";
  category: string;
  content_md: string;
  images: string;
  figural: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  option_e: string;
  answer_key: string;
  option_scores: string;
  discussion_md: string;
  hots: string;
}

const built: Built[] = [];
const problems: string[] = [];

function addSet(opts: {
  subtes: "TWK" | "TIU" | "TKP";
  file: string;
  kunciFile: string;
  pembahasanFile: string;
  figural?: boolean;
}) {
  const soal = readCsv(opts.file);
  const kunci = readCsv(opts.kunciFile);
  const pembahasan = new Map(readCsv(opts.pembahasanFile).map((r) => [pick(r, "no", "No"), r]));

  // TKP: kunci_tkp_pembahasan.csv kolom jawaban berisi "a=2,b=3,c=5,d=4,e=1"
  const tkpScores = new Map<string, Record<string, number>>();
  if (opts.subtes === "TKP") {
    for (const p of readCsv(opts.pembahasanFile)) {
      const no = pick(p, "no", "No");
      const parts = pick(p, "jawaban").split(",");
      const sc: Record<string, number> = {};
      for (const part of parts) {
        const m = part.match(/^\s*([a-eA-E])\s*=\s*(\d+)\s*$/);
        if (m) sc[m[1].toUpperCase()] = Number(m[2]);
      }
      if (no && Object.keys(sc).length === 5) tkpScores.set(no, sc);
    }
  }

  for (const r of soal) {
    const no = pick(r, "No", "no");
    const teks = pick(r, "Soal", "soal");
    if (!no || !teks) {
      problems.push(`${opts.file}: baris tanpa No/Soal dilewati`);
      continue;
    }
    const tema = pick(r, "Tema", "tema");
    const gambar = opts.figural ? pick(r, "Gambar") : "";
    const p = pembahasan.get(no);
    const k = kunci.find((x) => pick(x, "No", "no") === no);

    let answerKey = "";
    let optionScores = "";
    if (opts.subtes === "TKP") {
      const sc = tkpScores.get(no);
      if (!sc || Object.keys(sc).length !== 5) {
        problems.push(`${opts.file} no ${no}: skor TKP tidak lengkap`);
        continue;
      }
      optionScores = ["A", "B", "C", "D", "E"].map((h) => sc[h] ?? 0).join(";");
    } else {
      answerKey = (pick(p ?? {}, "jawaban") || pick(k ?? {}, "Jawaban", "jawaban")).toUpperCase();
      if (!"ABCDE".includes(answerKey) || answerKey.length !== 1) {
        problems.push(`${opts.file} no ${no}: kunci tidak valid (${answerKey})`);
        continue;
      }
    }

    built.push({
      subtes: opts.subtes,
      category: category(tema, opts.subtes, Boolean(opts.figural)),
      content_md: teks,
      images: "",
      figural: gambar,
      option_a: pick(r, "Pilihan A"),
      option_b: pick(r, "Pilihan B"),
      option_c: pick(r, "Pilihan C"),
      option_d: pick(r, "Pilihan D"),
      option_e: pick(r, "Pilihan E"),
      answer_key: answerKey,
      option_scores: optionScores,
      discussion_md: pick(p ?? {}, "pembahasan", "Pembahasan"),
      hots: "",
    });
  }
}

async function main() {
  if (!existsSync(DIR)) throw new Error(`Folder bank soal tidak ditemukan: ${DIR}`);

  addSet({ subtes: "TWK", file: "twk.csv", kunciFile: "kunci_twk.csv", pembahasanFile: "kunci_twk_pembahasan.csv" });
  addSet({ subtes: "TIU", file: "tiu.csv", kunciFile: "kunci_tiu.csv", pembahasanFile: "kunci_tiu_pembahasan.csv" });
  addSet({ subtes: "TKP", file: "tkp.csv", kunciFile: "kunci_tkp_pembahasan.csv", pembahasanFile: "kunci_tkp_pembahasan.csv" });
  addSet({
    subtes: "TIU",
    file: "tiu_figural.csv",
    kunciFile: "kunci_tiu_figural.csv",
    pembahasanFile: "kunci_tiu_figural.csv",
    figural: true,
  });

  const csv = Papa.unparse(built, { columns: Object.keys(built[0] ?? { subtes: "" }) });
  // 100 soal figural -> 3 duplikat (no 338, 341, 344 identik dengan 308, 311, 314)
  const result = await importQuestions(prisma, csv, resolve(ROOT, "public/media/questions"));

  console.log(`Sumber: ${DIR}`);
  console.log(`Total baris siap import: ${built.length}`);
  console.log(`Inserted: ${result.inserted}, skipped (duplikat): ${result.skipped}, errors: ${result.errors.length}`);
  if (problems.length) {
    console.log(`Peringatan sumber (${problems.length}):`);
    for (const p of problems.slice(0, 20)) console.log("  - " + p);
  }
  if (result.errors.length) {
    console.log("Error import:");
    for (const e of result.errors.slice(0, 20)) console.log(`  - baris ${e.row} [${e.field}] ${e.message}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
