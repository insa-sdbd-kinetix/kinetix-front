/* Petit accès typé à sessionStorage pour les objets créés pendant la
   simulation (analyses, exports). Clés préfixées « kinetix. ».
   Si le stockage est indisponible, les objets restent en mémoire le temps
   de la page. */

const memoire = new Map<string, unknown[]>();

export function lireListe<T>(cle: string): T[] {
  let brut: string | null;
  try {
    brut = window.sessionStorage.getItem(cle);
  } catch {
    return (memoire.get(cle) as T[] | undefined) ?? [];
  }
  if (!brut) return [];
  try {
    const valeur: unknown = JSON.parse(brut);
    return Array.isArray(valeur) ? (valeur as T[]) : [];
  } catch {
    return [];
  }
}

export function ecrireListe<T>(cle: string, liste: readonly T[]): void {
  try {
    window.sessionStorage.setItem(cle, JSON.stringify(liste));
  } catch {
    memoire.set(cle, [...liste]);
  }
}

/** Date locale au format ISO « AAAA-MM-JJ ». */
export function dateIsoLocale(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Date et heure locales au format ISO « AAAA-MM-JJTHH:MM:SS ». */
export function dateHeureIsoLocale(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${dateIsoLocale(d)}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
