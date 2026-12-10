import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { PrismaClient } from "@prisma/client";
import { createSession } from "@/lib/auth";
import { POST as startAttempt } from "./attempts/route";
import { GET as getState } from "./attempts/[id]/state/route";
import { POST as finishAttempt } from "./attempts/[id]/finish/route";
import { GET as getResult } from "./attempts/[id]/result/route";

const prisma = new PrismaClient();

let adminId = 0;
let userId = 0;
let examId = 0;
let liteId = 0;
let proId = 0;
let adminToken = "";
let liteToken = "";
let proToken = "";
let qid = 0;

const CFG = { twk: { count: 2, durationMin: 30 }, tiu: { count: 2, durationMin: 40 }, tkp: { count: 2, durationMin: 40 } };

async function seedBank() {
  for (const s of ["TWK", "TIU", "TKP"] as const) {
    for (let i = 0; i < 3; i++) {
      qid += 1;
      await prisma.question.create({
        data: {
          subtes: s, category: `c-${s}`, contentMd: `soal ${qid}`, images: "[]",
          options: JSON.stringify([{ key: "A", text: "a" }, { key: "B", text: "b" }]),
          answerKey: s === "TKP" ? null : "A",
          optionScores: s === "TKP" ? JSON.stringify({ A: 5, B: 1 }) : null,
          discussionMd: "Pembahasan rahasia", contentHash: `h-${qid}-${Date.now()}-${Math.random()}`,
        },
      });
    }
  }
}

beforeAll(async () => {
  process.env.AUTH_SECRET = "test-secret";
  await prisma.answerEvent.deleteMany();
  await prisma.attemptQuestion.deleteMany();
  await prisma.attempt.deleteMany();
  await prisma.userPackage.deleteMany();
  await prisma.user.deleteMany();
  await prisma.question.deleteMany();
  await prisma.exam.deleteMany();

  const lite = await prisma.package.upsert({ where: { code: "lite" }, update: { features: JSON.stringify(["answer_key"]) }, create: { code: "lite", name: "Lite", quota: 10, features: JSON.stringify(["answer_key"]) } });
  const pro = await prisma.package.upsert({ where: { code: "pro" }, update: { features: JSON.stringify(["answer_key", "written_discussion", "score_graph", "ai_analysis"]) }, create: { code: "pro", name: "Pro", quota: 50, features: JSON.stringify(["answer_key", "written_discussion", "score_graph", "ai_analysis"]) } });
  liteId = lite.id; proId = pro.id;
  await seedBank();
  const exam = await prisma.exam.create({ data: { slug: `e-${Date.now()}`, title: "Tryout API", config: JSON.stringify(CFG), published: true } });
  examId = exam.id;

  const admin = await prisma.user.create({ data: { email: `adm-${Date.now()}@test`, passwordHash: "x:y", name: "Admin", role: "ADMIN" } });
  adminId = admin.id;
  adminToken = await createSession({ id: adminId, role: "ADMIN" });

  const liteUser = await prisma.user.create({ data: { email: `lite-${Date.now()}@test`, passwordHash: "x:y", name: "Lite User", role: "PESERTA", packages: { create: { packageId: liteId, quotaRemaining: 5, active: true } } } });
  userId = liteUser.id;
  liteToken = await createSession({ id: userId, role: "PESERTA" });

  const proUser = await prisma.user.create({ data: { email: `pro-${Date.now()}@test`, passwordHash: "x:y", name: "Pro User", role: "PESERTA", packages: { create: { packageId: proId, quotaRemaining: 5, active: true } } } });
  proToken = await createSession({ id: proUser.id, role: "PESERTA" });
});

afterAll(async () => { await prisma.$disconnect(); });

function reqWithToken(token: string, path = "http://x/api", init?: RequestInit): Request {
  return new Request(path, { ...init, headers: { Cookie: `session=${token}`, ...(init?.headers ?? {}) } });
}

describe("API attempts", () => {
  test("start attempt memerlukan paket aktif", async () => {
    const r = await startAttempt(reqWithToken(liteToken, "http://x", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ examId }),
    }), { params: Promise.resolve({}) });
    expect(r.status).toBe(201);
    const data = await r.json();
    expect(data.attemptId).toBeTypeOf("number");
  });

  test("state tidak membocorkan kunci/pembahasan", async () => {
    const attempt = await prisma.attempt.findFirst({ where: { userId }, orderBy: { id: "desc" } });
    const r = await getState(reqWithToken(liteToken), { params: Promise.resolve({ id: String(attempt!.id) }) });
    expect(r.status).toBe(200);
    const body = await r.json();
    const s = JSON.stringify(body);
    expect(s).not.toContain("answerKey");
    expect(s).not.toContain("discussionMd");
    expect(s).not.toContain("optionScores");
  });

  test("finish -> result: lite dapat answerKey tapi TIDAK discussionMd", async () => {
    const attempt = await prisma.attempt.findFirst({ where: { userId }, orderBy: { id: "desc" } });
    const fr = await finishAttempt(reqWithToken(liteToken, "http://x", { method: "POST" }), { params: Promise.resolve({ id: String(attempt!.id) }) });
    expect(fr.status).toBe(200);
    const rr = await getResult(reqWithToken(liteToken), { params: Promise.resolve({ id: String(attempt!.id) }) });
    expect(rr.status).toBe(200);
    const body = await rr.json();
    expect(body.perQuestion[0].answerKey).toBeTypeOf("string");
    expect(body.perQuestion[0].discussionMd).toBeUndefined();
  });

  test("pro: result menyertakan discussionMd", async () => {
    // buat attempt untuk pro user via handler
    const sr = await startAttempt(reqWithToken(proToken, "http://x", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ examId }),
    }), { params: Promise.resolve({}) });
    expect(sr.status).toBe(201);
    const attempt = await prisma.attempt.findFirst({ where: { userId: (await prisma.user.findMany({ where: { email: { contains: "pro-" } } }))[0].id }, orderBy: { id: "desc" } });
    const fr = await finishAttempt(reqWithToken(proToken, "http://x", { method: "POST" }), { params: Promise.resolve({ id: String(attempt!.id) }) });
    expect(fr.status).toBe(200);
    const rr = await getResult(reqWithToken(proToken), { params: Promise.resolve({ id: String(attempt!.id) }) });
    const body = await rr.json();
    expect(body.perQuestion[0].discussionMd).toBe("Pembahasan rahasia");
  });
});
