import { expect, it } from "vitest";
import type { Analyse } from "../api/types";
import { champsRecherche, correspondRecherche } from "./rechercheAnalyses";

const analyse = {
  id: "a1",
  titre: "Finale U17 – Villeurbanne Sud vs Lyon",
  sport: "basket",
  date: "2026-11-09",
  duree: 42 * 60 + 18,
} as Analyse;

it("cherche dans chaque champ séparément, sans casse ni accents", () => {
  const champs = champsRecherche(analyse);
  expect(champs).toEqual([
    "finale u17 – villeurbanne sud vs lyon",
    "basket",
    "9 nov. 2026",
  ]);
  expect(correspondRecherche(champs, "")).toBe(true);
  expect(correspondRecherche(champs, "  LYON ")).toBe(true);
  expect(correspondRecherche(champs, "Basket")).toBe(true);
  expect(correspondRecherche(champs, "nov. 2026")).toBe(true);
  // corrigé par rapport à la maquette : ni texte à cheval sur deux champs, ni durée
  expect(correspondRecherche(champs, "basket9")).toBe(false);
  expect(correspondRecherche(champs, "lyonbasket")).toBe(false);
  expect(correspondRecherche(champs, "00:42")).toBe(false);
});
