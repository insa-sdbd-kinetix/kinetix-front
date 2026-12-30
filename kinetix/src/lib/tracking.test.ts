import { describe, expect, it } from "vitest";
import type { Evenement, SegmentTracking } from "../api/types";
import {
  dernierIndiceAvant,
  evenementsDeScore,
  fenetreTracking,
  interpolerSegment,
  interpolerTracking,
  scoreA,
  tableauA,
} from "./tracking";

const segment: SegmentTracking = {
  analyseId: "x",
  debut: 10,
  fin: 10.2,
  frequence: 10,
  joueurs: ["J1", "J2"],
  images: [
    {
      t: 10,
      joueurs: [
        [0, 0, 0],
        [100, 50, 1],
      ],
      ballon: [80, 45, 0],
    },
    {
      t: 10.1,
      joueurs: [
        [10, 20, 0.5],
        [90, 40, 0],
      ],
      ballon: [82, 45, 0.4],
    },
    {
      t: 10.2,
      joueurs: [
        [20, 40, 1],
        [80, 30, 0],
      ],
      ballon: [84, 45, 0],
    },
  ],
};

describe("dernierIndiceAvant", () => {
  const liste = [{ t: 1 }, { t: 2 }, { t: 2 }, { t: 5 }];
  it("renvoie -1 avant le premier élément", () =>
    expect(dernierIndiceAvant(liste, 0.5)).toBe(-1));
  it("inclut l'égalité et prend le dernier ex aequo", () =>
    expect(dernierIndiceAvant(liste, 2)).toBe(2));
  it("renvoie le dernier indice après la fin", () =>
    expect(dernierIndiceAvant(liste, 99)).toBe(3));
  it("gère une liste vide", () => expect(dernierIndiceAvant([], 1)).toBe(-1));
});

describe("interpolerSegment", () => {
  it("renvoie exactement la première image à la borne de début", () => {
    const p = interpolerSegment(segment, 10);
    expect(p?.joueurs.J1).toEqual([0, 0, 0]);
    expect(p?.joueurs.J2).toEqual([100, 50, 1]);
    expect(p?.ballon).toEqual([80, 45, 0]);
  });
  it("renvoie exactement la dernière image à la borne de fin", () => {
    const p = interpolerSegment(segment, 10.2);
    expect(p?.joueurs.J1).toEqual([20, 40, 1]);
    expect(p?.ballon).toEqual([84, 45, 0]);
  });
  it("interpole linéairement entre deux images", () => {
    const p = interpolerSegment(segment, 10.05);
    expect(p?.joueurs.J1?.[0]).toBeCloseTo(5, 9);
    expect(p?.joueurs.J1?.[1]).toBeCloseTo(10, 9);
    expect(p?.joueurs.J1?.[2]).toBeCloseTo(0.25, 9);
    expect(p?.ballon?.[2]).toBeCloseTo(0.2, 9);
  });
  it("conserve les mesures exactes et ne relie pas deux détections séparées", () => {
    const incomplet: SegmentTracking = {
      ...segment,
      images: [
        segment.images[0],
        { t: 10.1, joueurs: [null, [90, 40, 0]], ballon: null },
        segment.images[2],
      ],
    };
    for (const t of [10.05, 10.1, 10.15]) {
      const p = interpolerSegment(incomplet, t);
      expect(p?.joueurs.J1).toBeNull();
      expect(p?.ballon).toBeNull();
      expect(p?.joueurs.J2?.[0]).toBeCloseTo(100 - (t - 10) * 100);
    }
    for (const t of [10, 10.2]) {
      expect(interpolerSegment(incomplet, t)).toEqual(
        interpolerSegment(segment, t),
      );
    }
  });
  it("ramène un instant hors du segment à ses bornes", () => {
    expect(interpolerSegment(segment, 3)?.joueurs.J1).toEqual([0, 0, 0]);
    expect(interpolerSegment(segment, 50)?.joueurs.J1).toEqual([20, 40, 1]);
    expect(interpolerSegment(segment, 50)?.t).toBe(10.2);
  });
  it("renvoie null pour un segment vide", () => {
    expect(interpolerSegment({ ...segment, images: [] }, 10)).toBeNull();
  });
});

describe("interpolerTracking", () => {
  const precedent: SegmentTracking = {
    ...segment,
    debut: 9.8,
    fin: 10,
    images: [
      {
        t: 9.8,
        joueurs: [
          [-20, 0, 0],
          [0, 0, 0],
        ],
        ballon: [0, 0, 0],
      },
      {
        t: 10,
        joueurs: [
          [0, 0, 0],
          [100, 50, 1],
        ],
        ballon: [80, 45, 0],
      },
    ],
  };
  it("choisit le segment qui couvre l'instant", () => {
    expect(
      interpolerTracking([segment, precedent], 9.9)?.joueurs.J1?.[0],
    ).toBeCloseTo(-10, 9);
    expect(
      interpolerTracking([precedent, segment], 10.1)?.joueurs.J1?.[0],
    ).toBeCloseTo(10, 9);
  });
  it("renvoie null si aucun segment ne couvre l'instant", () => {
    expect(interpolerTracking([segment, undefined], 11)).toBeNull();
  });
});

describe("fenetreTracking", () => {
  it("aligne la fenêtre et la borne à la durée", () => {
    expect(fenetreTracking(0, 100)).toEqual({ debut: 0, fin: 30 });
    expect(fenetreTracking(30, 100)).toEqual({ debut: 30, fin: 60 });
    expect(fenetreTracking(95, 100)).toEqual({ debut: 90, fin: 100 });
  });
});

describe("tableau et score à un instant", () => {
  const ev = (
    t: number,
    tableau: string | null,
    score: string | null,
  ): Evenement => ({
    indice: 0,
    t,
    type: "x",
    code: "X",
    libelle: "",
    equipe: "a",
    joueurId: "J1",
    majeur: score !== null,
    score,
    tableau,
  });
  const liste = evenementsDeScore([
    ev(5, "A 1 – 0 B", "1 – 0"),
    ev(6, null, null),
    ev(9, "A 1 – 1 B", "1 – 1"),
  ]);
  it("donne le tableau initial avant le premier score", () => {
    expect(tableauA(liste, "A 0 – 0 B", 4)).toBe("A 0 – 0 B");
    expect(scoreA(liste, 4)).toBeNull();
  });
  it("donne le dernier tableau atteint, borne incluse", () => {
    expect(tableauA(liste, "A 0 – 0 B", 5)).toBe("A 1 – 0 B");
    expect(tableauA(liste, "A 0 – 0 B", 8.9)).toBe("A 1 – 0 B");
    expect(scoreA(liste, 9)).toBe("1 – 1");
  });
});
