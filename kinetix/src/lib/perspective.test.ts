import { describe, expect, it } from "vitest";
import {
  ballonVideo,
  circlePts,
  FILETS_PERSPECTIVE,
  FORMES_PERSPECTIVE,
  geometrieJoueurVideo,
  instantsTrainee,
  pointsProjetes,
  proj,
  RANGEES_TRIBUNE,
  rayonBallonDessus,
  rayonJoueurDessus,
  rectPts,
  TRAINEE_BALLON,
  TRAINEE_JOUEUR,
} from "./perspective";
import { debutFenetre, libelleVitesse, tempsDepart } from "./lectureTracking";

const r6 = (v: number) => Math.round(v * 1e6) / 1e6;

describe("proj", () => {
  it("projette le fond et le premier plan du terrain", () => {
    expect(proj(80, 6)).toEqual({ x: 480, y: 190, s: 0.62 });
    expect(proj(80, 84)).toEqual({ x: 480, y: 490, s: 1 });
    expect(proj(0, 84).x).toBe(0);
    expect(proj(160, 84).x).toBe(960);
  });

  it("rétrécit les largeurs au fond (perspective)", () => {
    const fond = proj(160, 6).x - proj(0, 6).x;
    const avant = proj(160, 84).x - proj(0, 84).x;
    expect(r6(fond / avant)).toBe(0.62);
  });
});

describe("circlePts et rectPts", () => {
  it("donne 29 points du premier au dernier angle", () => {
    const pts = circlePts(10, 20, 5, 0, 180);
    expect(pts).toHaveLength(29);
    expect(pts[0]).toEqual([15, 20]);
    expect(pts[28].map(r6)).toEqual([5, 20]);
    expect(pts[14].map(r6)).toEqual([10, 25]);
  });

  it("ferme le rectangle", () => {
    expect(rectPts(1, 2, 3, 4)).toEqual([
      [1, 2],
      [4, 2],
      [4, 6],
      [1, 6],
      [1, 2],
    ]);
  });
});

describe("terrains en perspective", () => {
  it("reprend les formes de la maquette", () => {
    expect(FORMES_PERSPECTIVE.basket).toHaveLength(9);
    expect(FORMES_PERSPECTIVE.foot).toHaveLength(7);
    expect(FORMES_PERSPECTIVE.tennis).toHaveLength(6);
    expect(FORMES_PERSPECTIVE.volley).toHaveLength(3);
    // Raquette de basket : point de départ, demi-cercle de 29 points, point d'arrivée.
    expect(FORMES_PERSPECTIVE.basket[5]).toHaveLength(31);
    expect(FILETS_PERSPECTIVE.basket).toBeUndefined();
    expect(FILETS_PERSPECTIVE.volley).toEqual([
      [80, 12],
      [80, 78],
    ]);
    expect(RANGEES_TRIBUNE).toEqual([30, 54, 78, 102, 126, 150]);
  });

  it("formate les points projetés à une décimale", () => {
    expect(
      pointsProjetes([
        [80, 6],
        [0, 84],
      ]),
    ).toBe("480.0,190.0 0.0,490.0");
  });
});

describe("joueurs et ballon dans la vue caméra", () => {
  it("place silhouette, boîte et étiquette au premier plan", () => {
    const g = geometrieJoueurVideo(80, 84, 0);
    expect(g.profondeur).toBe(490);
    expect(g.tete).toEqual({ cx: 480, cy: 433, r: 7 });
    expect(g.corps).toEqual({ x: 471, y: 441, width: 18, height: 49, rx: 5 });
    expect(g.boite).toEqual({ x: 466, y: 422, width: 28, height: 72 });
    expect(g.fondEtiquette).toEqual({ x: 466, y: 396 });
    expect(g.etiquette).toEqual({ x: 471, y: 414 });
  });

  it("soulève le joueur qui saute", () => {
    const sol = geometrieJoueurVideo(80, 84, 0);
    const saut = geometrieJoueurVideo(80, 84, 1);
    expect(sol.tete.cy - saut.tete.cy).toBe(26);
    expect(saut.profondeur).toBe(sol.profondeur);
  });

  it("place le ballon au-dessus du sol selon sa hauteur", () => {
    expect(ballonVideo(80, 84, 0)).toEqual({ cx: 480, cy: 468, r: 5.5 });
    expect(ballonVideo(80, 84, 1).cy).toBe(348);
  });
});

describe("vue de dessus et traînées", () => {
  it("grossit les points avec la hauteur (CU-C21)", () => {
    expect(rayonJoueurDessus(0)).toBe(2.6);
    expect(r6(rayonJoueurDessus(1))).toBe(4.16);
    expect(rayonBallonDessus(0)).toBe(1.5);
    expect(r6(rayonBallonDessus(1))).toBe(4.2);
  });

  it("échantillonne les traînées sans remonter avant 0", () => {
    const j = instantsTrainee(10, TRAINEE_JOUEUR);
    expect(j).toHaveLength(13);
    expect(r6(j[0])).toBe(7.84);
    expect(j[12]).toBe(10);
    const b = instantsTrainee(1, TRAINEE_BALLON);
    expect(b).toHaveLength(17);
    expect(b[0]).toBe(0);
    expect(b[16]).toBe(1);
  });
});

describe("lecteur", () => {
  it("lit le temps de départ comme la maquette", () => {
    expect(tempsDepart(null, 2538)).toBe(754);
    expect(tempsDepart(null, 1000)).toBe(300);
    expect(tempsDepart("12.5", 100)).toBe(12.5);
    expect(tempsDepart("-3", 100)).toBe(0);
    expect(tempsDepart("999", 100)).toBe(100);
    expect(tempsDepart("abc", 2538)).toBe(754);
    expect(tempsDepart("", 2538)).toBe(0);
  });

  it("ne demande jamais de fenêtre vide en fin d'extrait", () => {
    expect(debutFenetre(45, 100)).toBe(30);
    expect(debutFenetre(2538, 2538)).toBe(2520);
    expect(debutFenetre(60, 60)).toBe(30);
  });

  it("affiche la vitesse avec une virgule", () => {
    expect(libelleVitesse(1)).toBe("×1");
    expect(libelleVitesse(0.5)).toBe("×0,5");
  });
});
