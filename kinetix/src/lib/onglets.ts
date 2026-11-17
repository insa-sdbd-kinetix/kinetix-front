/**
 * Navigation au clavier dans une liste d'onglets (modèle ARIA « tabs ») :
 * flèche droite = onglet suivant, flèche gauche = précédent (en boucle),
 * Début = premier, Fin = dernier. Renvoie l'indice à activer, ou null si la
 * touche ne concerne pas les onglets.
 */
export function indiceOngletApresTouche(
  touche: string,
  indice: number,
  nombre: number,
): number | null {
  if (nombre <= 0) return null;
  switch (touche) {
    case "ArrowRight":
      return (indice + 1) % nombre;
    case "ArrowLeft":
      return (indice - 1 + nombre) % nombre;
    case "Home":
      return 0;
    case "End":
      return nombre - 1;
    default:
      return null;
  }
}
