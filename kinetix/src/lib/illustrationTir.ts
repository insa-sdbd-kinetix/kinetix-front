/* Illustration de progression de l'analyse : un basketteur tire et marque
   (drawShot de nouvelle-analyse.html). Calcul pur de la pose pour un
   instant du cycle ; le rendu est dans components/IllustrationTir.tsx. */

export type Point = readonly [number, number];

export function lerp(a: number, b: number, k: number): number {
  return a + (b - a) * k;
}

export function clamp01(k: number): number {
  return Math.max(0, Math.min(1, k));
}

/** Avancement (0 à 1) de `t` dans l'intervalle [a, b]. */
export function seg(t: number, a: number, b: number): number {
  return clamp01((t - a) / (b - a));
}

/** Lissage (smoothstep). */
export function ease(k: number): number {
  return k * k * (3 - 2 * k);
}

/** Point d'une courbe de Bézier quadratique. */
export function quad(p0: Point, p1: Point, p2: Point, k: number): Point {
  const u = 1 - k;
  return [
    u * u * p0[0] + 2 * u * k * p1[0] + k * k * p2[0],
    u * u * p0[1] + 2 * u * k * p1[1] + k * k * p2[1],
  ];
}

function pts(liste: readonly Point[]): string {
  return liste.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
}

/** Instant du cycle où le ballon entre dans le panier (scoreAt de la maquette). */
export const INSTANT_PANIER = 0.66;

/** Pose de l'illustration : attributs SVG prêts à poser. */
export interface PoseTir {
  teteCy: string;
  torseY1: string;
  torseY2: string;
  jambeGauche: string;
  jambeDroite: string;
  brasArriere: string;
  brasAvant: string;
  ballon: string;
  /** Arceau en couleur primaire (panier marqué). */
  marque: boolean;
}

/** Pose du joueur et position du ballon pour un instant `t` du cycle (0 à 1). */
export function poseTir(t: number): PoseTir {
  const crouch =
    t < 0.15 ? ease(seg(t, 0, 0.15)) : 1 - ease(seg(t, 0.15, 0.28));
  let raise: number;
  if (t < 0.15) raise = 0;
  else if (t < 0.28) raise = ease(seg(t, 0.15, 0.28));
  else if (t < 0.4) raise = 1;
  else raise = 1 - ease(seg(t, 0.4, 0.62));

  const dy = crouch * 8;
  const hip: Point = [70, 128 + dy];
  const shoulder: Point = [70, 98 + dy];

  const hand: Point = [lerp(88, 82, raise), lerp(106 + dy, 56, raise)];
  const elbow: Point = [lerp(82, 80, raise), lerp(118 + dy, 76, raise)];

  const held: Point = [hand[0] + 6, hand[1] - 6];
  let ball: Point;
  let rot = 0;
  if (t < 0.28) {
    ball = held;
  } else if (t < 0.62) {
    const k = seg(t, 0.28, 0.62);
    ball = quad([86, 46], [175, -40], [264, 58], k);
    rot = k * 540;
  } else if (t < 0.7) {
    ball = [264, lerp(58, 100, seg(t, 0.62, 0.7))];
  } else if (t < 0.8) {
    const f = seg(t, 0.7, 0.8);
    ball = [lerp(264, 246, f), lerp(100, 175, f * f)];
  } else {
    const r = ease(seg(t, 0.8, 1));
    ball = quad([246, 175], [170, 40], [94, 100], r);
    rot = -r * 360;
  }

  return {
    teteCy: (80 + dy).toFixed(1),
    torseY1: (92 + dy).toFixed(1),
    torseY2: hip[1].toFixed(1),
    jambeGauche: pts([hip, [62 - crouch * 6, 155 + dy / 2], [60, 182]]),
    jambeDroite: pts([hip, [80 + crouch * 4, 155 + dy / 2], [82, 182]]),
    brasArriere: pts([
      shoulder,
      [elbow[0] - 2, elbow[1] + 2],
      [hand[0] - 4, hand[1] + 2],
    ]),
    brasAvant: pts([shoulder, elbow, hand]),
    ballon: `translate(${ball[0].toFixed(1)} ${ball[1].toFixed(1)}) rotate(${rot.toFixed(0)})`,
    marque: t >= 0.62 && t < 0.74,
  };
}
