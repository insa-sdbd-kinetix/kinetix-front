/* Règles de l'écran « Exporter les données » (archive/maquette/pages/export.html) :
   libellés, types de données dans l'ordre du formulaire, dépendance entre le
   format MP4 et la vidéo annotée, contrôle de l'extrait, résumé.
   Fonctions pures, testées. Le nom et la taille du fichier viennent de l'API. */

import type { DonneeExport, Export, FormatExport } from "../api/types";
import { formatTaille } from "./format";
import { formatTimecode, parseTimecode } from "./timecode";

/** FORMAT_LABEL de la maquette. */
export const LIBELLES_FORMAT: Record<FormatExport, string> = {
  csv: "CSV",
  json: "JSON",
  xlsx: "XLSX",
  mp4: "MP4 annoté",
};

/** Formats proposés, dans l'ordre du formulaire, avec leur description. */
export const FORMATS: readonly { valeur: FormatExport; indice: string }[] = [
  {
    valeur: "csv",
    indice:
      "Pour Excel, séparateur point-virgule. Plusieurs fichiers regroupés en ZIP.",
  },
  {
    valeur: "json",
    indice: "Structure complète, pour scripts et intégrations",
  },
  { valeur: "xlsx", indice: "Classeur Excel, un onglet par type de données" },
  { valeur: "mp4", indice: "Vidéo avec boîtes, numéros et trajectoires" },
];

/**
 * Types de données, dans l'ordre du formulaire : c'est aussi l'ordre envoyé
 * à l'API, dont dépend le nom du fichier (« positions-trajectoires »).
 */
export const DONNEES: readonly {
  valeur: DonneeExport;
  libelle: string;
  indice: string;
}[] = [
  {
    valeur: "positions",
    libelle: "Positions",
    indice: "Joueurs et ballon, jusqu’à 25 positions par seconde",
  },
  {
    valeur: "trajectoires",
    libelle: "Trajectoires",
    indice: "Positions des joueurs toutes les 0,2 s et distance cumulée",
  },
  {
    valeur: "stats-generales",
    libelle: "Statistiques générales",
    indice: "Possession, tirs, distances par équipe",
  },
  {
    valeur: "stats-joueurs",
    libelle: "Statistiques par joueur",
    indice: "Temps de jeu, distance, vitesses, actions",
  },
  { valeur: "video", libelle: "Vidéo annotée", indice: "" },
];

/** Texte sous « Vidéo annotée » selon le format (syncFormat de la maquette). */
export function indiceVideo(format: FormatExport): string {
  return format === "mp4"
    ? "Incluse : boîtes, numéros et trajectoires"
    : "Disponible avec le format MP4 annoté";
}

/**
 * Le format MP4 n'exporte que la vidéo ; les autres formats n'exportent que
 * des données (syncFormat de la maquette).
 */
export function donneeDesactivee(
  donnee: DonneeExport,
  format: FormatExport,
): boolean {
  return donnee === "video" ? format !== "mp4" : format === "mp4";
}

/**
 * Cases cochées après un changement de format : la vidéo annotée est cochée
 * d'office avec le format MP4 (syncFormat de la maquette) et décochée avec
 * les autres formats, où elle n'est pas disponible (corrigé par rapport à la
 * maquette, où elle restait cochée et grisée).
 */
export function cochesPourFormat(
  coches: Readonly<Record<DonneeExport, boolean>>,
  format: FormatExport,
): Record<DonneeExport, boolean> {
  return { ...coches, video: format === "mp4" };
}

/**
 * Palier de progression annoncé aux technologies d'assistance (0, 25, 50,
 * 75 %) : seul un changement de palier est lu, pas chaque mise à jour.
 */
export function palierProgression(pourcentage: number): number {
  return Math.min(75, Math.max(0, Math.floor(pourcentage / 25) * 25));
}

/** Données cochées et actives, dans l'ordre du formulaire (selectedData de la maquette). */
export function donneesRetenues(
  coches: Readonly<Record<DonneeExport, boolean>>,
  format: FormatExport,
): DonneeExport[] {
  return DONNEES.map((d) => d.valeur).filter(
    (d) => coches[d] && !donneeDesactivee(d, format),
  );
}

/**
 * Message d'erreur de l'extrait personnalisé, ou "" s'il est valide
 * (rangeError de la maquette ; `duree` : durée de l'analyse en secondes).
 */
export function erreurPlage(
  debutSaisi: string,
  finSaisie: string,
  duree: number,
): string {
  const s = parseTimecode(debutSaisi);
  const e = parseTimecode(finSaisie);
  if (s === null || e === null) return "Format attendu : HH:MM:SS.";
  if (s >= e) return "Le début doit être antérieur à la fin.";
  if (e > duree)
    return (
      "La fin dépasse la durée de l'analyse (" + formatTimecode(duree) + ")."
    );
  return "";
}

/** Ligne de résumé sous le formulaire (update() de la maquette). */
export function resumeExport(
  nbDonnees: number,
  format: FormatExport,
  debutSaisi: string,
  finSaisie: string,
): string {
  return nbDonnees
    ? nbDonnees +
        (nbDonnees > 1 ? " éléments" : " élément") +
        " · " +
        LIBELLES_FORMAT[format] +
        " · " +
        debutSaisi +
        " → " +
        finSaisie
    : "Sélectionnez au moins un type de données.";
}

/** Taille affichée d'un export (vidéo annotée : en Go à partir de 1 Go, en Mo en dessous). */
export function tailleExport(e: Pick<Export, "tailleOctets" | "format">) {
  return formatTaille(e.tailleOctets, e.format === "mp4");
}
