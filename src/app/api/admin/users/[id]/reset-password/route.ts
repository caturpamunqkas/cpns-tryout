import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";
import { hashPassword } from "@/lib/auth";
import { randomBytes } from "node:crypto";

/**
 * Reset password peserta oleh admin: generate password acak 8 char,
 * hash + simpan, kembalikan SEKALI ke admin (tidak pernah tersimpan plaintext).
 */
export const POST = withAuth("ADMIN", async (_req, { params }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) return err("id tidak valid", 400);

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) return err("User tidak ditemukan", 404);
  if (user.role !== "PESERTA") return err("Hanya peserta yang bisa di-reset", 400);

  const tempPassword = randomBytes(6).toString("base64url");
  await prisma.user.update({
    where: { id },
    data: { passwordHash: await hashPassword(tempPassword) },
  });

  return json({ id: user.id, email: user.email, tempPassword });
});
