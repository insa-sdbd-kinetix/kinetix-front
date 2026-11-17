/* Statistiques : générales (par équipe), par joueur, trajectoire d'un joueur.
   Chaque fonction renvoie des données simulées ; l'appel réel est en
   commentaire « BACKEND » (voir docs/api.md, « Brancher le backend »). */

import { simuler } from "./client";
// BACKEND : décommenter avec requete<T>() dans client.ts.
// import { requete } from "./client";
import {
  statistiquesJoueurSimulees,
  statistiquesSimulees,
  trajectoireSimulee,
} from "./simulation/conversion";
import type { Statistiques, StatistiquesJoueur, Trajectoire } from "./types";

/** Statistiques générales d'une analyse (écran « Données générales »). */
export async function lireStatistiques(
  analyseId: string,
): Promise<Statistiques> {
  // BACKEND : remplacer le bloc simulé par l'appel réel une fois le service prêt.
  // GET /analyses/{id}/statistiques → 200 Statistiques (forme selon le sport) ; 404 si inconnue.
  // return requete<Statistiques>(`/analyses/${encodeURIComponent(analyseId)}/statistiques`);
  return simuler(() => statistiquesSimulees(analyseId), "lireStatistiques");
}

/** Statistiques d'un joueur, dont sa carte de chaleur (écran « Données spécifiques »). */
export async function lireStatistiquesJoueur(
  analyseId: string,
  joueurId: string,
): Promise<StatistiquesJoueur> {
  // BACKEND : remplacer le bloc simulé par l'appel réel une fois le service prêt.
  // GET /analyses/{id}/joueurs/{joueurId}/statistiques → 200 StatistiquesJoueur ; 404 si l'analyse ou le joueur est inconnu.
  // return requete<StatistiquesJoueur>(
  //   `/analyses/${encodeURIComponent(analyseId)}/joueurs/${encodeURIComponent(joueurId)}/statistiques`,
  // );
  return simuler(
    () => statistiquesJoueurSimulees(analyseId, joueurId),
    "lireStatistiquesJoueur",
  );
}

/** Trajectoire d'un joueur entre `debut` et `fin` (secondes dans l'extrait, 2 minutes au plus). */
export async function lireTrajectoire(
  analyseId: string,
  joueurId: string,
  debut: number,
  fin: number,
): Promise<Trajectoire> {
  // BACKEND : remplacer le bloc simulé par l'appel réel une fois le service prêt.
  // GET /analyses/{id}/joueurs/{joueurId}/trajectoire?debut={debut}&fin={fin} → 200 Trajectoire ;
  // 404 si l'analyse ou le joueur est inconnu ; 422 si l'intervalle est invalide, dépasse l'extrait ou 120 s.
  // return requete<Trajectoire>(
  //   `/analyses/${encodeURIComponent(analyseId)}/joueurs/${encodeURIComponent(joueurId)}/trajectoire`,
  //   { parametres: { debut, fin } },
  // );
  return simuler(
    () => trajectoireSimulee(analyseId, joueurId, debut, fin),
    "lireTrajectoire",
  );
}
