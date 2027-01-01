import {
  ErreurApi,
  estErreurApi,
  requete,
  type OptionsRequete,
} from "./client";
import type { DemandeExport, Export } from "./types";

async function requeteExport<T>(
  chemin: string,
  options?: OptionsRequete,
): Promise<T> {
  try {
    return await requete<T>(chemin, options);
  } catch (e) {
    if (!estErreurApi(e)) throw e;
    if (e.statut === 429)
      throw new ErreurApi(
        429,
        "La file des exports est pleine. Réessayez dans quelques instants.",
      );
    if (e.statut === 503)
      throw new ErreurApi(
        503,
        "Le service d’export est temporairement indisponible. Réessayez plus tard.",
      );
    if (e.statut === 422)
      throw new ErreurApi(
        422,
        "Vérifiez les données et la plage choisies. Les statistiques nécessitent toute l’analyse.",
      );
    throw e;
  }
}

export function listerExports() {
  return requeteExport<Export[]>("/exports");
}

export function creerExport(demande: DemandeExport) {
  return requeteExport<Export>("/exports", { methode: "POST", corps: demande });
}

export function lireExport(id: string) {
  return requeteExport<Export>(`/exports/${encodeURIComponent(id)}`);
}
