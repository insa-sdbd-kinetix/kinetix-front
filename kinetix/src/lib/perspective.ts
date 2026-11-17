/* Vue « caméra » factice du tracking (tracking.html) : projection en
   perspective de la vue de dessus (160 × 90 unités) sur une image de
   960 × 540, tracés des terrains en perspective et géométrie des
   silhouettes, boîtes de détection et ballon. Calculs purs ; le rendu est
   dans src/components/tracking/. Les nombres sont des coordonnées du repère
   SVG (viewBox), pas des valeurs de design : couleurs, traits et polices
   viennent des classes CSS. */

import type { Sport } from "./sports";

export type Point = readonly [number, number];

/** Dimensions de l'image de la vue caméra (viewBox). */
export const LARGEUR_VIDEO = 960;
export const HAUTEUR_VIDEO = 540;

export interface Projection {
  x: number;
  y: number;
  /** Facteur d'échelle à cette profondeur (0,62 au fond, 1 au premier plan). */
  s: number;
}

/** Projette un point de la vue de dessus dans l'image caméra (proj de la maquette). */
export function proj(x: number, y: number): Projection {
  const v = (y - 6) / 78;
  const s = 0.62 + 0.38 * v;
  return { x: 480 + (x - 80) * 6 * s, y: 190 + v * 300, s };
}

/** Arc de cercle en 29 points, angles en degrés (circlePts de la maquette). */
export function circlePts(
  cx: number,
  cy: number,
  r: number,
  a0: number,
  a1: number,
): Point[] {
  const out: Point[] = [];
  for (let i = 0; i <= 28; i++) {
    const a = ((a0 + ((a1 - a0) * i) / 28) * Math.PI) / 180;
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return out;
}

/** Contour fermé d'un rectangle (rectPts de la maquette). */
export function rectPts(x: number, y: number, w: number, h: number): Point[] {
  return [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
    [x, y],
  ];
}

/** Lignes de chaque terrain, en vue de dessus, à projeter (SHAPES de la maquette). */
export const FORMES_PERSPECTIVE: Record<Sport, readonly Point[][]> = {
  basket: [
    rectPts(8, 6, 144, 78),
    [
      [80, 6],
      [80, 84],
    ],
    circlePts(80, 45, 10, 0, 360),
    rectPts(8, 33, 28, 24),
    circlePts(36, 45, 8, 0, 360),
    [[8, 12] as Point, ...circlePts(18, 45, 33, -90, 90), [8, 78] as Point],
    rectPts(124, 33, 28, 24),
    circlePts(124, 45, 8, 0, 360),
    [
      [152, 12] as Point,
      ...circlePts(142, 45, 33, -90, -270),
      [152, 78] as Point,
    ],
  ],
  foot: [
    rectPts(8, 6, 144, 78),
    [
      [80, 6],
      [80, 84],
    ],
    circlePts(80, 45, 11, 0, 360),
    rectPts(8, 24, 22, 42),
    rectPts(8, 36, 8, 18),
    rectPts(130, 24, 22, 42),
    rectPts(144, 36, 8, 18),
  ],
  tennis: [
    rectPts(18, 12, 124, 66),
    [
      [18, 20],
      [142, 20],
    ],
    [
      [18, 70],
      [142, 70],
    ],
    [
      [47, 20],
      [47, 70],
    ],
    [
      [113, 20],
      [113, 70],
    ],
    [
      [47, 45],
      [113, 45],
    ],
  ],
  volley: [
    rectPts(32, 18, 96, 54),
    [
      [64, 18],
      [64, 72],
    ],
    [
      [96, 18],
      [96, 72],
    ],
  ],
};

/** Filet (tennis, volley), à projeter (NETS de la maquette). */
export const FILETS_PERSPECTIVE: Partial<Record<Sport, readonly Point[]>> = {
  tennis: [
    [80, 8],
    [80, 82],
  ],
  volley: [
    [80, 12],
    [80, 78],
  ],
};

/** Sol de la salle autour du terrain, à projeter. */
export const SOL_PERSPECTIVE: readonly Point[] = [
  [-6, 0],
  [166, 0],
  [166, 90],
  [-6, 90],
];

/** Ordonnées des rangées de tribune (6 lignes horizontales). */
export const RANGEES_TRIBUNE: readonly number[] = Array.from(
  { length: 6 },
  (_, r) => 30 + r * 24,
);

/** Liste de points projetés, au format de l'attribut `points` (projPts de la maquette). */
export function pointsProjetes(liste: readonly Point[]): string {
  return liste
    .map((p) => {
      const q = proj(p[0], p[1]);
      return q.x.toFixed(1) + "," + q.y.toFixed(1);
    })
    .join(" ");
}

/* ---- Joueurs et ballon dans la vue caméra -------------------------------- */

/** Largeur et hauteur du fond de l'étiquette d'identifiant (mode « Tracking réel »). */
export const FOND_ETIQUETTE = { largeur: 50, hauteur: 24, marge: 5 } as const;

/**
 * Largeur du fond d'une étiquette pour un texte de largeur `largeurTexte`
 * (repère 960 × 540) : texte décalé de `marge`, même marge à droite.
 * `FOND_ETIQUETTE.largeur` ne sert que tant que le texte n'est pas mesuré.
 */
export function largeurFondEtiquette(largeurTexte: number): number {
  return largeurTexte + 2 * FOND_ETIQUETTE.marge;
}
/** Rayon de l'anneau autour du ballon (mode « Tracking réel »). */
export const RAYON_ANNEAU_BALLON = 12;

export interface GeometrieJoueurVideo {
  /** Ordonnée projetée au sol : ordre de dessin (du fond vers l'avant). */
  profondeur: number;
  tete: { cx: number; cy: number; r: number };
  corps: { x: number; y: number; width: number; height: number; rx: number };
  boite: { x: number; y: number; width: number; height: number };
  fondEtiquette: { x: number; y: number };
  etiquette: { x: number; y: number };
}

/** Silhouette, boîte de détection et étiquette d'un joueur en (x, y), à la hauteur z. */
export function geometrieJoueurVideo(
  x: number,
  y: number,
  z: number,
): GeometrieJoueurVideo {
  const q = proj(x, y);
  const s = q.s;
  const H = 64 * s;
  const lift = z * 26 * s;
  const bx = q.x - 14 * s;
  const by = q.y - H - 4 * s - lift;
  return {
    profondeur: q.y,
    tete: { cx: q.x, cy: q.y - H + 7 * s - lift, r: 7 * s },
    corps: {
      x: q.x - 9 * s,
      y: q.y - H + 15 * s - lift,
      width: 18 * s,
      height: H - 15 * s,
      rx: 5 * s,
    },
    boite: { x: bx, y: by, width: 28 * s, height: H + 8 * s },
    fondEtiquette: { x: bx, y: by - 26 },
    etiquette: { x: bx + FOND_ETIQUETTE.marge, y: by - 8 },
  };
}

/** Position du ballon dans la vue caméra (cx, cy) et son rayon. */
export function ballonVideo(
  x: number,
  y: number,
  z: number,
): { cx: number; cy: number; r: number } {
  const q = proj(x, y);
  return { cx: q.x, cy: q.y - (22 + z * 120) * q.s, r: 5.5 * q.s };
}

/* ---- Vue de dessus (« Tracking simplifié ») ------------------------------ */

/** Rayon du point d'un joueur : plus gros quand il saute (CU-C21). */
export function rayonJoueurDessus(z: number): number {
  return 2.6 * (1 + 0.6 * z);
}

/** Écart entre le point d'un joueur et son anneau de sélection. */
export const ECART_ANNEAU_SELECTION = 1.8;

/** Rayon du ballon : plus gros quand il est en l'air (CU-C21). */
export function rayonBallonDessus(z: number): number {
  return 1.5 * (1 + 1.8 * z);
}

/* ---- Traînées ------------------------------------------------------------ */

/** Traînée d'un joueur : 12 positions passées espacées de 0,18 s, plus la position courante. */
export const TRAINEE_JOUEUR = { points: 12, pas: 0.18 } as const;
/** Traînée du ballon : 16 positions passées espacées de 0,12 s, plus la position courante. */
export const TRAINEE_BALLON = { points: 16, pas: 0.12 } as const;

/** Instants d'une traînée, du plus ancien au plus récent, jamais avant 0. */
export function instantsTrainee(
  t: number,
  trainee: { points: number; pas: number },
): number[] {
  const out: number[] = [];
  for (let i = trainee.points; i >= 0; i--)
    out.push(Math.max(0, t - i * trainee.pas));
  return out;
}
