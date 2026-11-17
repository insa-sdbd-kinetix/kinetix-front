/* Tracking : participants (équipes, joueurs), journal des événements,
   positions échantillonnées par fenêtre de temps.
   Chaque fonction renvoie des données simulées ; l'appel réel est en
   commentaire « BACKEND » (voir docs/api.md, « Brancher le backend »). */

import { simuler } from "./client";
// BACKEND : décommenter avec requete<T>() dans client.ts.
// import { requete } from "./client";
import {
  journalSimule,
  participantsSimules,
  segmentSimule,
} from "./simulation/conversion";
import type { JournalEvenements, Participants, SegmentTracking } from "./types";

/** Équipes et joueurs suivis d'une analyse. */
export async function lireParticipants(
  analyseId: string,
): Promise<Participants> {
  // BACKEND : remplacer le bloc simulé par l'appel réel une fois le service prêt.
  // GET /analyses/{id}/participants → 200 Participants ; 404 si l'analyse est inconnue.
  // return requete<Participants>(`/analyses/${encodeURIComponent(analyseId)}/participants`);
  return simuler(() => participantsSimules(analyseId), "lireParticipants");
}

/** Événements détectés (fil rouge, repères de la timeline, score à un instant). */
export async function lireEvenements(
  analyseId: string,
): Promise<JournalEvenements> {
  // BACKEND : remplacer le bloc simulé par l'appel réel une fois le service prêt.
  // GET /analyses/{id}/evenements → 200 JournalEvenements ; 404 si l'analyse est inconnue.
  // return requete<JournalEvenements>(`/analyses/${encodeURIComponent(analyseId)}/evenements`);
  return simuler(() => journalSimule(analyseId), "lireEvenements");
}

/**
 * Positions des joueurs et du ballon entre `debut` et `fin` (secondes dans
 * l'extrait, fenêtre de 60 s au plus), échantillonnées à 10 images par
 * seconde. L'écran interpole avec interpolerTracking() (src/lib/tracking.ts).
 */
export async function lireSegmentTracking(
  analyseId: string,
  debut: number,
  fin: number,
): Promise<SegmentTracking> {
  // BACKEND : remplacer le bloc simulé par l'appel réel une fois le service prêt.
  // GET /analyses/{id}/tracking?debut={debut}&fin={fin} → 200 SegmentTracking ;
  // 404 si l'analyse est inconnue ; 422 si la fenêtre est invalide ou dépasse 60 s.
  // return requete<SegmentTracking>(`/analyses/${encodeURIComponent(analyseId)}/tracking`, { parametres: { debut, fin } });
  return simuler(
    () => segmentSimule(analyseId, debut, fin),
    "lireSegmentTracking",
  );
}
