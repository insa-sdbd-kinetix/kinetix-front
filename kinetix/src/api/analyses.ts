/* Lecture depuis l'API, création et progression en démonstration. */
import { ErreurApi, requete, simuler } from "./client";
import {
  creerAnalyseSimulee,
  progressionSimulee,
} from "./simulation/catalogue";
import type { Analyse, DemandeAnalyse, Progression, Sport } from "./types";

export function listerAnalyses(): Promise<Analyse[]> {
  return requete("/analyses");
}

export function lireAnalyse(id: string): Promise<Analyse> {
  return requete(`/analyses/${encodeURIComponent(id)}`);
}

export async function lireAnalyseParDefaut(sport: Sport): Promise<Analyse> {
  const [analyse] = await requete<Analyse[]>("/analyses", {
    parametres: { sport, etat: "terminee", limite: 1 },
  });
  if (!analyse)
    throw new ErreurApi(
      404,
      "Aucune analyse pour ce sport.",
      "analyse_introuvable",
    );
  return analyse;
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
