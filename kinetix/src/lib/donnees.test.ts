import { expect, it } from "vitest";
import { largeurBarre, pct, resumeParticipants, urlTracking } from "./donnees";

it("pct arrondit la part et renvoie un tiret pour un total nul", () => {
  expect(pct(13, 31)).toBe("42 %");
  expect(pct(18, 31)).toBe("58 %");
  expect(pct(0, 0)).toBe("–");
  expect(pct(5, 5)).toBe("100 %");
});

it("urlTracking arrondit le temps et encode l'identifiant", () => {
  expect(urlTracking("a1", 1865.6, true)).toBe("/tracking?demo=1&analyse=a1&t=1866");
  expect(urlTracking("a b", 0, false)).toBe("/tracking?analyse=a%20b&t=0");
});

it("largeurBarre ne renvoie jamais NaN (division par zéro)", () => {
  expect(largeurBarre(3, 12)).toBe(25);
  expect(largeurBarre(30, 12)).toBe(100);
  // corrigé par rapport à la maquette : « NaN » sans échange ou sans service
  expect(largeurBarre(0, 0)).toBe(0);
  expect(largeurBarre(Number.NaN, 100)).toBe(0);
});

it("resumeParticipants compte les participants de chaque camp", () => {
  const camp = (equipe: "a" | "b", n: number) =>
    Array.from({ length: n }, () => ({ equipe }));
  expect(resumeParticipants([...camp("a", 5), ...camp("b", 5)])).toBe(
    "2 équipes de 5",
  );
  // corrigé par rapport à la maquette : « 2 joueurs » écrit en dur, effectifs supposés égaux
  expect(resumeParticipants([...camp("a", 1), ...camp("b", 1)])).toBe(
    "2 joueurs",
  );
  expect(resumeParticipants([...camp("a", 2), ...camp("b", 2)])).toBe(
    "2 équipes de 2",
  );
  expect(resumeParticipants([...camp("a", 11), ...camp("b", 10)])).toBe(
    "2 équipes (11 et 10)",
  );
});
