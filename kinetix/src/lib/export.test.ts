import { expect, it } from "vitest";
import type { DonneeExport } from "../api/types";
import { cochesPourFormat, palierProgression, tailleExport } from "./export";

const COCHES: Record<DonneeExport, boolean> = {
  positions: true,
  trajectoires: true,
  "stats-generales": false,
  "stats-joueurs": false,
  video: false,
};

it("coche la vidéo annotée avec MP4 et la décoche avec les autres formats", () => {
  const mp4 = cochesPourFormat(COCHES, "mp4");
  expect(mp4.video).toBe(true);
  expect(mp4.positions).toBe(true);
  // corrigé par rapport à la maquette : restait cochée (et grisée) hors MP4
  expect(cochesPourFormat(mp4, "csv")).toEqual(COCHES);
});

it("annonce la progression par paliers de 25 %", () => {
  expect([0, 24, 25, 49, 50, 99, 100].map(palierProgression)).toEqual([
    0, 0, 25, 25, 50, 75, 75,
  ]);
});

it("taille d'une vidéo annotée courte en Mo", () => {
  // corrigé par rapport à la maquette : « 0,2 Go »
  expect(tailleExport({ format: "mp4", tailleOctets: 225_000_000 })).toBe(
    "225,0 Mo",
  );
  expect(tailleExport({ format: "mp4", tailleOctets: 1_900_000_000 })).toBe(
    "1,9 Go",
  );
});
