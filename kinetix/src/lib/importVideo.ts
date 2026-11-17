/* Règles de l'écran « Nouvelle analyse » (archive/maquette/pages/nouvelle-analyse.html) :
   contrôle du type de fichier, titre et sport déduits du nom, taille du
   fichier, validation de l'extrait. Fonctions pures, testées. */

import { fr } from "./format";
import type { Sport } from "./sports";
import { formatTimecode, parseTimecode } from "./timecode";

/** Vrai si le fichier est une vidéo (type MIME ou extension connue). */
export function estVideo(fichier: { type: string; name: string }): boolean {
  return (
    /^video\//.test(fichier.type) ||
    /\.(mp4|mov|mkv|avi|webm|m4v)$/i.test(fichier.name)
  );
}

/** Message d'erreur d'import quand le fichier n'est pas une vidéo. */
export function messageFichierRefuse(nom: string): string {
  return `« ${nom} » n'est pas une vidéo. Formats acceptés : MP4, MOV, MKV, AVI, WebM.`;
}

/**
 * Titre proposé à partir du nom de fichier : sans extension, séparateurs
 * remplacés par des espaces, catégories d'âge en capitales (« u17 » → « U17 »),
 * première lettre en capitale.
 */
export function titreDepuisNom(nom: string): string {
  const base = nom
    .replace(/\.[^.]+$/, "")
    .replace(/[_\-.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map((mot) => (/^u\d+$/i.test(mot) ? mot.toUpperCase() : mot))
    .join(" ");
  return base.charAt(0).toUpperCase() + base.slice(1);
}

/** Sport deviné d'après le nom de fichier (basket par défaut). */
export function detecterSport(nom: string): Sport {
  const n = nom.toLowerCase();
  if (/foot|soccer|fc[\s_-]/.test(n)) return "foot";
  if (/tennis|atp|wta/.test(n)) return "tennis";
  if (/volley/.test(n)) return "volley";
  return "basket";
}

/**
 * Taille d'une vidéo importée (formatSize de la maquette) : Go avec une
 * décimale à partir de 1 Go, sinon Mo arrondis (1 Mo au minimum).
 * Diffère de formatTaille() de format.ts, qui suit les règles de export.html.
 */
export function formatTailleVideo(octets: number): string {
  if (octets >= 1e9) return fr(octets / 1e9, 1) + " Go";
  return Math.max(1, Math.round(octets / 1e6)) + " Mo";
}

export interface ValidationExtrait {
  /** Message à afficher ("" si l'extrait est valide). */
  erreur: string;
  debutInvalide: boolean;
  finInvalide: boolean;
  /** Secondes ; null si la saisie est invalide. */
  debut: number | null;
  fin: number | null;
}

/**
 * Valide l'extrait saisi (« HH:MM:SS ») ; `dureeVideo` null : durée inconnue,
 * la fin n'est pas bornée.
 */
export function validerExtrait(
  debutSaisi: string,
  finSaisie: string,
  dureeVideo: number | null,
): ValidationExtrait {
  const debut = parseTimecode(debutSaisi);
  const fin = parseTimecode(finSaisie);
  let erreur = "";
  let debutInvalide = false;
  let finInvalide = false;

  if (debut === null) {
    erreur = "Début : format attendu HH:MM:SS (ex. 00:12:30).";
    debutInvalide = true;
  } else if (fin === null) {
    erreur = "Fin : format attendu HH:MM:SS (ex. 00:42:18).";
    finInvalide = true;
  } else if (debut >= fin) {
    erreur = "Le début doit être antérieur à la fin.";
    debutInvalide = finInvalide = true;
  } else if (dureeVideo !== null && fin > dureeVideo) {
    erreur = `La fin ne peut pas dépasser la durée de la vidéo (${formatTimecode(dureeVideo)}).`;
    finInvalide = true;
  }

  return { erreur, debutInvalide, finInvalide, debut, fin };
}
