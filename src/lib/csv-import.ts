import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import Papa from "papaparse";
import type { PrismaClient, Prisma } from "@prisma/client";
import type { Subtes } from "./config";
import type { PrismaTx } from "./db";

export interface CsvOption {
  key: string;
  text: string;
  /** Nama file gambar opsi (di folder yang sama dengan gambar soal), opsional. */
  image?: string;
}

export interface CsvRow {
  row: number;
  subtes: Subtes;
  category: string;
  subcategory?: string;
  contentMd: string;
  images: string[];
  /** Spesifikasi figural (JSON mentah kolom `figural`), divalidasi di sisi render. */
  figural?: string;
  options: CsvOption[];
  answerKey?: string;
  optionScores?: Record<string, number>;
  discussionMd?: string;
  /** Soal HOTS (kolom `hots`: ya/1/true). */
  hots: boolean;
}

export interface RowError {
  row: number;
  field: string;
  message: string;
}

export interface ParseResult {
  rows: CsvRow[];
  errors: RowError[];
}

export interface ImportResult {
  inserted: number;
  skipped: number;
  errors: RowError[];
}

const SUBTES_VALUES: Subtes[] = ["TWK", "TIU", "TKP"];
const OPTION_KEYS = ["A", "B", "C", "D", "E"];

function contentHash(subtes: string, category: string, contentMd: string, extra = ""): string {
  return createHash("sha256").update(`${subtes}|${category}|${contentMd}${extra ? `|${extra}` : ""}`).digest("hex");
}

function parseOptionScores(raw: string): Record<string, number> | undefined {
  const parts = raw.split(";").map((s) => s.trim());
  if (parts.length !== 5) return undefined;
  const scores: Record<string, number> = {};
  for (let i = 0; i < 5; i++) {
    const n = Number(parts[i]);
    if (!Number.isInteger(n) || n < 1 || n > 5) return undefined;
    scores[OPTION_KEYS[i]] = n;
  }
  return scores;
}

export function parseQuestionsCsv(csv: string): ParseResult {
  const parsed = Papa.parse<Record<string, string>>(csv, {
    header: true,
    skipEmptyLines: "greedy",
    newline: "\n",
    transformHeader: (h) => h.trim(),
  });
  const rows: CsvRow[] = [];
  const errors: RowError[] = [];

  parsed.data.forEach((d, idx) => {
    const rowNo = idx + 2; // +1 header, +1 1-based
    let ok = true;

    const subtes = (d.subtes ?? "").trim().toUpperCase();
    if (!SUBTES_VALUES.includes(subtes as Subtes)) {
      errors.push({ row: rowNo, field: "subtes", message: `Subtes tidak dikenal: "${d.subtes}" (harus TWK/TIU/TKP)` });
      ok = false;
    }

    const contentMd = (d.content_md ?? "").trim();
    if (!contentMd) {
      errors.push({ row: rowNo, field: "content_md", message: "Teks soal kosong" });
      ok = false;
    }

    const options: CsvOption[] = OPTION_KEYS.map((k) => {
      const text = (d[`option_${k.toLowerCase()}`] ?? "").trim();
      const image = (d[`option_image_${k.toLowerCase()}`] ?? "").trim();
      return image ? { key: k, text, image } : { key: k, text };
    });
    if (options.some((o) => !o.text && !o.image)) {
      errors.push({
        row: rowNo,
        field: "options",
        message: "Ada pilihan jawaban kosong (A-E wajib berisi teks atau gambar)",
      });
      ok = false;
    }

    const images = (d.images ?? "")
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean);

    let answerKey: string | undefined;
    let optionScores: Record<string, number> | undefined;

    if (subtes === "TKP") {
      optionScores = parseOptionScores((d.option_scores ?? "").trim());
      if (!optionScores) {
        errors.push({ row: rowNo, field: "option_scores", message: "TKP wajib option_scores: 5 angka 1-5 dipisah titik koma urut A-E" });
        ok = false;
      }
    } else if (SUBTES_VALUES.includes(subtes as Subtes)) {
      answerKey = (d.answer_key ?? "").trim().toUpperCase();
      if (!OPTION_KEYS.includes(answerKey)) {
        errors.push({ row: rowNo, field: "answer_key", message: `${subtes} wajib answer_key A-E` });
        ok = false;
      }
    }

    if (!ok) return;
    rows.push({
      row: rowNo,
      subtes: subtes as Subtes,
      category: (d.category ?? "").trim() || "umum",
      subcategory: (d.subcategory ?? "").trim() || undefined,
      contentMd,
      images,
      figural: (d.figural ?? "").trim() || undefined,
      options,
      answerKey,
      optionScores,
      discussionMd: (d.discussion_md ?? "").trim() || undefined,
      hots: /^(1|y|ya|yes|true|hots)$/i.test((d.hots ?? "").trim()),
    });
  });

  return { rows, errors };
}

export async function importQuestions(
  db: PrismaClient | PrismaTx,
  csv: string,
  imageDir: string
): Promise<ImportResult> {
  const { rows, errors } = parseQuestionsCsv(csv);

  // cek keberadaan file gambar (nomor baris dibawa langsung dari parse)
  const imageErrors: RowError[] = [];
  const validRows: CsvRow[] = [];
  for (const row of rows) {
    const allFiles = [...row.images, ...row.options.map((o) => o.image).filter((x): x is string => Boolean(x))];
    const missing = [...new Set(allFiles)].filter((img) => !existsSync(join(imageDir, img)));
    if (missing.length > 0) {
      imageErrors.push({ row: row.row, field: "images", message: `File gambar tidak ditemukan: ${missing.join(", ")}` });
    } else {
      validRows.push(row);
    }
  }

  // dedup batch: satu findMany, bukan N findFirst
  const hashes = validRows.map((r) => contentHash(r.subtes, r.category, r.contentMd, r.figural ?? ""));
  const existing = await db.question.findMany({
    where: { contentHash: { in: hashes } },
    select: { contentHash: true },
  });
  const existingSet = new Set(existing.map((q) => q.contentHash));

  let inserted = 0;
  let skipped = 0;
  for (const row of validRows) {
    const hash = contentHash(row.subtes, row.category, row.contentMd, row.figural ?? "");
    if (existingSet.has(hash)) {
      skipped += 1;
      continue;
    }
    await db.question.create({
      data: {
        subtes: row.subtes,
        category: row.category,
        subcategory: row.subcategory,
        contentMd: row.contentMd,
        images: JSON.stringify(row.images),
        figural: row.figural ?? null,
        options: JSON.stringify(row.options),
        answerKey: row.answerKey,
        optionScores: row.optionScores ? JSON.stringify(row.optionScores) : null,
        discussionMd: row.discussionMd,
        hots: row.hots,
        contentHash: hash,
      },
    });
    inserted += 1;
    existingSet.add(hash); // cegah duplikat dalam satu file
  }

  return { inserted, skipped, errors: [...errors, ...imageErrors] };
}
