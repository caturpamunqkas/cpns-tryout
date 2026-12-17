import { describe, test, expect, beforeAll } from "vitest";
import { hashPassword, verifyPassword, createSession, getSessionFromRequest } from "./auth";

beforeAll(() => {
  process.env.AUTH_SECRET ??= "test-secret";
});

describe("auth", () => {
  test("verifyPassword benar untuk hash yang sama, salah untuk password beda", async () => {
    const hash = await hashPassword("rahasia123");
    expect(await verifyPassword("rahasia123", hash)).toBe(true);
    expect(await verifyPassword("salah", hash)).toBe(false);
  });

  test("createSession -> getSessionFromRequest mengembalikan uid dan role", async () => {
    const token = await createSession({ id: 7, role: "PESERTA" });
    const req = new Request("http://x/api/me", { headers: { Cookie: `session=${token}` } });
    const s = await getSessionFromRequest(req);
    expect(s).not.toBeNull();
    expect(s!.uid).toBe(7);
    expect(s!.role).toBe("PESERTA");
  });

  test("cookie dipalsukan dengan secret beda -> null", async () => {
    process.env.AUTH_SECRET = "secret-A";
    const token = await createSession({ id: 1, role: "ADMIN" });
    process.env.AUTH_SECRET = "secret-B";
    const req = new Request("http://x/", { headers: { Cookie: `session=${token}` } });
    expect(await getSessionFromRequest(req)).toBeNull();
    process.env.AUTH_SECRET = "secret-A";
  });

  test("akun tanpa password (login Google) -> verifyPassword selalu false", async () => {
    expect(await verifyPassword("apa-saja", null)).toBe(false);
    expect(await verifyPassword("", null)).toBe(false);
  });
});
