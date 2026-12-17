import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";

export const PATCH = withAuth("ADMIN", async (req, { params }) => {
  const id = Number(params.id);
  const body = await req.json().catch(() => null);
  if (!Number.isInteger(id)) return err("id tidak valid", 400);
  const exam = await prisma.exam.findUnique({ where: { id } });
  if (!exam) return err("Tryout tidak ditemukan", 404);

  const data: Record<string, unknown> = {};
  if (typeof body?.title === "string" && body.title.trim()) data.title = body.title.trim();
  if (typeof body?.description === "string") data.description = body.description;
  if (typeof body?.published === "boolean") data.published = body.published;
  if (body?.config && typeof body.config === "object") {
    data.config = JSON.stringify(body.config);
  } else if (body?.mode === "casual" || body?.mode === "ketat" || body?.mode === "resmi") {
    const existingCfg = JSON.parse(exam.config) as Record<string, unknown>;
    data.config = JSON.stringify({
      ...existingCfg,
      mode: body.mode,
      strictMode: body.mode !== "casual",
    });
  } else if (typeof body?.strictMode === "boolean") {
    const existingCfg = JSON.parse(exam.config) as Record<string, unknown>;
    data.config = JSON.stringify({
      ...existingCfg,
      strictMode: body.strictMode,
      mode: body.strictMode ? "ketat" : "casual",
    });
  }
  // Persentase HOTS (0 = nonaktifkan) — digabung ke config yang ada.
  if (body?.hotsPercent !== undefined) {
    const base = typeof data.config === "string" ? (JSON.parse(data.config) as Record<string, unknown>) : (JSON.parse(exam.config) as Record<string, unknown>);
    const pct = Math.round(Math.min(100, Math.max(0, Number(body.hotsPercent) || 0)));
    if (pct > 0) base.hotsPercent = pct;
    else delete base.hotsPercent;
    data.config = JSON.stringify(base);
  }
  // Event tryout: jendela waktu + kode akses (null = hapus)
  if ("opensAt" in body) data.opensAt = body.opensAt ? new Date(body.opensAt as string) : null;
  if ("closesAt" in body) data.closesAt = body.closesAt ? new Date(body.closesAt as string) : null;
  if ("accessCode" in body) data.accessCode = (body.accessCode as string)?.trim() || null;
  await prisma.exam.update({ where: { id }, data });
  return json({ ok: true });
});

export const DELETE = withAuth("ADMIN", async (_req, { params }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) return err("id tidak valid", 400);
  await prisma.exam.deleteMany({ where: { id } });
  return json({ ok: true });
});
