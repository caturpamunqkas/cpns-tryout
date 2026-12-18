import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "./db";

export type Role = "ADMIN" | "PESERTA";

export interface Session {
  uid: number;
  role: Role;
  /** Token sesi login aktif (LoginSession.token): 1 akun = 1 perangkat. */
  sid?: string;
}

export class AuthError extends Error {}

function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new AuthError("AUTH_SECRET is not set");
  return new TextEncoder().encode(secret);
}

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(pw, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export async function verifyPassword(pw: string, stored: string | null): Promise<boolean> {
  if (!stored) return false; // akun khusus Google tanpa password
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = scryptSync(pw, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export async function createSession(user: { id: number; role: string }, sid?: string): Promise<string> {
  return new SignJWT({ uid: user.id, role: user.role, ...(sid ? { sid } : {}) })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secretKey());
}

export async function getSessionFromRequest(req: Request): Promise<Session | null> {
  const cookie = req.headers.get("cookie") ?? "";
  const m = cookie.match(/(?:^|;\s*)session=([^;]+)/);
  if (!m) return null;
  try {
    const { payload } = await jwtVerify(m[1], secretKey());
    if (typeof payload.uid !== "number" || (payload.role !== "ADMIN" && payload.role !== "PESERTA")) return null;
    const sid = typeof payload.sid === "string" ? payload.sid : undefined;

    // Sesi yang membawa sid wajib masih ada di tabel LoginSession. Sesi lama
    // dihapus saat akun yang sama login di perangkat lain (1 akun = 1 perangkat).
    if (sid && prisma) {
      const ls = await prisma.loginSession.findUnique({ where: { token: sid }, select: { userId: true } });
      if (!ls || ls.userId !== payload.uid) return null;
      void prisma.loginSession
        .update({ where: { token: sid }, data: { lastSeen: new Date() } })
        .catch(() => {});
    }

    return { uid: payload.uid, role: payload.role, ...(sid ? { sid } : {}) };
  } catch {
    return null;
  }
}

export async function requireRole(req: Request, role: Role): Promise<Session> {
  const s = await getSessionFromRequest(req);
  if (!s || s.role !== role) throw new AuthError(`requires role ${role}`);
  return s;
}
