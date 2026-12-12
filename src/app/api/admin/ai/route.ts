import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";
import { callGemini } from "@/lib/ai/gemini";

const mask = (k: string) => (k.length > 6 ? `${k.slice(0, 4)}…${k.slice(-4)}` : "…");

/** GET — config AI + daftar key (dimask). */
export const GET = withAuth("ADMIN", async () => {
  const [cfg, keys] = await Promise.all([
    prisma.aiConfig.findUnique({ where: { id: 1 } }),
    prisma.aiKey.findMany({ orderBy: { id: "asc" } }),
  ]);
  return json({
    model: cfg?.model ?? "gemini-2.5-flash",
    keys: keys.map((k) => ({ id: k.id, label: k.label, masked: mask(k.key), createdAt: k.createdAt })),
  });
});

/** POST — set model (dan/atau tambah key). */
export const POST = withAuth("ADMIN", async (req) => {
  const body = await req.json().catch(() => null);
  const model = typeof body?.model === "string" ? body.model.trim() : "";
  const key = typeof body?.key === "string" ? body.key.trim() : "";
  const label = typeof body?.label === "string" ? body.label.trim() : "";

  if (model) {
    await prisma.aiConfig.upsert({ where: { id: 1 }, update: { model }, create: { id: 1, model } });
  }
  if (key) {
    const exists = await prisma.aiKey.findUnique({ where: { key } });
    if (exists) return err("API key sudah terdaftar", 409);
    await prisma.aiKey.create({ data: { key, label: label || null } });
  }
  if (!model && !key) return err("model atau key wajib diisi", 400);

  const [cfg, keys] = await Promise.all([
    prisma.aiConfig.findUnique({ where: { id: 1 } }),
    prisma.aiKey.findMany({ orderBy: { id: "asc" } }),
  ]);
  return json({
    model: cfg?.model ?? "gemini-2.5-flash",
    keys: keys.map((k) => ({ id: k.id, label: k.label, masked: mask(k.key), createdAt: k.createdAt })),
  });
});

/** POST test — kirim prompt uji ke model + key tertentu. */
export const PATCH = withAuth("ADMIN", async (req) => {
  const body = await req.json().catch(() => null);
  const { action } = body ?? {};
  if (action === "test") {
    const cfg = await prisma.aiConfig.findUnique({ where: { id: 1 } });
    const model = body?.model || cfg?.model || "gemini-2.5-flash";
    const keys = await prisma.aiKey.findMany({ orderBy: { id: "asc" } });
    const apiKeys = keys.map((k) => k.key);
    if (apiKeys.length === 0) return err("Belum ada API key", 400);

    try {
      const text = await callGemini({
        model,
        apiKeys,
        prompt: "Jawab hanya dengan JSON: {\"ok\": true}",
      });
      return json({ ok: true, model, reply: text.slice(0, 200) });
    } catch (e) {
      return err((e as Error).message, 502);
    }
  }
  return err("Aksi tidak dikenal", 400);
});
