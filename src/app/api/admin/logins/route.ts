import { prisma } from "@/lib/db";
import { json, err, withAuth } from "@/lib/api";
import { parseUserAgent } from "@/lib/ua";

/**
 * GET /api/admin/logins — daftar sesi login aktif (1 akun = 1 perangkat) +
 * riwayat percobaan login terbaru, dengan IP & info perangkat.
 */
export const GET = withAuth("ADMIN", async () => {
  const [sessions, logs, activeSessions, totalLogs, failedLogs] = await Promise.all([
    prisma.loginSession.findMany({
      orderBy: { lastSeen: "desc" },
      include: { user: { select: { name: true, email: true, role: true } } },
    }),
    prisma.loginLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.loginSession.count(),
    prisma.loginLog.count(),
    prisma.loginLog.count({ where: { success: false } }),
  ]);

  return json({
    stats: { activeSessions, totalLogs, failedLogs },
    sessions: sessions.map((s) => ({
      id: s.id,
      userId: s.userId,
      name: s.user.name,
      email: s.user.email,
      role: s.user.role,
      ip: s.ip,
      browser: s.browser,
      browserVersion: s.browserVersion,
      os: s.os,
      deviceType: s.deviceType,
      deviceLabel: s.browser ? parseUserAgent(s.userAgent ?? "").deviceLabel : "Lainnya",
      createdAt: s.createdAt,
      lastSeen: s.lastSeen,
    })),
    logs: logs.map((l) => ({
      id: l.id,
      userId: l.userId,
      email: l.email,
      ip: l.ip,
      browser: l.browser,
      browserVersion: l.browserVersion,
      os: l.os,
      deviceType: l.deviceType,
      deviceLabel: l.browser ? parseUserAgent(l.userAgent ?? "").deviceLabel : (l.deviceType ?? "-"),
      success: l.success,
      reason: l.reason,
      createdAt: l.createdAt,
    })),
  });
});

/** DELETE /api/admin/logins?uid=N — tendang perangkat aktif milik user N. */
export const DELETE = withAuth("ADMIN", async (req, { session }) => {
  const uid = Number(new URL(req.url).searchParams.get("uid"));
  if (!Number.isInteger(uid) || uid <= 0) return err("uid tidak valid", 400);
  if (uid === session.uid) return err("Tidak bisa memutus sesi sendiri", 400);

  const del = await prisma.loginSession.deleteMany({ where: { userId: uid } });
  if (del.count === 0) return err("User tidak sedang login", 404);
  return json({ ok: true });
});
