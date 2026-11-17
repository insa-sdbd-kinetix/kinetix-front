import { expect, it } from "vitest";
import { normaliser } from "./texte";

it("passe en minuscules et retire les accents", () => {
  expect(normaliser("Réception-Attaque – Chambéry")).toBe("reception-attaque – chambery");
  expect(normaliser("ENTRAÎNEMENT")).toBe("entrainement");
});
