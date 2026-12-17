import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";
import { hashPassword, verifyPassword } from "@/lib/auth";

/**
 * PATCH /api/me/profile — peserta ganti nama dan/atau password sendiri.
 * body: { name?, currentPassword?, newPassword? }
 * Ganti password wajib verifikasi password lama.
 */
export const PATCH = withAuth("PESERTA", async (req, { session }) => {
  const body = await req.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";

  const user = await prisma.user.findUnique({ where: { id: session.uid } });
  if (!user) return err("User tidak ditemukan", 404);

  const data: { name?: string; passwordHash?: string } = {};

  if (name) {
    if (name.length < 2 || name.length > 80) return err("Nama harus 2–80 karakter", 400);
    data.name = name;
  }

  if (newPassword) {
    // Akun hasil login Google belum punya password — boleh langsung membuat password baru.
    const hasPassword = Boolean(user.passwordHash);
    if (hasPassword) {
      if (!currentPassword) return err("Password lama wajib diisi untuk ganti password", 400);
      if (!(await verifyPassword(currentPassword, user.passwordHash))) {
        return err("Password lama salah", 403);
      }
    }
    if (newPassword.length < 8) return err("Password baru minimal 8 karakter", 400);
    if (newPassword.length > 128) return err("Password baru maksimal 128 karakter", 400);
    data.passwordHash = await hashPassword(newPassword);
  }

  if (Object.keys(data).length === 0) return err("Tidak ada perubahan (isi nama dan/atau password baru)", 400);

  await prisma.user.update({ where: { id: session.uid }, data });
  return json({ ok: true });
});

/** GET — profil singkat peserta. */
export const GET = withAuth("PESERTA", async (_req, { session }) => {
  const user = await prisma.user.findUnique({
    where: { id: session.uid },
    select: { email: true, name: true, createdAt: true },
  });
  if (!user) return err("User tidak ditemukan", 404);
  return json(user);
});
