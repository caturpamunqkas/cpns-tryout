import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

export type Role = "ADMIN" | "PESERTA";

export interface Session {
  uid: number;
  role: Role;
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

export async function createSession(user: { id: number; role: string }): Promise<string> {
  return new SignJWT({ uid: user.id, role: user.role })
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
    return { uid: payload.uid, role: payload.role };
  } catch {
    return null;
  }
}

export async function requireRole(req: Request, role: Role): Promise<Session> {
  const s = await getSessionFromRequest(req);
  if (!s || s.role !== role) throw new AuthError(`requires role ${role}`);
  return s;
}
