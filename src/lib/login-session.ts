import { randomBytes } from "node:crypto";
import { prisma } from "./db";
import { parseUserAgent, type UaInfo } from "./ua";

/** Ambil IP klien dari header proxy; "unknown" bila tidak tersedia. */
export function clientIpFromRequest(req: Request): string {
  const h = req.headers;
  const cf = h.get("cf-connecting-ip")?.trim();
  if (cf) return cf;
  const xff = h.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const real = h.get("x-real-ip")?.trim();
  if (real && real !== "unknown") return real;
  return "unknown";
}

function uaFromRequest(req: Request): { raw: string; info: UaInfo } {
  const raw = (req.headers.get("user-agent") ?? "").slice(0, 400);
  return { raw, info: parseUserAgent(raw) };
}

export interface StartedLoginSession {
  token: string;
  ip: string;
  ua: UaInfo;
}

/**
 * 1 akun = 1 perangkat: hapus semua sesi login lama milik user, lalu buat
 * sesi baru di perangkat ini. Cookie lama otomatis tidak berlaku lagi.
 */
export async function startLoginSession(userId: number, req: Request): Promise<StartedLoginSession> {
  const ip = clientIpFromRequest(req);
  const { raw, info } = uaFromRequest(req);
  const token = randomBytes(24).toString("base64url");

  await prisma.$transaction([
    prisma.loginSession.deleteMany({ where: { userId } }),
    prisma.loginSession.create({
      data: {
        token,
        userId,
        ip,
        userAgent: raw,
        browser: info.browser,
        browserVersion: info.browserVersion,
        os: info.os,
        deviceType: info.deviceType,
      },
    }),
  ]);

  return { token, ip, ua: info };
}

/** Hapus sesi login berdasarkan token sid (dipakai saat logout). */
export async function endLoginSession(sid: string | undefined): Promise<void> {
  if (!sid) return;
  await prisma.loginSession.deleteMany({ where: { token: sid } }).catch(() => {});
}

/** Catat percobaan login (sukses/gagal) beserta IP + info perangkat. */
export async function recordLoginLog(input: {
  userId?: number | null;
  email: string;
  success: boolean;
  reason?: string | null;
  req: Request;
}): Promise<void> {
  const ip = clientIpFromRequest(input.req);
  const { raw, info } = uaFromRequest(input.req);
  await prisma.loginLog
    .create({
      data: {
        userId: input.userId ?? null,
        email: input.email,
        ip,
        userAgent: raw,
        browser: info.browser,
        browserVersion: info.browserVersion,
        os: info.os,
        deviceType: info.deviceType,
        success: input.success,
        reason: input.reason ?? null,
      },
    })
    .catch(() => {});
}
