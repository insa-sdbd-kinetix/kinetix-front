/* Tests de la couche d'API simulée : catalogue, erreurs, création et
   progression, tracking, statistiques (comparées aux valeurs de la maquette),
   exports. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ORDRE_SPORTS } from "../lib/sports";
import { formatTaille } from "../lib/format";
import {
  creerAnalyse,
  lireProgression,
} from "./analyses";
import { CLE_SIMULER_ERREUR, ErreurApi } from "./client";
import { creerExport, lireExport, listerExports } from "./exports";
import {
  lireStatistiques,
  lireStatistiquesJoueur,
  lireTrajectoire,
} from "./statistiques";
import {
  lireAnalyse,
  lireAnalyseParDefaut,
  listerAnalyses,
  lireEvenements,
  lireParticipants,
  lireSegmentTracking,
} from "./simulation/lecture";
import { jeuDemo } from "./simulation/jeux";
import { position } from "./simulation/modele";
import reference from "./simulation/reference-maquette.json";

const ID_PAR_SPORT = {
  basket: "a1",
  foot: "a2",
  volley: "a4",
  tennis: "a5",
} as const;
const r9 = (v: number) => Math.round(v * 1e9) / 1e9;

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("analyses", () => {
  it("listerAnalyses renvoie les 8 analyses de l'historique", async () => {
    const liste = await listerAnalyses();
    expect(liste).toHaveLength(8);
    expect(liste.map((a) => a.id)).toEqual([
      "a1",
      "a2",
      "a3",
      "a4",
      "a5",
      "a6",
      "a7",
      "a8",
    ]);
    const a3 = liste[2];
    expect(a3).toMatchObject({
      titre: "Entraînement – opposition 5c5 sur demi-terrain",
      sport: "basket",
      debut: 720,
      fin: 1900,
      duree: 1180,
    });
    expect(liste.every((a) => a.etat === "terminee")).toBe(true);
  });

  it("lireAnalyse d'un identifiant inconnu rejette avec ErreurApi 404", async () => {
    const promesse = lireAnalyse("inconnue");
    await expect(promesse).rejects.toBeInstanceOf(ErreurApi);
    await expect(promesse).rejects.toMatchObject({ statut: 404 });
  });

  it("lireAnalyseParDefaut ouvre le jeu de démonstration du sport", async () => {
    for (const sport of ORDRE_SPORTS) {
      const a = await lireAnalyseParDefaut(sport);
      expect(a.id).toBe(ID_PAR_SPORT[sport]);
      expect(a.duree).toBe(jeuDemo(sport).duration);
    }
  });

  it("creerAnalyse puis lireProgression puis lireAnalyse fonctionnent", async () => {
    const debut = Date.now();
    const horloge = vi.spyOn(Date, "now").mockReturnValue(debut);
    const creee = await creerAnalyse({
      fichier: null,
      nomFichier: "match_u17_vs_lyon.mp4",
      titre: "Match U17 vs Lyon",
      sport: "volley",
      debut: 60,
      fin: 660,
    });
    expect(creee).toMatchObject({
      titre: "Match U17 vs Lyon",
      sport: "volley",
      duree: 600,
      etat: "en_cours",
      nomFichier: "match_u17_vs_lyon.mp4",
    });

    const p0 = await lireProgression(creee.id);
    expect(p0).toMatchObject({
      etat: "en_cours",
      etapesTerminees: 0,
      totalEtapes: 10,
    });
    expect(p0.etapes[0]).toBe("Préparation de la vidéo…");

    horloge.mockReturnValue(debut + 5000);
    expect((await lireProgression(creee.id)).etapesTerminees).toBe(2);

    horloge.mockReturnValue(debut + 60_000);
    expect(await lireProgression(creee.id)).toMatchObject({
      etat: "terminee",
      etapesTerminees: 10,
    });
    expect(await lireAnalyse(creee.id)).toMatchObject({
      id: creee.id,
      etat: "terminee",
    });

    const liste = await listerAnalyses();
    expect(liste).toHaveLength(9);
    expect(liste[0].id).toBe(creee.id);
    // Adossée au jeu de démo du sport choisi
    expect((await lireParticipants(creee.id)).equipes.a.nom).toBe(
      "Villeurbanne",
    );
  });

  it("creerAnalyse refuse un titre vide (422)", async () => {
    await expect(
      creerAnalyse({
        fichier: null,
        nomFichier: "x.mp4",
        titre: "  ",
        sport: "basket",
        debut: 0,
        fin: 10,
      }),
    ).rejects.toMatchObject({ statut: 422 });
  });
});

describe("erreurs forcées", () => {
  it("la clé kinetix.simulerErreur fait échouer les opérations listées", async () => {
    window.localStorage.setItem(CLE_SIMULER_ERREUR, "lireAnalyse");
    await expect(lireAnalyse("a1")).rejects.toMatchObject({
      statut: 500,
      code: "erreur_simulee",
    });
    await expect(listerAnalyses()).resolves.toHaveLength(8);
    window.localStorage.setItem(CLE_SIMULER_ERREUR, "1");
    await expect(listerAnalyses()).rejects.toBeInstanceOf(ErreurApi);
  });
});

describe.each(ORDRE_SPORTS)("données de l'analyse par défaut (%s)", (sport) => {
  const ref = reference.sports[sport];
  const id = ID_PAR_SPORT[sport];

  it("journal d'événements identique à la maquette", async () => {
    const journal = await lireEvenements(id);
    expect(journal.evenements).toHaveLength(ref.nombreEvenements);
    expect(journal.types.map((t) => [t.cle, t.nombre])).toEqual(
      ref.typesEvenements,
    );
    const scores = journal.evenements.filter((e) => e.tableau !== null);
    const dernier = scores[scores.length - 1];
    expect(r9(dernier.t)).toBe(ref.dernierScore.t);
  });

  it("segment de tracking échantillonné sur le modèle de la maquette", async () => {
    const instant = ref.positions[3]; // t = 754,3 s
    const segment = await lireSegmentTracking(id, 750, 760);
    expect(segment.frequence).toBe(10);
    expect(segment.images).toHaveLength(101);
    expect(segment.images[0].t).toBe(750);
    expect(segment.images[100].t).toBe(760);
    const image = segment.images[43];
    expect(image.t).toBe(754.3);
    image.joueurs.forEach((p, j) => {
      if (!p) throw new Error("Joueur simulé manquant");
      expect(Math.abs(p[0] - instant.joueurs[j][0])).toBeLessThan(0.0051);
      expect(Math.abs(p[1] - instant.joueurs[j][1])).toBeLessThan(0.0051);
      expect(Math.abs(p[2] - instant.joueurs[j][2])).toBeLessThan(0.00051);
    });
    if (!image.ballon) throw new Error("Ballon simulé manquant");
    expect(Math.abs(image.ballon[0] - instant.ballon[0])).toBeLessThan(0.0051);
    expect(Math.abs(image.ballon[2] - instant.ballon[2])).toBeLessThan(0.00051);
  });

  it("statistiques générales identiques à la maquette", async () => {
    const s = await lireStatistiques(id);
    expect(s.sport).toBe(sport);
    expect(s.score.texte).toBe(ref.score.text);
    expect(s.nombreEvenements).toBe(ref.nombreEvenements);
    expect(s.score.derniereMiseAJour?.libelle).toBe(ref.dernierScore.libelle);
    const phys = Object.values(ref.phys);
    expect(r9(s.physique.distanceTotaleKm)).toBeCloseTo(
      phys.reduce((a, p) => a + p.distance, 0),
      6,
    );
  });

  it("carte de chaleur et trajectoire identiques à la maquette", async () => {
    const sj = await lireStatistiquesJoueur(id, ref.carteChaleur.joueur);
    expect(sj.carteChaleur.cellules).toEqual(ref.carteChaleur.cellules);
    expect([
      r9(sj.carteChaleur.positionMoyenne.x),
      r9(sj.carteChaleur.positionMoyenne.y),
    ]).toEqual(ref.carteChaleur.moyenne);
    const tr = await lireTrajectoire(
      id,
      ref.trajectoire.joueur,
      ref.trajectoire.debut,
      ref.trajectoire.fin,
    );
    expect(tr.points).toHaveLength(ref.trajectoire.nombrePoints);
    if (sport === "foot") {
      const { metresParUnite } = await lireParticipants(id);
      expect(metresParUnite).toEqual({ x: 105 / 144, y: 68 / 78 });
      // La maquette utilisait l'échelle horizontale sur les deux axes.
      let metres = 0;
      for (let i = 1; i < tr.points.length; i++) {
        const [x, y] = tr.points[i];
        const [x0, y0] = tr.points[i - 1];
        metres += Math.hypot(((x - x0) * 105) / 144, ((y - y0) * 68) / 78);
      }
      expect(tr.distanceM).toBeCloseTo(metres, 9);
    } else {
      expect(r9(tr.distanceM)).toBe(ref.trajectoire.distanceM);
    }
    expect(tr.points[0].map(r9)).toEqual(ref.trajectoire.premier);
    expect(tr.points[tr.points.length - 1].map(r9)).toEqual(
      ref.trajectoire.dernier,
    );
  });
});

describe("statistiques par sport", () => {
  it("basket : tirs, rebonds et points par équipe", async () => {
    const s = await lireStatistiques("a1");
    if (s.sport !== "basket") throw new Error("sport inattendu");
    const ref = reference.sports.basket.stats;
    expect(s.score).toMatchObject({ a: 52, b: 48, texte: "52 – 48" });
    expect(s.equipes.a).toMatchObject({
      points: ref.a.points,
      tirs2: { tentes: ref.a.att2, reussis: ref.a.made2 },
      tirs3: { tentes: ref.a.att3, reussis: ref.a.made3 },
      lancersFrancs: { tentes: ref.a.attFt, reussis: ref.a.madeFt },
      rebondsOffensifs: ref.a.rebOff,
      rebondsDefensifs: ref.a.rebDef,
      pertesDeBalle: ref.a.turnovers,
      possessions: ref.a.possessions,
    });
    expect(r9(s.equipes.b.dureePossessionPlusLongue)).toBe(
      ref.b.possLongest.dur,
    );
    expect(s.tirs).toHaveLength(
      ref.a.att2 + ref.a.att3 + ref.b.att2 + ref.b.att3,
    );
  });

  it("foot, volley, tennis : valeurs d'équipe", async () => {
    const foot = await lireStatistiques("a2");
    const volley = await lireStatistiques("a4");
    const tennis = await lireStatistiques("a5");
    if (
      foot.sport !== "foot" ||
      volley.sport !== "volley" ||
      tennis.sport !== "tennis"
    )
      throw new Error("sport inattendu");
    expect(foot.equipes.a).toMatchObject({
      buts: 2,
      tirs: reference.sports.foot.stats.a.shots,
      recuperationsParTiers: reference.sports.foot.stats.a.recThirds,
    });
    expect(volley.equipes.b.attaquesParPoste["Poste 4"]).toEqual({
      attaques: reference.sports.volley.stats.b.byPoste["Poste 4"].n,
      gagnantes: reference.sports.volley.stats.b.byPoste["Poste 4"].kills,
    });
    expect(volley.echanges.nombre).toBe(
      reference.sports.volley.rallyStats?.count,
    );
    expect(volley.score.sets).toEqual([
      [25, 21],
      [23, 25],
      [25, 19],
      [18, 15],
    ]);
    expect(tennis.score).toMatchObject({
      a: null,
      b: null,
      texte: "6-3 · 4-4",
      jeuEnCours: "40-30",
    });
    expect(tennis.rebonds).toHaveLength(
      reference.sports.tennis.nombreRebonds ?? -1,
    );
    expect(tennis.equipes.a.coupsDroits).toBe(
      reference.sports.tennis.stats.a.forehands,
    );
  });
});

describe("statistiques par joueur (valeurs fabriquées dans la page de la maquette)", () => {
  it("foot : passes et duels avec la même graine", async () => {
    for (const [id, ref] of Object.entries(reference.footJoueurs)) {
      const s = (await lireStatistiquesJoueur("a2", id)).specifique;
      if (s.sport !== "foot") throw new Error("sport inattendu");
      expect([
        s.passesTentees,
        s.passesReussies,
        r9(s.tauxPassesReussies),
        s.duelsAeriens.disputes,
        s.duelsAeriens.gagnes,
      ]).toEqual([
        ref.passes,
        ref.passesReussies,
        ref.ok,
        ref.duelsN,
        ref.duelsW,
      ]);
    }
  });

  it("volley : sauts et attaques par poste", async () => {
    for (const [id, ref] of Object.entries(reference.volleyJoueurs)) {
      const s = (await lireStatistiquesJoueur("a4", id)).specifique;
      if (s.sport !== "volley") throw new Error("sport inattendu");
      expect(s.sauts).toHaveLength(ref.sauts);
      expect(s.hauteurMoyenneCm === null ? null : r9(s.hauteurMoyenneCm)).toBe(
        ref.moyenne,
      );
      expect(s.hauteurMaxCm === null ? null : r9(s.hauteurMaxCm)).toBe(ref.max);
      expect(s.sauts.slice(-8).map((x) => r9(x.hauteurCm))).toEqual(
        ref.derniers,
      );
      expect(s.attaquesParPoste.map((x) => [x.poste, x.attaques])).toEqual(
        ref.parPoste,
      );
    }
  });

  it("tennis et basket : frappes, touches et tirs", async () => {
    for (const [id, ref] of Object.entries(reference.tennisJoueurs)) {
      const sj = await lireStatistiquesJoueur("a5", id);
      if (sj.specifique.sport !== "tennis") throw new Error("sport inattendu");
      expect([
        sj.specifique.frappes.length,
        sj.specifique.frappesAvant,
        sj.touches,
      ]).toEqual([ref.frappes, ref.avant, ref.touches]);
    }
    for (const [id, ref] of Object.entries(reference.basketJoueurs)) {
      const sj = await lireStatistiquesJoueur("a1", id);
      if (sj.specifique.sport !== "basket") throw new Error("sport inattendu");
      const s = sj.specifique;
      expect([
        [s.tirs2.tentes, s.tirs2.reussis],
        [s.tirs3.tentes, s.tirs3.reussis],
        [s.lancersFrancs.tentes, s.lancersFrancs.reussis],
        s.pointsEnJeu,
        s.points,
      ]).toEqual([ref.tirs2, ref.tirs3, ref.lf, ref.pointsEnJeu, ref.points]);
      expect(sj.evenements).toHaveLength(ref.evenements);
      expect(sj.touches).toBe(
        reference.sports.basket.phys[
          id as keyof typeof reference.sports.basket.phys
        ].touches,
      );
    }
  });

  it("joueur inconnu : ErreurApi 404", async () => {
    await expect(lireStatistiquesJoueur("a1", "J99")).rejects.toMatchObject({
      statut: 404,
    });
  });

  it("trajectoire hors limites : ErreurApi 422", async () => {
    await expect(lireTrajectoire("a1", "J4", 10, 200)).rejects.toMatchObject({
      statut: 422,
    });
    await expect(lireTrajectoire("a1", "J4", 2500, 2600)).rejects.toMatchObject(
      { statut: 422 },
    );
  });
});

describe("analyse dont l'extrait est plus court que le jeu de démo", () => {
  it("exprime les temps dans le repère de l'extrait", async () => {
    const ds = jeuDemo("basket");
    const echelle = 1180 / ds.duration; // a3 : 00:12:00 → 00:31:40
    const journal = await lireEvenements("a3");
    expect(journal.evenements[10].t).toBeCloseTo(ds.events[10].t * echelle, 9);
    const fin = journal.evenements[journal.evenements.length - 1].t;
    expect(fin).toBeLessThan(1180);

    const segment = await lireSegmentTracking("a3", 300, 310);
    const p = ds.players[0];
    const attendu = position(ds, p, 300 / echelle);
    expect(segment.images[0].joueurs[0]?.[0]).toBeCloseTo(attendu[0], 2);
    await expect(lireSegmentTracking("a3", 1200, 1210)).rejects.toMatchObject({
      statut: 422,
    });
  });
});

describe("exports", () => {
  it("listerExports renvoie les 4 exports récents de la maquette", async () => {
    const liste = await listerExports();
    expect(liste.map((e) => e.nomFichier)).toEqual([
      "finale-u17_positions-trajectoires.zip",
      "r1-croix-rousse-saint-priest_annote.mp4",
      "n3-villeurbanne-chambery_stats.xlsx",
      "interclubs-demi-finale_complet.json",
    ]);
    expect(
      liste.map((e) => formatTaille(e.tailleOctets, e.format === "mp4")),
    ).toEqual(["24,6 Mo", "1,9 Go", "412 Ko", "8,3 Mo"]);
    expect(liste[3].expireBientot).toBe(true);
  });

  it("creerExport calcule nom et taille comme export.html, puis progresse", async () => {
    const debut = Date.now();
    const horloge = vi.spyOn(Date, "now").mockReturnValue(debut);
    const csv = await creerExport({
      analyseId: "a1",
      donnees: ["positions", "trajectoires"],
      format: "csv",
      debut: 0,
      fin: 2538,
    });
    expect(csv.nomFichier).toBe(
      "finale-u17-villeurbanne-sud-vs-lyon_positions-trajectoires.zip",
    );
    expect(formatTaille(csv.tailleOctets)).toBe("38,1 Mo");
    expect(csv.etat).toBe("en_cours");

    const mp4 = await creerExport({
      analyseId: "a1",
      donnees: ["video"],
      format: "mp4",
      debut: 0,
      fin: 2538,
    });
    expect(mp4.nomFichier).toBe(
      "finale-u17-villeurbanne-sud-vs-lyon_annote.mp4",
    );
    expect(formatTaille(mp4.tailleOctets, true)).toBe("1,9 Go");

    const petit = await creerExport({
      analyseId: "a4",
      donnees: ["stats-generales"],
      format: "json",
      debut: 0,
      fin: 60,
    });
    expect(petit.nomFichier).toBe(
      "n3-feminine-villeurbanne-vs-chambery_stats-generales.json",
    );
    expect(formatTaille(petit.tailleOctets)).toBe("12 Ko");

    horloge.mockReturnValue(debut + 3000);
    expect(await lireExport(csv.id)).toMatchObject({
      etat: "pret",
      progression: 1,
    });
    expect((await listerExports())[0].id).toBe(petit.id);
  });

  it("creerExport refuse une demande invalide (422)", async () => {
    await expect(
      creerExport({
        analyseId: "a1",
        donnees: [],
        format: "csv",
        debut: 0,
        fin: 10,
      }),
    ).rejects.toMatchObject({ statut: 422 });
    await expect(
      creerExport({
        analyseId: "a1",
        donnees: ["positions"],
        format: "mp4",
        debut: 0,
        fin: 10,
      }),
    ).rejects.toMatchObject({ statut: 422 });
    await expect(
      creerExport({
        analyseId: "a1",
        donnees: ["positions"],
        format: "csv",
        debut: 0,
        fin: 9999,
      }),
    ).rejects.toMatchObject({ statut: 422 });
  });
});
