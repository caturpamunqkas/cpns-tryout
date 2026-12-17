import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { exchangeGoogleCode, googleConfigured } from "@/lib/google-oauth";

function fail(req: Request, reason: string) {
  const res = NextResponse.redirect(new URL(`/login?error=${reason}`, req.url));
  res.headers.append("Set-Cookie", "g_state=; HttpOnly; Path=/api/auth/google; SameSite=Lax; Max-Age=0");
  return res;
}

/** Callback Google: validasi state, tukar code, daftar/masuk otomatis, buat sesi. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!googleConfigured()) return fail(req, "google_config");
  if (url.searchParams.get("error")) return fail(req, "google_denied");

  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  const cookie = req.headers.get("cookie") ?? "";
  const saved = cookie.match(/(?:^|;\s*)g_state=([^;]+)/)?.[1] ?? "";
  if (!code || !state || !saved || state !== saved) return fail(req, "google_state");

  const profile = await exchangeGoogleCode(req, code);
  if (!profile) return fail(req, "google_failed");
  if (!profile.email_verified) return fail(req, "google_unverified");

  const email = profile.email.trim().toLowerCase();
  // Cari berdasarkan googleId dulu, lalu email (akun lama yang dibuat admin/WA).
  let user =
    (await prisma.user.findUnique({ where: { googleId: profile.sub } })) ??
    (await prisma.user.findUnique({ where: { email } }));

  if (!user) {
    user = await prisma.user.create({
      data: {
        email,
        name: profile.name?.trim() || email.split("@")[0],
        googleId: profile.sub,
        passwordHash: null,
        role: "PESERTA",
      },
    });
  } else if (!user.googleId) {
    // Hubungkan akun email lama ke Google agar bisa masuk dengan dua cara.
    user = await prisma.user.update({ where: { id: user.id }, data: { googleId: profile.sub } });
  }

  const token = await createSession({ id: user.id, role: user.role });
  const res = NextResponse.redirect(new URL(user.role === "ADMIN" ? "/admin" : "/app", url));
  const isHttps =
    req.headers.get("x-forwarded-proto") === "https" || url.protocol === "https:";
  res.headers.append("Set-Cookie", "g_state=; HttpOnly; Path=/api/auth/google; SameSite=Lax; Max-Age=0");
  res.headers.append(
    "Set-Cookie",
    `session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${7 * 24 * 3600}${isHttps ? "; Secure" : ""}`
  );
  return res;
}
