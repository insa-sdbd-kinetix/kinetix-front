import { useEffect, useState } from "react";

/**
 * Phase (0 à 1) d'une animation cyclique de durée `dureeMs`, avancée à chaque
 * image par requestAnimationFrame tant que `actif` est vrai. Pendant les
 * `attenteMs` premières millisecondes, la phase reste à 0. La boucle est
 * arrêtée quand `actif` passe à faux ou au démontage ; la phase garde alors
 * sa dernière valeur (à l'appelant de choisir la pose affichée à l'arrêt).
 */
export function usePhaseCycle(
  actif: boolean,
  dureeMs: number,
  attenteMs = 0,
): number {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (!actif || dureeMs <= 0) return;
    let id = 0;
    const debut = performance.now();
    const image = (maintenant: number) => {
      const ecoule = maintenant - debut - attenteMs;
      setPhase(ecoule <= 0 ? 0 : (ecoule % dureeMs) / dureeMs);
      id = requestAnimationFrame(image);
    };
    id = requestAnimationFrame(image);
    return () => cancelAnimationFrame(id);
  }, [actif, dureeMs, attenteMs]);

  return phase;
}
