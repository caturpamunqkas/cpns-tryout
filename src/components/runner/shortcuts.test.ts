import { describe, expect, test } from "vitest";
import { resolveQuizShortcut } from "./shortcuts";

describe("resolveQuizShortcut", () => {
  const opts = ["A", "B", "C", "D", "E"];

  test("memilih opsi A-E baik huruf kecil maupun kapital", () => {
    expect(resolveQuizShortcut({ key: "a" }, opts)).toEqual({ type: "CHOICE", key: "A" });
    expect(resolveQuizShortcut({ key: "c" }, opts)).toEqual({ type: "CHOICE", key: "C" });
    expect(resolveQuizShortcut({ key: "E" }, opts)).toEqual({ type: "CHOICE", key: "E" });
    expect(resolveQuizShortcut({ key: "z" }, opts)).toBeNull();
  });

  test("mengabaikan tombol jika opsi tidak tersedia atau saat memakai modifier/editable", () => {
    expect(resolveQuizShortcut({ key: "e" }, ["A", "B", "C", "D"])).toBeNull();
    expect(resolveQuizShortcut({ key: "a", ctrlKey: true }, opts)).toBeNull();
    expect(resolveQuizShortcut({ key: "b", metaKey: true }, opts)).toBeNull();
    expect(resolveQuizShortcut({ key: "c", altKey: true }, opts)).toBeNull();
    expect(resolveQuizShortcut({ key: "d", repeat: true }, opts)).toBeNull();
    expect(resolveQuizShortcut({ key: "a", isEditableTarget: true }, opts)).toBeNull();
  });

  test("memetakan ArrowLeft dan ArrowRight untuk pindah soal", () => {
    expect(resolveQuizShortcut({ key: "ArrowLeft" }, opts)).toEqual({ type: "PREV" });
    expect(resolveQuizShortcut({ key: "ArrowRight" }, opts)).toEqual({ type: "NEXT" });
  });
});
