import { NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { endLoginSession } from "@/lib/login-session";

export async function POST(req: Request) {
  const session = await getSessionFromRequest(req).catch(() => null);
  if (session?.sid) await endLoginSession(session.sid);

  const res = NextResponse.json({ ok: true });
  res.headers.set("Set-Cookie", "session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0");
  return res;
}
