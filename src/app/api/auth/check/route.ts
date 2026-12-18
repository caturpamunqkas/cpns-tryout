import { prisma } from "@/lib/db";
import { json, err } from "@/lib/api";
import { getSessionFromRequest } from "@/lib/auth";
import { parseUserAgent } from "@/lib/ua";

/**
 * GET /api/auth/check — cek status login sesi saat ini beserta info perangkat.
 * Tidak wajib login: mengembalikan { authenticated: false } bila belum login.
 */
export async function GET(req: Request) {
  const session = await getSessionFromRequest(req);
  if (!session) return json({ authenticated: false });

  const [user, ls] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.uid },
      select: { id: true, name: true, email: true, role: true },
    }),
    session.sid
      ? prisma.loginSession.findUnique({ where: { token: session.sid } })
      : Promise.resolve(null),
  ]);
  if (!user) return err("User tidak ditemukan", 404);

  return json({
    authenticated: true,
    user,
    session: ls
      ? {
          ip: ls.ip,
          browser: ls.browser,
          browserVersion: ls.browserVersion,
          os: ls.os,
          deviceType: ls.deviceType,
          deviceLabel: ls.browser
            ? parseUserAgent(ls.userAgent ?? "").deviceLabel
            : (ls.deviceType ?? "desktop"),
          createdAt: ls.createdAt,
          lastSeen: ls.lastSeen,
        }
      : null,
  });
}
