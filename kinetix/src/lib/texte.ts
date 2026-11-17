/** Texte comparable pour la recherche : minuscules, sans accents (maquette). */
export function normaliser(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}
