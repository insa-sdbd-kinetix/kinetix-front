/* Analyses : liste, lecture, création (envoi de la vidéo), progression.
   Chaque fonction renvoie des données simulées ; l'appel réel est en
   commentaire « BACKEND » (voir docs/api.md, « Brancher le backend »). */

import { simuler } from "./client";
// BACKEND : décommenter avec requete<T>() dans client.ts.
// import { ErreurApi, requete } from "./client";
import {
  analyseParDefautSimulee,
  analyseSimulee,
  analysesSimulees,
  creerAnalyseSimulee,
  progressionSimulee,
} from "./simulation/catalogue";
import type { Analyse, DemandeAnalyse, Progression, Sport } from "./types";

/** Toutes les analyses, les plus récentes d'abord. */
export async function listerAnalyses(): Promise<Analyse[]> {
  // BACKEND : remplacer le bloc simulé par l'appel réel une fois le service prêt.
  // GET /analyses → 200 Analyse[] (triées par date décroissante).
  // return requete<Analyse[]>("/analyses");
  return simuler(() => analysesSimulees(), "listerAnalyses");
}

/** Une analyse ; rejette avec ErreurApi 404 si l'identifiant est inconnu. */
export async function lireAnalyse(id: string): Promise<Analyse> {
  // BACKEND : remplacer le bloc simulé par l'appel réel une fois le service prêt.
  // GET /analyses/{id} → 200 Analyse ; 404 si inconnue.
  // return requete<Analyse>(`/analyses/${encodeURIComponent(id)}`);
  return simuler(() => analyseSimulee(id), "lireAnalyse");
}

/**
 * Analyse ouverte quand l'URL ne précise pas `?analyse=` : en simulation, le
 * jeu de démonstration du sport (comme la maquette).
 */
export async function lireAnalyseParDefaut(sport: Sport): Promise<Analyse> {
  // BACKEND : remplacer le bloc simulé par l'appel réel une fois le service prêt.
  // Règle à confirmer (docs/api.md, « Questions ouvertes ») : l'analyse terminée la plus récente du sport.
  // GET /analyses?sport={sport}&etat=terminee&limite=1 → 200 Analyse[] (0 ou 1 élément).
  // const [analyse] = await requete<Analyse[]>("/analyses", { parametres: { sport, etat: "terminee", limite: 1 } });
  // if (!analyse) throw new ErreurApi(404, "Aucune analyse pour ce sport.", "analyse_introuvable");
  // return analyse;
  return simuler(() => analyseParDefautSimulee(sport), "lireAnalyseParDefaut");
}

/**
 * Crée une analyse : envoie la vidéo et la configuration, renvoie l'analyse
 * créée (etat "en_attente" ou "en_cours"). Suivre ensuite lireProgression().
 */
export async function creerAnalyse(demande: DemandeAnalyse): Promise<Analyse> {
  // BACKEND : remplacer le bloc simulé par l'appel réel une fois le service prêt.
  // POST /analyses, corps multipart/form-data :
  //   fichier     (fichier vidéo ; absent pour la vidéo de démonstration)
  //   nomFichier  (texte), titre (texte), sport ("basket" | "foot" | "volley" | "tennis"),
  //   debut, fin  (secondes dans la vidéo source, nombres)
  // → 201 Analyse ; 413 si la vidéo dépasse la taille maximale ; 415 si le format n'est pas une vidéo ; 422 si un champ est invalide.
  // const corps = new FormData();
  // if (demande.fichier) corps.append("fichier", demande.fichier, demande.fichier.name);
  // corps.append("nomFichier", demande.nomFichier);
  // corps.append("titre", demande.titre);
  // corps.append("sport", demande.sport);
  // corps.append("debut", String(demande.debut));
  // corps.append("fin", String(demande.fin));
  // return requete<Analyse>("/analyses", { methode: "POST", corps });
  return simuler(() => creerAnalyseSimulee(demande), "creerAnalyse");
}

/** État de traitement d'une analyse, à consulter à intervalle régulier. */
export async function lireProgression(id: string): Promise<Progression> {
  // BACKEND : remplacer le bloc simulé par l'appel réel une fois le service prêt.
  // GET /analyses/{id}/progression → 200 Progression ; 404 si inconnue.
  // return requete<Progression>(`/analyses/${encodeURIComponent(id)}/progression`);
  return simuler(() => progressionSimulee(id), "lireProgression");
}
