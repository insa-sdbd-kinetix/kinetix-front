/* Petits outils des pages Données (donnees-generales.html et
   donnees-specifiques.html, qui définissent chacune les mêmes). */

/** Part de `a` dans `b`, arrondie (« 42 % ») ; « – » si `b` est nul (pct de la maquette). */
export function pct(a: number, b: number): string {
  return b ? Math.round((a / b) * 100) + " %" : "–";
}

/**
 * Lien vers le tracking d'une analyse, positionné à `t` secondes (arrondi
 * comme dans la maquette : link() et trackingUrl()). `demo` : lecteur de démonstration.
 */
export function urlTracking(
  analyseId: string,
  t: number,
  demo: boolean,
): string {
  return `/tracking?${demo ? "demo=1&" : ""}analyse=${encodeURIComponent(analyseId)}&t=${Math.round(t)}`;
}

/**
 * Longueur d'une barre en % de `max`, bornée à [0, 100]. 0 si `max` est nul
 * ou si la valeur n'est pas un nombre (corrigé par rapport à la maquette,
 * qui affichait « NaN » sans échange ou sans service).
 */
export function largeurBarre(valeur: number, max: number): number {
  if (!max || !Number.isFinite(valeur) || !Number.isFinite(max)) return 0;
  return Math.max(0, Math.min(100, (valeur / max) * 100));
}

/**
 * Résumé des participants pour l'indicateur « Joueurs détectés » :
 * « 2 joueurs » (un joueur par camp), « 2 équipes de 5 », ou
 * « 2 équipes (11 et 10) » si les effectifs diffèrent. Corrigé par rapport à
 * la maquette (« 2 joueurs » écrit en dur pour le tennis, effectifs supposés
 * égaux ailleurs).
 */
export function resumeParticipants(
  joueurs: ReadonlyArray<{ equipe: "a" | "b" }>,
): string {
  const nA = joueurs.filter((p) => p.equipe === "a").length;
  const nB = joueurs.length - nA;
  if (nA === 1 && nB === 1) return "2 joueurs";
  if (nA === nB) return `2 équipes de ${nA}`;
  return `2 équipes (${nA} et ${nB})`;
}

/** Équipe(s) affichée(s) par un filtre de carte, pour les noms accessibles. */
export function quiEstAffiche(
  valeur: "all" | "a" | "b",
  equipes: Record<"a" | "b", { nom: string }>,
): string {
  return valeur === "all"
    ? `${equipes.a.nom} et ${equipes.b.nom}`
    : equipes[valeur].nom;
}
