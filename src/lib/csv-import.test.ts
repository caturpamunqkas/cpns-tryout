import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";
import { parseQuestionsCsv, importQuestions } from "./csv-import";

const prisma = new PrismaClient();

const VALID_TWK = [
  "subtes,category,subcategory,content_md,images,option_a,option_b,option_c,option_d,option_e,answer_key,option_scores,discussion_md",
  'TWK,Nasionalisme,,"| A | B |\n|---|---|\n| 4 | 1 |\nNilai x adalah ....",,a,b,c,d,e,B,"",Jawaban B karena...',
  "TWK,Nasionalisme,,Soal kedua tanpa gambar,,a,b,c,d,e,A,,,Bahasan soal dua",
].join("\n");

const VALID_TKP_ROW =
  'TKP,Kerja Sama,,Soal TKP contoh,,a,b,c,d,e,,2,5,3,1,4,Pembahasan TKP';

beforeEach(async () => {
  await prisma.answerEvent.deleteMany();
  await prisma.attemptQuestion.deleteMany();
  await prisma.attempt.deleteMany();
  await prisma.question.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("parseQuestionsCsv", () => {
  test("CSV valid 2 baris (dengan tabel markdown) -> rows 2, errors 0", () => {
    const { rows, errors } = parseQuestionsCsv(VALID_TWK);
    expect(errors).toHaveLength(0);
    expect(rows).toHaveLength(2);
    expect(rows[0].contentMd).toContain("| A | B |");
    expect(rows[0].options).toEqual([
      { key: "A", text: "a" },
      { key: "B", text: "b" },
      { key: "C", text: "c" },
      { key: "D", text: "d" },
      { key: "E", text: "e" },
    ]);
  });

  test("baris TKP tanpa option_scores -> error field option_scores", () => {
    const csv = [
      "subtes,category,content_md,option_a,option_b,option_c,option_d,option_e,answer_key,option_scores",
      "TKP,K,S,a,b,c,d,e,,",
    ].join("\n");
    const { errors } = parseQuestionsCsv(csv);
    expect(errors).toHaveLength(1);
    expect(errors[0].field).toBe("option_scores");
  });

  test("subtes tak dikenal -> error", () => {
    const csv = [
      "subtes,category,content_md,option_a,option_b,option_c,option_d,option_e,answer_key",
      "ABC,K,S,a,b,c,d,e,A",
    ].join("\n");
    const { errors } = parseQuestionsCsv(csv);
    expect(errors).toHaveLength(1);
    expect(errors[0].field).toBe("subtes");
  });

  test("TWK tanpa answer_key -> error", () => {
    const csv = [
      "subtes,category,content_md,option_a,option_b,option_c,option_d,option_e,answer_key",
      "TWK,K,S,a,b,c,d,e,",
    ].join("\n");
    const { errors } = parseQuestionsCsv(csv);
    expect(errors.some((e) => e.field === "answer_key")).toBe(true);
  });

  test("lebih dari satu jenis error dilaporkan per baris", () => {
    const csv = [
      "subtes,category,content_md,option_a,option_b,option_c,option_d,option_e,answer_key",
      "TWK,K,,a,b,c,d,e,A",
    ].join("\n");
    const { errors } = parseQuestionsCsv(csv);
    expect(errors.some((e) => e.field === "content_md")).toBe(true);
  });
});

describe("importQuestions", () => {
  test("import CSV dengan gambar; gambar hilang -> error per baris; duplikat -> skipped", async () => {
    const dir = mkdtempSync(join(tmpdir(), "csvimp-"));
    try {
      writeFileSync(join(dir, "q1.png"), "fakepng");
      const csv = [
        "subtes,category,content_md,images,option_a,option_b,option_c,option_d,option_e,answer_key",
        "TWK,K,Soal satu,,a,b,c,d,e,A",
        "TIU,K,Soal gambar,q1.png;a1.png,a,b,c,d,e,B",
      ].join("\n");
      const first = await importQuestions(prisma, csv, dir);
      expect(first.inserted).toBe(1); // baris 2 error gambar a1.png tidak ada
      expect(first.errors).toHaveLength(1);
      expect(first.errors[0].field).toBe("images");

      const again = await importQuestions(prisma, csv, dir);
      expect(again.inserted).toBe(0);
      expect(again.skipped).toBe(1);
      expect(await prisma.question.count()).toBe(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("CSV valid 2 baris diimport 2x -> inserted 2 lalu skipped 2", async () => {
    const dir = mkdtempSync(join(tmpdir(), "csvimp-"));
    try {
      const csv = VALID_TWK;
      const first = await importQuestions(prisma, csv, dir);
      expect(first.inserted).toBe(2);
      const second = await importQuestions(prisma, csv, dir);
      expect(second.skipped).toBe(2);
      expect(await prisma.question.count()).toBe(2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("import TKP menyimpan option_scores JSON", async () => {
    const dir = mkdtempSync(join(tmpdir(), "csvimp-"));
    try {
      const csv = [
        "subtes,category,content_md,option_a,option_b,option_c,option_d,option_e,answer_key,option_scores,discussion_md",
        `TKP,Kerja Sama,Soal TKP contoh,a,b,c,d,e,,2;5;3;1;4,Pembahasan TKP`,
      ].join("\n");
      const res = await importQuestions(prisma, csv, dir);
      expect(res.inserted).toBe(1);
      const q = await prisma.question.findFirst({ where: { subtes: "TKP" } });
      expect(JSON.parse(q!.optionScores!)).toEqual({ A: 2, B: 5, C: 3, D: 1, E: 4 });
      expect(q!.discussionMd).toBe("Pembahasan TKP");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("template contoh + opsi jawaban bergambar", () => {
  test("file contoh-bank-soal.csv valid: TWK, TIU bergambar, TKP opsi gambar", () => {
    const csv = readFileSync(join(process.cwd(), "public/templates/contoh-bank-soal.csv"), "utf8");
    const { rows, errors } = parseQuestionsCsv(csv);
    expect(errors).toEqual([]);
    expect(rows.map((r) => r.subtes)).toEqual(["TWK", "TIU", "TKP"]);
    expect(rows[1].images).toEqual(["contoh-soal-grafik.svg"]);
    expect(rows[2].images).toEqual(["contoh-soal-tkp.svg"]);
    expect(rows[2].options.map((o) => o.image)).toEqual([
      "contoh-opsi-a.svg",
      "contoh-opsi-b.svg",
      "contoh-opsi-c.svg",
      "contoh-opsi-d.svg",
      "contoh-opsi-e.svg",
    ]);
    expect(rows[2].options.every((o) => o.text === "")).toBe(true);
    expect(rows[2].optionScores).toEqual({ A: 5, B: 4, C: 3, D: 2, E: 1 });
    expect(rows.map((r) => r.hots)).toEqual([false, true, true]);
  });

  test("kolom hots 'ya'/'1'/'true' tersimpan, kosong/'tidak' = false", async () => {
    const dir = mkdtempSync(join(tmpdir(), "csvhots-"));
    try {
      const csv = [
        "subtes,category,content_md,option_a,option_b,option_c,option_d,option_e,answer_key,hots",
        "TWK,H,Soal HOTS satu,a,b,c,d,e,A,ya",
        "TWK,H,Soal biasa,a,b,c,d,e,A,tidak",
        "TWK,H,Soal HOTS dua,a,b,c,d,e,A,1",
      ].join("\n");
      const res = await importQuestions(prisma, csv, dir);
      expect(res.inserted).toBe(3);
      const rows = await prisma.question.findMany({ where: { contentMd: { in: ["Soal HOTS satu", "Soal biasa", "Soal HOTS dua"] } }, orderBy: { id: "asc" } });
      expect(rows.map((r) => r.hots)).toEqual([true, false, true]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("opsi tanpa teks dan tanpa gambar -> error options", () => {
    const csv = [
      "subtes,category,content_md,option_a,option_b,option_c,option_d,option_e,option_image_a,answer_key",
      "TWK,K,Soal,a,b,c,d,,gambar-a.png,A",
    ].join("\n");
    const { errors } = parseQuestionsCsv(csv);
    expect(errors).toHaveLength(1);
    expect(errors[0].field).toBe("options");
  });

  test("import menyimpan opsi bergambar & melaporkan gambar opsi yang hilang", async () => {
    const dir = mkdtempSync(join(tmpdir(), "csvimp-"));
    try {
      writeFileSync(join(dir, "opt-a.png"), "x");
      writeFileSync(join(dir, "opt-b.png"), "x");
      const csv = [
        "subtes,category,content_md,option_a,option_b,option_c,option_d,option_e,option_image_a,option_image_b,option_image_c,option_image_d,option_image_e,option_scores",
        "TKP,K,Soal situasi,label a,label b,label c,label d,label e,opt-a.png,,,,,5;4;3;2;1",
        "TKP,K,Soal situasi dua,label a,label b,label c,label d,label e,missing.png,,,,,5;4;3;2;1",
      ].join("\n");
      const res = await importQuestions(prisma, csv, dir);
      expect(res.inserted).toBe(1);
      expect(res.errors).toHaveLength(1);
      expect(res.errors[0].field).toBe("images");
      expect(res.errors[0].message).toContain("missing.png");
      const q = await prisma.question.findFirst({ where: { subtes: "TKP" } });
      const opts = JSON.parse(q!.options) as { key: string; text: string; image?: string }[];
      expect(opts[0]).toEqual({ key: "A", text: "label a", image: "opt-a.png" });
      expect(opts[1].image).toBeUndefined();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
