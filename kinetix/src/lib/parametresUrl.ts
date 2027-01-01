/* État partageable gardé dans l'URL (?q=…&sport=…).
   Les écritures se font en `replace` : l'historique du navigateur ne se
   remplit pas à chaque frappe ou à chaque clic de filtre. Les autres
   paramètres de l'URL (dont `erreur`, voir src/api/client.ts) sont conservés. */

import { useCallback, useState } from "react";
import {
  NavigationType,
  useLocation,
  useNavigationType,
  useSearchParams,
} from "react-router";
import { estSport } from "./sports";

/**
 * Paramètre d'URL `nom` et sa fonction d'écriture. `null` ou "" retire le
 * paramètre de l'URL.
 */
export function useParametreUrl(
  nom: string,
): [valeur: string | null, ecrire: (valeur: string | null) => void] {
  const [parametres, setParametres] = useSearchParams();
  const ecrire = useCallback(
    (valeur: string | null) => {
      setParametres(
        (precedents) => {
          const suivants = new URLSearchParams(precedents);
          if (valeur === null || valeur === "") suivants.delete(nom);
          else suivants.set(nom, valeur);
          return suivants;
        },
        { replace: true },
      );
    },
    [nom, setParametres],
  );
  return [parametres.get(nom), ecrire];
}

/**
 * Champ de saisie libre reflété dans le paramètre d'URL `nom`.
 *
 * Le routeur met l'URL à jour dans une transition, donc après la frappe :
 * un champ contrôlé directement par l'URL perdrait des caractères ou la
 * position du curseur. La saisie est donc gardée localement, écrite dans
 * l'URL, et relue depuis l'URL seulement après une navigation qui n'est pas
 * un `replace` (lien du menu, précédent / suivant du navigateur).
 */
export function useSaisieUrl(
  nom: string,
): [saisie: string, modifier: (valeur: string) => void] {
  const [valeur, ecrire] = useParametreUrl(nom);
  const depuisUrl = valeur ?? "";
  const location = useLocation();
  const typeNavigation = useNavigationType();
  const [saisie, setSaisie] = useState(depuisUrl);
  const [cleLue, setCleLue] = useState(location.key);

  if (location.key !== cleLue) {
    setCleLue(location.key);
    if (typeNavigation !== NavigationType.Replace && depuisUrl !== saisie) {
      setSaisie(depuisUrl);
    }
  }

  const modifier = useCallback(
    (v: string) => {
      setSaisie(v);
      ecrire(v);
    },
    [ecrire],
  );
  return [saisie, modifier];
}

/**
 * L'historique, le tracking, les exports et les écrans de données lisent des résultats
 * réels, sauf avec demo=1. Seul le foot est servi par l'API : un autre sport
 * demandé sans analyse (?sport=volley) ouvre la démonstration.
 */
export function useModeDemo() {
  const { pathname, search } = useLocation();
  const page = pathname.replace(/\/+$/, "").toLowerCase();
  if (page === "/historique") return false;
  const parametres = new URLSearchParams(search);
  const demo = parametres.get("demo") === "1";
  if (page === "/tracking") return demo;
  if (
    page === "/export" ||
    page === "/donnees-generales" ||
    page === "/donnees-specifiques"
  ) {
    const sport = parametres.get("sport");
    const autreSport = estSport(sport) && sport !== "foot";
    return (
      demo || (autreSport && (page === "/export" || !parametres.get("analyse")))
    );
  }
  return true;
}
