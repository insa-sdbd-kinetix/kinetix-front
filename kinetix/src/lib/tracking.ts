/* Outils purs pour exploiter les réponses de tracking et d'événements :
   recherche dans une liste triée par temps, tableau d'affichage et score à
   un instant, interpolation des positions échantillonnées. */

import type {
  Evenement,
  PositionTracking,
  SegmentTracking,
} from "../api/types";

/** Durée d'une fenêtre de tracking demandée à l'API, en secondes. */
export const DUREE_SEGMENT_TRACKING = 30;

/**
 * Indice du dernier élément dont `t` est inférieur ou égal à `t`, -1 si aucun.
 * La liste doit être triée par `t` croissant (recherche dichotomique).
 */
export function dernierIndiceAvant(
  liste: ReadonlyArray<{ t: number }>,
  t: number,
): number {
  let lo = 0;
  let hi = liste.length - 1;
  let res = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (liste[mid].t <= t) {
      res = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return res;
}

/** Événements qui modifient le tableau d'affichage, dans l'ordre. */
export function evenementsDeScore(
  evenements: readonly Evenement[],
): Evenement[] {
  return evenements.filter((e) => e.tableau !== null);
}

/**
 * Tableau d'affichage à l'instant `t` (boardAt de la maquette).
 * `evenementsScore` : résultat de evenementsDeScore().
 */
export function tableauA(
  evenementsScore: readonly Evenement[],
  tableauInitial: string,
  t: number,
): string {
  const i = dernierIndiceAvant(evenementsScore, t);
  return i < 0
    ? tableauInitial
    : (evenementsScore[i].tableau ?? tableauInitial);
}

/** Score court à l'instant `t` (scoreAt de la maquette), null avant le premier. */
export function scoreA(
  evenementsScore: readonly Evenement[],
  t: number,
): string | null {
  const i = dernierIndiceAvant(evenementsScore, t);
  return i < 0 ? null : evenementsScore[i].score;
}

/** Fenêtre [debut, fin] alignée à demander à l'API pour couvrir l'instant `t`. */
export function fenetreTracking(
  t: number,
  duree: number,
  taille = DUREE_SEGMENT_TRACKING,
): { debut: number; fin: number } {
  const debut = Math.max(0, Math.floor(Math.max(0, t) / taille) * taille);
  return { debut, fin: Math.min(duree, debut + taille) };
}

export interface PositionsInterpolees {
  t: number;
  /** Position [x, y, z] par identifiant de joueur. */
  joueurs: Record<string, PositionTracking>;
  ballon: PositionTracking;
}

function melange(
  a: PositionTracking,
  b: PositionTracking,
  k: number,
): PositionTracking {
  // Une mesure exacte reste visible même si l'image suivante est incomplète.
  if (k === 0) return a;
  if (!a || !b) return null;
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ];
}

/**
 * Positions à l'instant `t` par interpolation linéaire entre les deux images
 * qui l'encadrent. `t` hors du segment est ramené à ses bornes. Renvoie null
 * si le segment ne contient aucune image.
 */
export function interpolerSegment(
  segment: SegmentTracking,
  t: number,
): PositionsInterpolees | null {
  const images = segment.images;
  if (!images.length) return null;
  const premier = images[0];
  const dernier = images[images.length - 1];
  const tt = Math.max(premier.t, Math.min(dernier.t, t));
  const i = Math.max(0, dernierIndiceAvant(images, tt));
  const a = images[i];
  const b = images[Math.min(i + 1, images.length - 1)];
  const k = b.t > a.t ? (tt - a.t) / (b.t - a.t) : 0;
  const joueurs: PositionsInterpolees["joueurs"] = {};
  segment.joueurs.forEach((id, j) => {
    joueurs[id] = melange(a.joueurs[j], b.joueurs[j], k);
  });
  return { t: tt, joueurs, ballon: melange(a.ballon, b.ballon, k) };
}

/**
 * Positions à l'instant `t` à partir de plusieurs segments (par exemple le
 * segment courant et le précédent, pour les traînées) : utilise le segment
 * qui couvre `t`, null si aucun ne le couvre.
 */
export function interpolerTracking(
  segments: ReadonlyArray<SegmentTracking | undefined>,
  t: number,
): PositionsInterpolees | null {
  for (const s of segments) {
    if (
      s &&
      s.images.length &&
      t >= s.images[0].t &&
      t <= s.images[s.images.length - 1].t
    ) {
      return interpolerSegment(s, t);
    }
  }
  return null;
}
