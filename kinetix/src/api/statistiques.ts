/* Statistiques lues depuis l'API : générales (par équipe), par joueur,
   trajectoire d'un joueur. Une mesure absente vaut null. */
import { requete } from "./client";
import type { Statistiques, StatistiquesJoueur, Trajectoire } from "./types";

/** Statistiques générales d'une analyse (écran « Données générales »). */
export function lireStatistiques(analyseId: string): Promise<Statistiques> {
  return requete(`/analyses/${encodeURIComponent(analyseId)}/statistiques`);
}

/** Statistiques d'un joueur, dont sa carte de chaleur (écran « Données spécifiques »). */
export function lireStatistiquesJoueur(
  analyseId: string,
  joueurId: string,
): Promise<StatistiquesJoueur> {
  return requete(
    `/analyses/${encodeURIComponent(analyseId)}/joueurs/${encodeURIComponent(joueurId)}/statistiques`,
  );
}

/** Trajectoire d'un joueur entre `debut` et `fin` (secondes dans l'extrait, 2 minutes au plus). */
export function lireTrajectoire(
  analyseId: string,
  joueurId: string,
  debut: number,
  fin: number,
): Promise<Trajectoire> {
  return requete(
    `/analyses/${encodeURIComponent(analyseId)}/joueurs/${encodeURIComponent(joueurId)}/trajectoire`,
    { parametres: { debut, fin } },
  );
}
