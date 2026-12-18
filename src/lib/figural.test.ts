import { describe, expect, it } from "vitest";
import { labelGambar, parseGambar } from "./figural";

const baik = {
  tipe: "matriks_3x3",
  prompt: [{ shape: "square", fill: "none", rotation: 45, dots: 2 }],
  opsi: {
    A: { shape: "square", fill: "solid", rotation: 0, dots: 1 },
    B: { shape: "triangle", fill: "striped", rotation: 90, dots: 2 },
    C: { shape: "pentagon", fill: "none", rotation: 0, dots: 3 },
    D: { shape: "hexagon", fill: "solid", rotation: 0, dots: 4 },
    E: { shape: "circle", fill: "none", rotation: 0, dots: 1 },
  },
};

describe("parseGambar", () => {
  it("menerima JSON figural yang lengkap", () => {
    const g = parseGambar(JSON.stringify(baik));
    expect(g?.tipe).toBe("matriks_3x3");
    expect(Object.keys(g!.opsi)).toEqual(["A", "B", "C", "D", "E"]);
  });

  it("mengembalikan null untuk kosong/rusak/tipe tak dikenal", () => {
    expect(parseGambar(null)).toBeNull();
    expect(parseGambar("")).toBeNull();
    expect(parseGambar("{rusak")).toBeNull();
    expect(parseGambar(JSON.stringify({ ...baik, tipe: "lain" }))).toBeNull();
  });

  it("menolak opsi yang tidak lengkap atau bentuk tak dikenal", () => {
    const kurang = { ...baik, opsi: { ...baik.opsi, E: undefined } };
    expect(parseGambar(JSON.stringify(kurang))).toBeNull();
    const salah = { ...baik, opsi: { ...baik.opsi, A: { shape: "bola", fill: "none" } } };
    expect(parseGambar(JSON.stringify(salah))).toBeNull();
  });
});

describe("labelGambar", () => {
  it("menyebut bentuk, arsiran, titik, rotasi, dan flip", () => {
    const label = labelGambar({
      shape: "flag",
      fill: "striped",
      rotation: 72,
      dots: 3,
      flipX: true,
    });
    expect(label).toContain("bendera");
    expect(label).toContain("arsiran garis");
    expect(label).toContain("3 titik");
    expect(label).toContain("rotasi 72 derajat");
    expect(label).toContain("cermin horizontal");
  });
});
