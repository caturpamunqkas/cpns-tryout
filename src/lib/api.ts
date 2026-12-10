import { NextResponse } from "next/server";
import { getSessionFromRequest, requireRole, AuthError, type Session } from "./auth";

type Handler = (req: Request, ctx: { session: Session; params: Record<string, string> }) => Promise<Response>;

export function json(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function err(message: string, status: number): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

/**
 * Bungkus handler dengan auth. role "PESERTA" juga mengizinkan ADMIN.
 */
export function withAuth(role: "ADMIN" | "PESERTA", handler: Handler) {
  return async (req: Request, ctx: { params: Promise<Record<string, string>> }) => {
    try {
      const params = await ctx.params;
      let session: Session;
      if (role === "ADMIN") {
        session = await requireRole(req, "ADMIN");
      } else {
        const s = await getSessionFromRequest(req);
        if (!s) throw new AuthError("Harus login");
        session = s;
      }
      return await handler(req, { session, params });
    } catch (e) {
      if (e instanceof AuthError) return err(e.message, 401);
      throw e;
    }
  };
}

/** Map error engine/gating ke status HTTP + pesan. */
export function mapEngineError(e: unknown): { status: number; message: string } {
  const name = (e as { name?: string })?.name ?? "";
  const msg = (e as { message?: string })?.message ?? "Terjadi kesalahan";
  if (name === "DeadlinePassedError") return { status: 403, message: msg };
  if (name === "SubtesOrderError" || name === "AttemptStateError") return { status: 409, message: msg };
  if (name === "InsufficientBankError") return { status: 409, message: msg };
  if (name === "GatingError") return { status: 402, message: msg };
  return { status: 500, message: "Terjadi kesalahan server" };
}
