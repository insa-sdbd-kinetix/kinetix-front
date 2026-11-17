import { describe, expect, it } from "vitest";
import {
  detecterSport,
  estVideo,
  formatTailleVideo,
  messageFichierRefuse,
  titreDepuisNom,
  validerExtrait,
} from "./importVideo";

describe("estVideo", () => {
  it("accepte un type MIME vidéo ou une extension connue", () => {
    expect(estVideo({ type: "video/mp4", name: "x.bin" })).toBe(true);
    expect(estVideo({ type: "", name: "match.MKV" })).toBe(true);
    expect(estVideo({ type: "", name: "clip.m4v" })).toBe(true);
    expect(
      estVideo({ type: "application/pdf", name: "compte-rendu.pdf" }),
    ).toBe(false);
  });

  it("message de refus de la maquette", () => {
    expect(messageFichierRefuse("notes.txt")).toBe(
      "« notes.txt » n'est pas une vidéo. Formats acceptés : MP4, MOV, MKV, AVI, WebM.",
    );
  });
});

describe("titreDepuisNom", () => {
  it("retire l'extension, remplace les séparateurs, met les catégories d'âge en capitales", () => {
    expect(titreDepuisNom("match_u17_vs_lyon.mp4")).toBe("Match U17 vs lyon");
    expect(titreDepuisNom("finale-n3__feminine..2026.mov")).toBe(
      "Finale n3 feminine 2026",
    );
    expect(titreDepuisNom("u15.séance.finition.webm")).toBe(
      "U15 séance finition",
    );
  });
});

describe("detecterSport", () => {
  it("devine le sport d'après le nom, basket par défaut", () => {
    expect(detecterSport("R1_FC_Croix-Rousse.mp4")).toBe("foot");
    expect(detecterSport("soccer-u13.mp4")).toBe("foot");
    expect(detecterSport("finale_ATP.mp4")).toBe("tennis");
    expect(detecterSport("Volley_N3.mov")).toBe("volley");
    expect(detecterSport("match_u17_vs_lyon.mp4")).toBe("basket");
    // « fc » sans séparateur après n'est pas retenu.
    expect(detecterSport("fcbarcelone.mp4")).toBe("basket");
  });
});

describe("formatTailleVideo", () => {
  it("Go avec une décimale à partir de 1 Go, Mo arrondis sinon (1 Mo minimum)", () => {
    expect(formatTailleVideo(1_800_000_000)).toBe("1,8 Go");
    expect(formatTailleVideo(512_400_000)).toBe("512 Mo");
    expect(formatTailleVideo(20_000)).toBe("1 Mo");
  });
});

describe("validerExtrait", () => {
  const DUREE = 42 * 60 + 18;

  it("extrait valide", () => {
    expect(validerExtrait("00:00:00", "00:42:18", DUREE)).toEqual({
      erreur: "",
      debutInvalide: false,
      finInvalide: false,
      debut: 0,
      fin: DUREE,
    });
  });

  it("début mal formé (vérifié avant la fin)", () => {
    const r = validerExtrait("0:12:30", "zz", DUREE);
    expect(r.erreur).toBe("Début : format attendu HH:MM:SS (ex. 00:12:30).");
    expect([r.debutInvalide, r.finInvalide]).toEqual([true, false]);
  });

  it("fin mal formée ou vide", () => {
    const r = validerExtrait("00:00:00", "", null);
    expect(r.erreur).toBe("Fin : format attendu HH:MM:SS (ex. 00:42:18).");
    expect([r.debutInvalide, r.finInvalide]).toEqual([false, true]);
    expect(validerExtrait("00:00:00", "00:61:00", null).erreur).toBe(
      "Fin : format attendu HH:MM:SS (ex. 00:42:18).",
    );
  });

  it("début postérieur ou égal à la fin", () => {
    const r = validerExtrait("00:10:00", "00:10:00", DUREE);
    expect(r.erreur).toBe("Le début doit être antérieur à la fin.");
    expect([r.debutInvalide, r.finInvalide]).toEqual([true, true]);
  });

  it("fin au-delà de la durée de la vidéo, sauf durée inconnue", () => {
    const r = validerExtrait("00:00:00", "00:42:19", DUREE);
    expect(r.erreur).toBe(
      "La fin ne peut pas dépasser la durée de la vidéo (00:42:18).",
    );
    expect([r.debutInvalide, r.finInvalide]).toEqual([false, true]);
    expect(validerExtrait("00:00:00", "05:00:00", null).erreur).toBe("");
  });
});
