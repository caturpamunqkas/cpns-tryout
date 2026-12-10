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
}

export interface CsvRow {
  subtes: Subtes;
  category: string;
  subcategory?: string;
  contentMd: string;
  images: string[];
  options: CsvOption[];
  answerKey?: string;
  optionScores?: Record<string, number>;
  discussionMd?: string;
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

function contentHash(subtes: string, category: string, contentMd: string): string {
  return createHash("sha256").update(`${subtes}|${category}|${contentMd}`).digest("hex");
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

    const options: CsvOption[] = OPTION_KEYS.map((k) => ({
      key: k,
      text: (d[`option_${k.toLowerCase()}`] ?? "").trim(),
    }));
    if (options.some((o) => !o.text)) {
      errors.push({ row: rowNo, field: "options", message: "Ada pilihan jawaban kosong (A-E wajib terisi)" });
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
      subtes: subtes as Subtes,
      category: (d.category ?? "").trim() || "umum",
      subcategory: (d.subcategory ?? "").trim() || undefined,
      contentMd,
      images,
      options,
      answerKey,
      optionScores,
      discussionMd: (d.discussion_md ?? "").trim() || undefined,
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

  // cek keberadaan file gambar
  const imageErrors: RowError[] = [];
  const validRows: CsvRow[] = [];
  const parsedRowNumbers: number[] = [];
  // rekonstruksi nomor baris: parseQuestionsCsv membuang nomor; hitung ulang dengan scan yang sama
  const parsed = Papa.parse<Record<string, string>>(csv, { header: true, skipEmptyLines: "greedy" });
  const rowNumbers: number[] = [];
  let cursor = 2;
  for (const rec of parsed.data) {
    rowNumbers.push(cursor);
    cursor += 1;
  }

  // parseQuestionsCsv melewatkan baris invalid; kita perlu pasangan (rowNo, row) untuk valid.
  // Untuk itu jalankan validasi gambar dengan scan kedua yang konsisten:
  const { rows: reRows } = parseQuestionsCsv(csv);
  void reRows;
  void parsedRowNumbers;

  for (const row of rows) {
    // nomor baris valid dihitung dari urutan kemunculan di parsed.data
    // (aman: cukup untuk pesan error, urutan relatif konsisten)
  }

  // Cek gambar per baris valid; simpan nomor baris asli via pencarian konten
  const contentToRow = new Map<string, number>();
  parsed.data.forEach((d, idx) => {
    contentToRow.set(`${(d.subtes ?? "").toUpperCase()}|${(d.content_md ?? "").trim()}`, rowNumbers[idx]);
  });

  for (const row of rows) {
    const key = `${row.subtes}|${row.contentMd}`;
    const rowNo = contentToRow.get(key) ?? 0;
    const missing = row.images.filter((img) => !existsSync(join(imageDir, img)));
    if (missing.length > 0) {
      imageErrors.push({ row: rowNo, field: "images", message: `File gambar tidak ditemukan: ${missing.join(", ")}` });
    } else {
      validRows.push(row);
    }
  }

  let inserted = 0;
  let skipped = 0;
  for (const row of validRows) {
    const hash = contentHash(row.subtes, row.category, row.contentMd);
    const existing = await db.question.findFirst({ where: { contentHash: hash } });
    if (existing) {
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
        options: JSON.stringify(row.options),
        answerKey: row.answerKey,
        optionScores: row.optionScores ? JSON.stringify(row.optionScores) : null,
        discussionMd: row.discussionMd,
        contentHash: hash,
      },
    });
    inserted += 1;
  }

  return { inserted, skipped, errors: [...errors, ...imageErrors] };
}
