import {
  journalSimule,
  participantsSimules,
  segmentSimule,
  statistiquesJoueurSimulees,
  statistiquesSimulees,
  trajectoireSimulee,
} from "./conversion";
import type {
  JournalEvenements,
  Participants,
  SegmentTracking,
  Statistiques,
  StatistiquesJoueur,
  Trajectoire,
} from "../types";

import { simuler } from "../client";
import {
  analyseParDefautSimulee,
  analyseSimulee,
  analysesSimulees,
} from "./catalogue";
import type { Analyse, DemandeExport, Export, Sport } from "../types";
import { creerExportSimule, exportSimule, exportsSimules } from "./exports";

export function listerExports(): Promise<Export[]> {
  return simuler(() => exportsSimules(), "listerExports");
}

export function creerExport(demande: DemandeExport): Promise<Export> {
  return simuler(() => creerExportSimule(demande), "creerExport");
}

export function lireExport(id: string): Promise<Export> {
  return simuler(() => exportSimule(id), "lireExport");
}

/** Toutes les analyses, les plus récentes d'abord. */
export async function listerAnalyses(): Promise<Analyse[]> {
  return simuler(() => analysesSimulees(), "listerAnalyses");
}

/** Une analyse ; rejette avec ErreurApi 404 si l'identifiant est inconnu. */
export async function lireAnalyse(id: string): Promise<Analyse> {
  return simuler(() => analyseSimulee(id), "lireAnalyse");
}

/**
 * Analyse ouverte quand l'URL ne précise pas `?analyse=` : en simulation, le
 * jeu de démonstration du sport (comme la maquette).
 */
export async function lireAnalyseParDefaut(sport: Sport): Promise<Analyse> {
  return simuler(() => analyseParDefautSimulee(sport), "lireAnalyseParDefaut");
}

/** Équipes et joueurs suivis d'une analyse. */
export async function lireParticipants(
  analyseId: string,
): Promise<Participants> {
  return simuler(() => participantsSimules(analyseId), "lireParticipants");
}

/** Événements détectés (fil rouge, repères de la timeline, score à un instant). */
export async function lireEvenements(
  analyseId: string,
): Promise<JournalEvenements> {
  return simuler(() => journalSimule(analyseId), "lireEvenements");
}

/**
 * Positions des joueurs et du ballon entre `debut` et `fin` (secondes dans
 * l'extrait, fenêtre de 60 s au plus), échantillonnées à 10 images par
 * seconde. L'écran interpole avec interpolerTracking() (src/lib/tracking.ts).
 */
export async function lireSegmentTracking(
  analyseId: string,
  debut: number,
  fin: number,
): Promise<SegmentTracking> {
  return simuler(
    () => segmentSimule(analyseId, debut, fin),
    "lireSegmentTracking",
  );
}

/** Statistiques générales d'une analyse. */
export async function lireStatistiques(
  analyseId: string,
): Promise<Statistiques> {
  return simuler(() => statistiquesSimulees(analyseId), "lireStatistiques");
}

/** Statistiques d'un joueur, dont sa carte de chaleur. */
export async function lireStatistiquesJoueur(
  analyseId: string,
  joueurId: string,
): Promise<StatistiquesJoueur> {
  return simuler(
    () => statistiquesJoueurSimulees(analyseId, joueurId),
    "lireStatistiquesJoueur",
  );
}

/** Trajectoire d'un joueur entre `debut` et `fin` (secondes dans l'extrait). */
export async function lireTrajectoire(
  analyseId: string,
  joueurId: string,
  debut: number,
  fin: number,
): Promise<Trajectoire> {
  return simuler(
    () => trajectoireSimulee(analyseId, joueurId, debut, fin),
    "lireTrajectoire",
  );
}
