import { describe, expect, test } from "vitest";
import { runnerReducer, initialState } from "./reducer";

describe("runnerReducer", () => {
  test("GOTO mengubah currentOrder", () => {
    const s = runnerReducer(initialState(), { type: "GOTO", order: 3 });
    expect(s.currentOrder).toBe(3);
  });

  test("ANSWER dua kali pada soal sama menandai changed", () => {
    let s = runnerReducer(initialState(), { type: "ANSWER", id: 10, choice: "A", prevChoice: null });
    s = runnerReducer(s, { type: "ANSWER", id: 10, choice: "B", prevChoice: "A" });
    expect(s.answers[10]).toBe("B");
    expect(s.changed[10]).toBe(true);
  });

  test("TICK menambah durationMs hanya pada soal aktif", () => {
    let s = runnerReducer(initialState(), { type: "GOTO", order: 2 });
    s = runnerReducer(s, { type: "TICK", activeId: 5, deltaMs: 1000 });
    expect(s.viewDuration[5]).toBe(1000);
    expect(s.viewDuration[6]).toBeUndefined();
  });

  test("SUBTES_DONE mereset currentOrder ke order pertama subtes", () => {
    let s = runnerReducer(initialState(), { type: "GOTO", order: 5 });
    s = runnerReducer(s, { type: "SUBTES_DONE", firstOrder: 3 });
    expect(s.currentOrder).toBe(3);
  });
});
