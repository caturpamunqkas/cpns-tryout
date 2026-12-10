import { NextResponse } from "next/server";
import { getSessionFromRequest, requireRole, AuthError, type Session } from "./auth";
import { DeadlinePassedError, SubtesOrderError, AttemptStateError, GatingError, AccessCodeError, ScheduleError } from "./engine";
import { InsufficientBankError } from "./draw";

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
      const m = mapEngineError(e);
      return err(m.message, m.status);
    }
  };
}

/** Map error engine/gating ke status HTTP + pesan. */
export function mapEngineError(e: unknown): { status: number; message: string } {
  const msg = (e as { message?: string })?.message ?? "Terjadi kesalahan";
  if (e instanceof DeadlinePassedError) return { status: 403, message: msg };
  if (e instanceof SubtesOrderError || e instanceof AttemptStateError) return { status: 409, message: msg };
  if (e instanceof InsufficientBankError) return { status: 409, message: msg };
  if (e instanceof AccessCodeError) return { status: 403, message: msg };
  if (e instanceof ScheduleError) return { status: 423, message: msg };
  if (e instanceof GatingError) return { status: 402, message: msg };
  return { status: 500, message: "Terjadi kesalahan server" };
}
