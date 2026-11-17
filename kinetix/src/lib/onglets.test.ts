import { expect, it } from "vitest";
import { indiceOngletApresTouche } from "./onglets";

it("suit le modèle ARIA des onglets (gauche, droite, Début, Fin)", () => {
  // corrigé par rapport à la maquette : gauche et droite allaient toutes deux à l'onglet suivant
  expect(indiceOngletApresTouche("ArrowRight", 0, 3)).toBe(1);
  expect(indiceOngletApresTouche("ArrowRight", 2, 3)).toBe(0);
  expect(indiceOngletApresTouche("ArrowLeft", 1, 3)).toBe(0);
  expect(indiceOngletApresTouche("ArrowLeft", 0, 3)).toBe(2);
  expect(indiceOngletApresTouche("Home", 2, 3)).toBe(0);
  expect(indiceOngletApresTouche("End", 0, 3)).toBe(2);
  expect(indiceOngletApresTouche("Enter", 0, 3)).toBeNull();
  expect(indiceOngletApresTouche("ArrowRight", 0, 0)).toBeNull();
});
