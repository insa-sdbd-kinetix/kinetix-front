import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * Écart maximal compté entre deux images, en secondes. Le navigateur
 * suspend requestAnimationFrame quand l'onglet est masqué : sans borne, la
 * première image au retour ferait sauter la lecture de tout le temps passé
 * ailleurs (corrigé par rapport à la maquette).
 */
export const ECART_IMAGE_MAX_S = 0.1;

/** Temps écoulé entre deux images (ms → s), borné entre 0 et ECART_IMAGE_MAX_S. */
export function ecartImage(precedentMs: number, maintenantMs: number): number {
  return Math.min(
    ECART_IMAGE_MAX_S,
    Math.max(0, (maintenantMs - precedentMs) / 1000),
  );
}

/**
 * Boucle de lecture par requestAnimationFrame (loop de tracking.html).
 *
 * Tant que `enLecture` est vrai, appelle `surImage(dtSecondes)` à chaque
 * image avec le temps écoulé depuis l'image précédente (en secondes réelles,
 * avant application de la vitesse, borné par ECART_IMAGE_MAX_S). Aucun état React n'est modifié ici :
 * l'appelant met à jour le DOM directement et ne déclenche un rendu que
 * pour ce qui change rarement. La boucle s'arrête quand `enLecture` passe à
 * faux et au démontage.
 */
export function useBoucleLecture(
  enLecture: boolean,
  surImage: (dtSecondes: number) => void,
): void {
  const rappel = useRef(surImage);
  useLayoutEffect(() => {
    rappel.current = surImage;
  });

  useEffect(() => {
    if (!enLecture) return;
    let id = 0;
    let precedent = performance.now();
    const image = (maintenant: number) => {
      const dt = ecartImage(precedent, maintenant);
      precedent = maintenant;
      rappel.current(dt);
      id = requestAnimationFrame(image);
    };
    id = requestAnimationFrame(image);
    return () => cancelAnimationFrame(id);
  }, [enLecture]);
}
