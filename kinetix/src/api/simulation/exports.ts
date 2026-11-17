/* Exports simulés (export.html) : liste des exports récents, création d'un
   export avec nom de fichier et taille estimés, progression dans le temps.
   Aucun fichier n'est produit. */

import { ErreurApi } from "../client";
import type {
  DemandeExport,
  DonneeExport,
  Export,
  FormatExport,
} from "../types";
import { analyseSimulee } from "./catalogue";
import { dateHeureIsoLocale, ecrireListe, lireListe } from "./stockage";

/** Durée simulée de préparation d'un export (--duration-export-sim de la maquette). */
export const DUREE_EXPORT_SIMULEE_MS = 2400;

const CLE_EXPORTS_CREES = "kinetix.exportsCrees";

interface ExportStocke {
  id: string;
  analyseId: string;
  titreAnalyse: string;
  nomFichier: string;
  format: FormatExport;
  tailleOctets: number;
  creeLe: string;
  expireBientot: boolean;
  /** Exports créés : instant de création (ms), pour simuler la progression. */
  creeLeMs?: number;
}

/** Les 4 exports récents écrits en dur dans export.html. */
const EXPORTS_RECENTS: readonly ExportStocke[] = [
  {
    id: "e1",
    analyseId: "a1",
    titreAnalyse: "Finale U17 – Villeurbanne Sud vs Lyon",
    nomFichier: "finale-u17_positions-trajectoires.zip",
    format: "csv",
    tailleOctets: 24_600_000,
    creeLe: "2026-11-10T09:12:00",
    expireBientot: false,
  },
  {
    id: "e2",
    analyseId: "a2",
    titreAnalyse: "R1 – FC Croix-Rousse vs AS Saint-Priest",
    nomFichier: "r1-croix-rousse-saint-priest_annote.mp4",
    format: "mp4",
    tailleOctets: 1_900_000_000,
    creeLe: "2026-11-08T22:47:00",
    expireBientot: false,
  },
  {
    id: "e3",
    analyseId: "a4",
    titreAnalyse: "N3 féminine – Villeurbanne vs Chambéry",
    nomFichier: "n3-villeurbanne-chambery_stats.xlsx",
    format: "xlsx",
    tailleOctets: 412_000,
    creeLe: "2026-11-02T18:05:00",
    expireBientot: false,
  },
  {
    id: "e4",
    analyseId: "a5",
    titreAnalyse: "Tournoi interclubs – demi-finale simple messieurs",
    nomFichier: "interclubs-demi-finale_complet.json",
    format: "json",
    tailleOctets: 8_300_000,
    creeLe: "2026-10-27T11:30:00",
    expireBientot: true,
  },
];

function exportsCrees(): ExportStocke[] {
  return lireListe<ExportStocke>(CLE_EXPORTS_CREES);
}

function versExport(e: ExportStocke): Export {
  const progression =
    e.creeLeMs === undefined
      ? 1
      : Math.max(
          0,
          Math.min(1, (Date.now() - e.creeLeMs) / DUREE_EXPORT_SIMULEE_MS),
        );
  return {
    id: e.id,
    analyseId: e.analyseId,
    titreAnalyse: e.titreAnalyse,
    nomFichier: e.nomFichier,
    format: e.format,
    tailleOctets: e.tailleOctets,
    creeLe: e.creeLe,
    etat: progression >= 1 ? "pret" : "en_cours",
    progression,
    expireBientot: e.expireBientot,
    // Aucun fichier en simulation : l'écran l'indique au lieu de télécharger.
    urlTelechargement: null,
  };
}

/* ---- Nom et taille (fileName et fileSize de export.html) ---------------- */

function slug(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

export function nomFichierExport(
  titre: string,
  donnees: readonly DonneeExport[],
  format: FormatExport,
): string {
  const base = slug(titre);
  if (format === "mp4") return base + "_annote.mp4";
  const suffixe = donnees.length > 2 ? "complet" : donnees.join("-");
  if (format === "csv" && donnees.length > 1)
    return base + "_" + suffixe + ".zip";
  return base + "_" + suffixe + "." + format;
}

const MO_PAR_10_MIN: Partial<Record<DonneeExport, number>> = {
  positions: 6,
  trajectoires: 3,
  "stats-generales": 0.05,
  "stats-joueurs": 0.3,
};

/** Taille estimée en octets (1 Ko = 1 000 o, 1 Mo = 10^6 o, 1 Go = 10^9 o). */
export function tailleExportOctets(
  donnees: readonly DonneeExport[],
  format: FormatExport,
  secondes: number,
): number {
  if (format === "mp4") return Math.round(((secondes * 0.75) / 1000) * 1e9);
  const mo =
    ((donnees.reduce((s, d) => s + (MO_PAR_10_MIN[d] || 0), 0) * secondes) /
      600) *
    (format === "json" ? 1.6 : format === "xlsx" ? 0.7 : 1);
  return mo < 1
    ? Math.max(12, Math.round(mo * 1000)) * 1000
    : Math.round(mo * 1e6);
}

/* ---- Opérations ------------------------------------------------------------ */

export function exportsSimules(): Export[] {
  return [...exportsCrees().slice().reverse(), ...EXPORTS_RECENTS].map(
    versExport,
  );
}

export function exportSimule(id: string): Export {
  const e =
    exportsCrees().find((x) => x.id === id) ??
    EXPORTS_RECENTS.find((x) => x.id === id);
  if (!e) throw new ErreurApi(404, "Export introuvable.", "export_introuvable");
  return versExport(e);
}

export function creerExportSimule(demande: DemandeExport): Export {
  const analyse = analyseSimulee(demande.analyseId);
  const { donnees, format, debut, fin } = demande;
  if (!donnees.length)
    throw new ErreurApi(
      422,
      "Sélectionnez au moins un type de données.",
      "validation",
    );
  const video = donnees.includes("video");
  if (format === "mp4" ? !(video && donnees.length === 1) : video) {
    throw new ErreurApi(
      422,
      "Le format MP4 annoté n'exporte que la vidéo ; les autres formats n'exportent que des données.",
      "validation",
    );
  }
  if (
    !Number.isFinite(debut) ||
    !Number.isFinite(fin) ||
    debut < 0 ||
    debut >= fin
  ) {
    throw new ErreurApi(
      422,
      "Le début doit être antérieur à la fin.",
      "validation",
    );
  }
  if (fin > analyse.duree)
    throw new ErreurApi(
      422,
      "La fin dépasse la durée de l'analyse.",
      "validation",
    );

  const crees = exportsCrees();
  const maintenant = new Date();
  const nouveau: ExportStocke = {
    id: `e${EXPORTS_RECENTS.length + crees.length + 1}`,
    analyseId: analyse.id,
    titreAnalyse: analyse.titre,
    nomFichier: nomFichierExport(analyse.titre, donnees, format),
    format,
    tailleOctets: tailleExportOctets(donnees, format, fin - debut),
    creeLe: dateHeureIsoLocale(maintenant),
    expireBientot: false,
    creeLeMs: maintenant.getTime(),
  };
  ecrireListe(CLE_EXPORTS_CREES, [...crees, nouveau]);
  return versExport(nouveau);
}
