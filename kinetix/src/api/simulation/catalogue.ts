/* Catalogue simulé des analyses : les 8 analyses de historique.html
   (maquette), plus celles créées pendant la session (sessionStorage).
   Chaque analyse est adossée au jeu de démonstration de son sport. */

import { ErreurApi } from "../client";
import type {
  Analyse,
  DemandeAnalyse,
  EtatAnalyse,
  Progression,
  Sport,
} from "../types";
import { dateIsoLocale, ecrireListe, lireListe } from "./stockage";

interface AnalyseStockee {
  id: string;
  titre: string;
  sport: Sport;
  date: string;
  debut: number;
  fin: number;
  graineMiniature: number;
  nomFichier: string | null;
  /** Analyses créées : instant de création (ms), pour simuler la progression. */
  creeLeMs?: number;
}

/** Les 8 analyses écrites en dur dans historique.html, dans le même ordre. */
const CATALOGUE: readonly AnalyseStockee[] = [
  {
    id: "a1",
    titre: "Finale U17 – Villeurbanne Sud vs Lyon",
    sport: "basket",
    date: "2026-11-09",
    debut: 0,
    fin: 2538,
    graineMiniature: 1,
    nomFichier: null,
  },
  {
    id: "a2",
    titre: "R1 – FC Croix-Rousse vs AS Saint-Priest",
    sport: "foot",
    date: "2026-11-08",
    debut: 0,
    fin: 5692,
    graineMiniature: 2,
    nomFichier: null,
  },
  {
    id: "a3",
    titre: "Entraînement – opposition 5c5 sur demi-terrain",
    sport: "basket",
    date: "2026-11-05",
    debut: 720,
    fin: 1900,
    graineMiniature: 3,
    nomFichier: null,
  },
  {
    id: "a4",
    titre: "N3 féminine – Villeurbanne vs Chambéry",
    sport: "volley",
    date: "2026-11-01",
    debut: 0,
    fin: 6485,
    graineMiniature: 4,
    nomFichier: null,
  },
  {
    id: "a5",
    titre: "Tournoi interclubs – demi-finale simple messieurs",
    sport: "tennis",
    date: "2026-10-26",
    debut: 0,
    fin: 4360,
    graineMiniature: 5,
    nomFichier: null,
  },
  {
    id: "a6",
    titre: "U15 – séance finition et jeu sans ballon",
    sport: "foot",
    date: "2026-10-22",
    debut: 300,
    fin: 2310,
    graineMiniature: 6,
    nomFichier: null,
  },
  {
    id: "a7",
    titre: "Travail du service – Léa Marchand",
    sport: "tennis",
    date: "2026-10-17",
    debut: 0,
    fin: 1450,
    graineMiniature: 7,
    nomFichier: null,
  },
  {
    id: "a8",
    titre: "Réception-attaque – séance du jeudi",
    sport: "volley",
    date: "2026-10-15",
    debut: 0,
    fin: 3135,
    graineMiniature: 8,
    nomFichier: null,
  },
];

/**
 * Analyse ouverte par défaut pour un sport : celle qui reprend exactement le
 * jeu de démonstration (la maquette ouvre ce jeu quand aucune analyse n'est
 * précisée).
 */
const ANALYSE_PAR_DEFAUT: Record<Sport, string> = {
  basket: "a1",
  foot: "a2",
  volley: "a4",
  tennis: "a5",
};

const CLE_ANALYSES_CREEES = "kinetix.analysesCreees";

/** Étapes de traitement affichées pendant l'analyse (STEPS de nouvelle-analyse.html). */
export const ETAPES_ANALYSE: readonly string[] = [
  "Préparation de la vidéo…",
  "Détection du terrain…",
  "Détection des joueurs…",
  "Identification des équipes…",
  "Suivi des joueurs…",
  "Suivi du ballon…",
  "Reconstruction des trajectoires…",
  "Calcul des statistiques générales…",
  "Calcul des statistiques par joueur…",
  "Finalisation de l'analyse…",
];

/** Durée simulée d'une étape de traitement (cycle de l'animation de la maquette). */
export const DUREE_ETAPE_SIMULEE_MS = 2200;

function analysesCreees(): AnalyseStockee[] {
  return lireListe<AnalyseStockee>(CLE_ANALYSES_CREEES);
}

function etapesTerminees(a: AnalyseStockee, maintenant: number): number {
  if (a.creeLeMs === undefined) return ETAPES_ANALYSE.length;
  return Math.max(
    0,
    Math.min(
      ETAPES_ANALYSE.length,
      Math.floor((maintenant - a.creeLeMs) / DUREE_ETAPE_SIMULEE_MS),
    ),
  );
}

function etat(a: AnalyseStockee, maintenant: number): EtatAnalyse {
  return etapesTerminees(a, maintenant) >= ETAPES_ANALYSE.length
    ? "terminee"
    : "en_cours";
}

function versAnalyse(a: AnalyseStockee): Analyse {
  return {
    id: a.id,
    titre: a.titre,
    sport: a.sport,
    date: a.date,
    debut: a.debut,
    fin: a.fin,
    duree: a.fin - a.debut,
    etat: etat(a, Date.now()),
    nomFichier: a.nomFichier,
    graineMiniature: a.graineMiniature,
  };
}

function trouver(id: string): AnalyseStockee {
  const a =
    analysesCreees().find((x) => x.id === id) ??
    CATALOGUE.find((x) => x.id === id);
  if (!a)
    throw new ErreurApi(404, "Analyse introuvable.", "analyse_introuvable");
  return a;
}

/** Analyses créées (les plus récentes d'abord), puis celles du catalogue. */
export function analysesSimulees(): Analyse[] {
  return [...analysesCreees().slice().reverse(), ...CATALOGUE].map(versAnalyse);
}

export function analyseSimulee(id: string): Analyse {
  return versAnalyse(trouver(id));
}

export function analyseParDefautSimulee(sport: Sport): Analyse {
  return analyseSimulee(ANALYSE_PAR_DEFAUT[sport]);
}

export function creerAnalyseSimulee(demande: DemandeAnalyse): Analyse {
  const titre = demande.titre.trim();
  if (!titre)
    throw new ErreurApi(
      422,
      "Le titre de l'analyse est obligatoire.",
      "validation",
    );
  if (!(demande.debut >= 0) || !(demande.fin > demande.debut)) {
    throw new ErreurApi(
      422,
      "Le début doit être antérieur à la fin.",
      "validation",
    );
  }
  const creees = analysesCreees();
  const rang = CATALOGUE.length + creees.length + 1;
  const nouvelle: AnalyseStockee = {
    id: `a${rang}`,
    titre,
    sport: demande.sport,
    date: dateIsoLocale(new Date()),
    debut: demande.debut,
    fin: demande.fin,
    graineMiniature: rang,
    nomFichier: demande.fichier?.name ?? demande.nomFichier,
    creeLeMs: Date.now(),
  };
  ecrireListe(CLE_ANALYSES_CREEES, [...creees, nouvelle]);
  return versAnalyse(nouvelle);
}

export function progressionSimulee(id: string): Progression {
  const a = trouver(id);
  const maintenant = Date.now();
  return {
    analyseId: a.id,
    etat: etat(a, maintenant),
    etapesTerminees: etapesTerminees(a, maintenant),
    totalEtapes: ETAPES_ANALYSE.length,
    etapes: ETAPES_ANALYSE,
    messageErreur: null,
  };
}
