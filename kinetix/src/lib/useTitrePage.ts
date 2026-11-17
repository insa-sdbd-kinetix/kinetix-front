import { useEffect } from "react";

/** Suffixe commun des titres d'onglet. */
export const NOM_APPLICATION = "Kinetix";

/**
 * Titre de l'onglet pour l'écran affiché : « <titre> · Kinetix ».
 * Le titre précédent est rétabli quand l'écran est démonté.
 */
export function useTitrePage(titre: string): void {
  useEffect(() => {
    const precedent = document.title;
    document.title = `${titre} · ${NOM_APPLICATION}`;
    return () => {
      document.title = precedent;
    };
  }, [titre]);
}
