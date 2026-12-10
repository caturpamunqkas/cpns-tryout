import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";
import { hashPassword } from "@/lib/auth";

export const PATCH = withAuth("ADMIN", async (req, { params }) => {
  const id = Number(params.id);
  const body = await req.json().catch(() => null);
  if (!Number.isInteger(id)) return err("id tidak valid", 400);
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) return err("User tidak ditemukan", 404);

  const data: { name?: string; passwordHash?: string } = {};
  if (typeof body?.name === "string" && body.name.trim()) data.name = body.name.trim();
  if (typeof body?.password === "string" && body.password.length >= 6) {
    data.passwordHash = await hashPassword(body.password);
  }
  await prisma.user.update({ where: { id }, data });
  return json({ ok: true });
});

export const DELETE = withAuth("ADMIN", async (_req, { params }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) return err("id tidak valid", 400);
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) return err("User tidak ditemukan", 404);
  if (user.role === "ADMIN") return err("Admin tidak bisa dihapus", 400);
  // Hapus data terkait (cascade manual karena SQLite)
  await prisma.$transaction([
    prisma.answerEvent.deleteMany({ where: { attemptQuestion: { attempt: { userId: id } } } }),
    prisma.attemptQuestion.deleteMany({ where: { attempt: { userId: id } } }),
    prisma.attempt.deleteMany({ where: { userId: id } }),
    prisma.userPackage.deleteMany({ where: { userId: id } }),
  ]);
  await prisma.user.delete({ where: { id } });
  return json({ ok: true });
});
