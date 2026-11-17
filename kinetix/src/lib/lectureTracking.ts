/* Réglages et calculs purs du lecteur de tracking (tracking.html). */

import { DUREE_SEGMENT_TRACKING, fenetreTracking } from "./tracking";

export type ModeAffichage = "video" | "simple" | "reel";

/** Textes de chaque mode : indication, badge, étiquettes CU (MODE_INFO de la maquette). */
export const INFOS_MODE: Record<
  ModeAffichage,
  { indication: string; badge: string; cu: readonly string[] }
> = {
  video: {
    indication: "Vidéo source, sans superposition",
    badge: "CAM 1 · plan large",
    cu: [],
  },
  simple: {
    indication: "Vue de dessus : taille du point selon la hauteur",
    badge: "VUE 2D",
    cu: ["CU-C21 P2"],
  },
  reel: {
    indication: "Détections superposées à la vidéo",
    badge: "CAM 1 · tracking",
    cu: [],
  },
};

/** Vitesses proposées, dans l'ordre du bouton (speeds de la maquette). */
export const VITESSES = [1, 2, 0.5] as const;

/** « ×1 », « ×2 », « ×0,5 ». */
export function libelleVitesse(v: number): string {
  return "×" + String(v).replace(".", ",");
}

/** Temps de départ sans paramètre `t` : 30 % de l'extrait, 754 s au plus. */
const DEPART_MAX = 754;
const DEPART_PART = 0.3;

/**
 * Temps de départ (s, extrait) : paramètre `t` ramené dans [0, duree], ou,
 * s'il est absent ou n'est pas un nombre, la valeur par défaut de la maquette.
 */
export function tempsDepart(brut: string | null, duree: number): number {
  const n = Number(brut);
  if (brut !== null && Number.isFinite(n))
    return Math.max(0, Math.min(duree, n));
  return Math.min(DEPART_MAX, Math.floor(duree * DEPART_PART));
}

/**
 * Début de la fenêtre de tracking couvrant `t`. En toute fin d'extrait,
 * quand la durée est un multiple de la taille des fenêtres, renvoie la
 * dernière fenêtre non vide.
 */
export function debutFenetre(t: number, duree: number): number {
  const f = fenetreTracking(t, duree);
  return f.fin > f.debut
    ? f.debut
    : Math.max(0, f.debut - DUREE_SEGMENT_TRACKING);
}
