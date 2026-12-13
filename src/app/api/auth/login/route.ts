import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyPassword, createSession } from "@/lib/auth";
import { rateLimit, rateLimitReset } from "@/lib/rate-limit";

/** Ambil IP klien dari header (Next.js dev/systemd tanpa proxy: x-forwarded-for kosong). */
function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]!.trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

/** Kerja hashing palsu untuk menyamakan durasi respons saat user tidak ada (anti enumerasi). */
async function dummyVerify(): Promise<void> {
  const { scryptSync, randomBytes } = await import("node:crypto");
  scryptSync("x", randomBytes(16).toString("hex"), 64);
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!email || !password) {
    return NextResponse.json({ error: "Email dan password wajib diisi" }, { status: 400 });
  }

  // Rate limit: 10 percobaan/5 menit per email, 30 percobaan/5 menit per IP
  const ip = clientIp(req);
  const perTarget = rateLimit(`login:t:${email}`, 10, 5 * 60 * 1000);
  const perIp = rateLimit(`login:ip:${ip}`, 30, 5 * 60 * 1000);
  if (!perTarget.allowed || !perIp.allowed) {
    const wait = Math.max(perTarget.retryAfterSec, perIp.retryAfterSec);
    return NextResponse.json(
      { error: `Terlalu banyak percobaan login. Coba lagi dalam ${wait} detik.` },
      { status: 429, headers: { "Retry-After": String(wait) } }
    );
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    await dummyVerify(); // durasi ≈ verifyPassword asli, anti user-enumeration via timing
    return NextResponse.json({ error: "Email atau password salah" }, { status: 401 });
  }
  if (!(await verifyPassword(password, user.passwordHash))) {
    return NextResponse.json({ error: "Email atau password salah" }, { status: 401 });
  }

  rateLimitReset(`login:t:${email}`); // login sukses: reset hitungan email tsb
  const token = await createSession({ id: user.id, role: user.role });
  const res = NextResponse.json({ ok: true, role: user.role, redirect: user.role === "ADMIN" ? "/admin" : "/app" });
  res.headers.set(
    "Set-Cookie",
    `session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${7 * 24 * 3600}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`
  );
  return res;
}
