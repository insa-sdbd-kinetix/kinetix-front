/* Exports : liste des exports récents, demande d'export, suivi.
   Chaque fonction renvoie des données simulées ; l'appel réel est en
   commentaire « BACKEND » (voir docs/api.md, « Brancher le backend »).
   Aucun fichier n'est produit en simulation. */

import { simuler } from "./client";
// BACKEND : décommenter avec requete<T>() dans client.ts.
// import { requete } from "./client";
import {
  creerExportSimule,
  exportSimule,
  exportsSimules,
} from "./simulation/exports";
import type { DemandeExport, Export } from "./types";

/** Exports récents (conservés 30 jours), les plus récents d'abord. */
export async function listerExports(): Promise<Export[]> {
  // BACKEND : remplacer le bloc simulé par l'appel réel une fois le service prêt.
  // GET /exports → 200 Export[] (triés par creeLe décroissant).
  // return requete<Export[]>("/exports");
  return simuler(() => exportsSimules(), "listerExports");
}

/**
 * Demande un export. Renvoie l'export créé (etat "en_cours"), avec le nom
 * de fichier et la taille estimée ; suivre ensuite lireExport().
 */
export async function creerExport(demande: DemandeExport): Promise<Export> {
  // BACKEND : remplacer le bloc simulé par l'appel réel une fois le service prêt.
  // POST /exports, corps JSON DemandeExport :
  //   { "analyseId": "a1", "donnees": ["positions", "trajectoires"], "format": "csv", "debut": 0, "fin": 2538 }
  // → 202 Export ; 404 si l'analyse est inconnue ; 422 si la demande est invalide
  //   (aucune donnée, "video" hors format mp4, plage hors de l'extrait).
  // return requete<Export>("/exports", { methode: "POST", corps: demande });
  return simuler(() => creerExportSimule(demande), "creerExport");
}

/**
 * État d'un export, à consulter à intervalle régulier jusqu'à "pret".
 * Une fois prêt, le fichier se télécharge depuis `urlTelechargement`
 * (lien <a href download> ou window.location.assign) ; null en simulation.
 */
export async function lireExport(id: string): Promise<Export> {
  // BACKEND : remplacer le bloc simulé par l'appel réel une fois le service prêt.
  // GET /exports/{id} → 200 Export ; 404 si inconnu (ou expiré).
  // Téléchargement : GET {urlTelechargement} → fichier (Content-Disposition: attachment; filename="{nomFichier}").
  // return requete<Export>(`/exports/${encodeURIComponent(id)}`);
  return simuler(() => exportSimule(id), "lireExport");
}
