import type { Analyse } from "../api/types";
import { formatDate } from "./format";
import { SPORTS } from "./sports";
import { normaliser } from "./texte";

/**
 * Champs cherchés par la recherche de l'historique, chacun séparément :
 * titre, libellé du sport et date affichée (pas la durée). Corrigé par
 * rapport à la maquette, qui cherchait dans le texte concaténé de la carte
 * (« basket9 » ou « 00:42 » trouvaient une carte).
 */
export function champsRecherche(a: Analyse): string[] {
  return [a.titre, SPORTS[a.sport], formatDate(a.date)].map(normaliser);
}

/** Vrai si la saisie (brute) figure dans l'un des champs, sans casse ni accents. */
export function correspondRecherche(
  champs: readonly string[],
  saisie: string,
): boolean {
  const q = normaliser(saisie.trim());
  return !q || champs.some((c) => c.includes(q));
}
