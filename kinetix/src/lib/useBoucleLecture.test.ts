import { expect, it } from "vitest";
import { ECART_IMAGE_MAX_S, ecartImage } from "./useBoucleLecture";

it("borne l'écart entre deux images (retour sur un onglet masqué)", () => {
  expect(ecartImage(1000, 1016)).toBeCloseTo(0.016);
  expect(ecartImage(1000, 990)).toBe(0);
  // corrigé par rapport à la maquette : 60 s passées sur un autre onglet faisaient sauter la lecture de 60 s
  expect(ecartImage(0, 60_000)).toBe(ECART_IMAGE_MAX_S);
});
