import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { googleAuthUrl, googleConfigured } from "@/lib/google-oauth";

/** Mulai login/daftar dengan Google: set cookie state lalu redirect ke Google. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!googleConfigured()) {
    return NextResponse.redirect(new URL("/login?error=google_config", url));
  }
  const state = randomBytes(16).toString("hex");
  const res = NextResponse.redirect(googleAuthUrl(req, state));
  const isHttps =
    req.headers.get("x-forwarded-proto") === "https" || url.protocol === "https:";
  res.headers.set(
    "Set-Cookie",
    `g_state=${state}; HttpOnly; Path=/api/auth/google; SameSite=Lax; Max-Age=600${isHttps ? "; Secure" : ""}`
  );
  return res;
}
