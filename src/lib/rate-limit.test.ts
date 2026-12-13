import { describe, expect, test } from "vitest";
import { rateLimit, rateLimitReset } from "./rate-limit";

describe("rateLimit", () => {
  test("memblokir setelah max percobaan, lalu cocok dengan retryAfterSec", () => {
    const key = `test-${Date.now()}-${Math.random()}`;
    for (let i = 0; i < 5; i++) {
      const r = rateLimit(key, 5, 60_000);
      expect(r.allowed).toBe(true);
    }
    const blocked = rateLimit(key, 5, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
    expect(blocked.retryAfterSec).toBeLessThanOrEqual(60);
  });

  test("jendela waktu lewat -> diizinkan lagi", async () => {
    const key = `test-window-${Date.now()}`;
    for (let i = 0; i < 3; i++) rateLimit(key, 3, 50);
    expect(rateLimit(key, 3, 50).allowed).toBe(false);
    await new Promise((r) => setTimeout(r, 60));
    expect(rateLimit(key, 3, 50).allowed).toBe(true);
  });

  test("rateLimitReset menghapus hitungan", () => {
    const key = `test-reset-${Date.now()}`;
    for (let i = 0; i < 4; i++) rateLimit(key, 4, 60_000);
    expect(rateLimit(key, 4, 60_000).allowed).toBe(false);
    rateLimitReset(key);
    expect(rateLimit(key, 4, 60_000).allowed).toBe(true);
  });

  test("kunci berbeda tidak saling mempengaruhi", () => {
    const k1 = `test-a-${Date.now()}`;
    const k2 = `test-b-${Date.now()}`;
    for (let i = 0; i < 3; i++) rateLimit(k1, 3, 60_000);
    expect(rateLimit(k1, 3, 60_000).allowed).toBe(false);
    expect(rateLimit(k2, 3, 60_000).allowed).toBe(true);
  });
});
