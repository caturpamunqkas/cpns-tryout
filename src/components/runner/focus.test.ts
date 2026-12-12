import { describe, expect, test } from "vitest";
import { formatAwayDuration, getFocusServerSnapshot } from "./focus";

describe("focus telemetry helper", () => {
  test("memformat detik di bawah 1 menit dan pembulatan minimal 1 detik", () => {
    expect(formatAwayDuration(300)).toBe("1 detik");
    expect(formatAwayDuration(8400)).toBe("8 detik");
  });

  test("memformat menit dan sisa detik dengan tepat", () => {
    expect(formatAwayDuration(60_000)).toBe("1 menit");
    expect(formatAwayDuration(75_000)).toBe("1 menit 15 detik");
  });

  test("server snapshot mengembalikan baseline aman", () => {
    expect(getFocusServerSnapshot()).toEqual({
      tracked: false,
      tabSwitches: 0,
      totalAwayMs: 0,
      lastAwayMs: 0,
    });
  });
});
