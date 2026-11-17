import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatDateHeure,
  formatDureeLisible,
  formatTaille,
  fr,
} from "./format";

it("utilise la virgule décimale", () => {
  expect(fr(12.5, 1)).toBe("12,5");
  expect(fr(3)).toBe("3");
  expect(fr(3, 2)).toBe("3,00");
  expect(fr("7.26", 1)).toBe("7,3");
});

describe("dates", () => {
  it("formate une date ISO comme la maquette", () => {
    expect(formatDate("2026-11-09")).toBe("9 nov. 2026");
    expect(formatDate("2026-10-26")).toBe("26 oct. 2026");
  });
  it("formate une date-heure ISO comme la maquette", () => {
    expect(formatDateHeure("2026-11-10T09:12:00")).toBe("10 nov. 2026, 09:12");
  });
});

describe("formatTaille", () => {
  it("reprend les tailles affichées dans export.html", () => {
    expect(formatTaille(24_600_000)).toBe("24,6 Mo");
    expect(formatTaille(412_000)).toBe("412 Ko");
    expect(formatTaille(8_300_000)).toBe("8,3 Mo");
    expect(formatTaille(1_900_000_000, true)).toBe("1,9 Go");
  });
  it("au seuil Ko / Mo, écrit « 1,0 Mo » et jamais « 1000 Ko »", () => {
    expect(formatTaille(999_400)).toBe("999 Ko");
    expect(formatTaille(999_600)).toBe("1,0 Mo");
    expect(formatTaille(1_000_000)).toBe("1,0 Mo");
  });
  it("vidéo annotée : Mo sous 1 Go, Go au-delà", () => {
    // corrigé par rapport à la maquette : « 0,2 Go » devient « 240,0 Mo »
    expect(formatTaille(240_000_000, true)).toBe("240,0 Mo");
    expect(formatTaille(999_980_000, true)).toBe("1,0 Go");
    expect(formatTaille(1_000_000_000, true)).toBe("1,0 Go");
  });
});

describe("formatDureeLisible", () => {
  it("écrit une durée en toutes lettres", () => {
    expect(formatDureeLisible(42 * 60 + 18)).toBe("42 min 18 s");
    expect(formatDureeLisible(3600 + 5 * 60 + 3)).toBe("1 h 5 min 3 s");
    expect(formatDureeLisible(19 * 60)).toBe("19 min");
    expect(formatDureeLisible(0)).toBe("0 s");
  });
});
