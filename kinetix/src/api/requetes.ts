/* Hooks TanStack Query : seul point d'accès des écrans aux données.
   Les clés de requête sont centralisées dans `cles`. */

import { useModeDemo } from "../lib/parametresUrl";
import * as demo from "./simulation/lecture";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  creerAnalyse,
  lireAnalyse,
  lireAnalyseParDefaut,
  lireProgression,
  listerAnalyses,
} from "./analyses";
import { creerExport, lireExport, listerExports } from "./exports";
import {
  lireStatistiques,
  lireStatistiquesJoueur,
  lireTrajectoire,
} from "./statistiques";
import {
  lireEvenements,
  lireParticipants,
  lireSegmentTracking,
} from "./tracking";
import type {
  Analyse,
  DemandeAnalyse,
  DemandeExport,
  Export,
  Progression,
  Sport,
} from "./types";

export { ErreurApi, estErreurApi } from "./client";

/** Intervalle de consultation de la progression d'une analyse ou d'un export (ms). */
export const INTERVALLE_SUIVI_MS = 500;

export const cles = {
  analyses: ["analyses"] as const,
  analyse: (id: string) => ["analyses", id] as const,
  analyseParDefaut: (sport: Sport) =>
    ["analyses", "par-defaut", sport] as const,
  progression: (id: string) => ["analyses", id, "progression"] as const,
  participants: (id: string) => ["analyses", id, "participants"] as const,
  evenements: (id: string) => ["analyses", id, "evenements"] as const,
  segmentTracking: (id: string, debut: number, fin: number) =>
    ["analyses", id, "tracking", debut, fin] as const,
  statistiques: (id: string) => ["analyses", id, "statistiques"] as const,
  statistiquesJoueur: (id: string, joueurId: string) =>
    ["analyses", id, "joueurs", joueurId, "statistiques"] as const,
  trajectoire: (id: string, joueurId: string, debut: number, fin: number) =>
    ["analyses", id, "joueurs", joueurId, "trajectoire", debut, fin] as const,
  exports: ["exports"] as const,
  export: (id: string) => ["exports", id] as const,
};

/** Les données d'une analyse terminée ne changent plus : pas de rechargement automatique. */
const FIGE = { staleTime: Infinity } as const;

/* ---- Analyses ------------------------------------------------------------ */

const api = {
  creerExport,
  lireExport,
  listerExports,
  listerAnalyses,
  lireAnalyse,
  lireAnalyseParDefaut,
  lireParticipants,
  lireEvenements,
  lireSegmentTracking,
  lireStatistiques,
  lireStatistiquesJoueur,
  lireTrajectoire,
};

function useLecture() {
  const simulation = useModeDemo();
  return {
    source: simulation ? demo : api,
    cle: (cle: readonly unknown[]) => (simulation ? ["demo", ...cle] : cle),
  };
}

export function useAnalyses() {
  const { source, cle } = useLecture();
  return useQuery({
    queryKey: cle(cles.analyses),
    queryFn: source.listerAnalyses,
  });
}

/** Analyse par identifiant ; inactive tant que `id` est vide. */
export function useAnalyse(id: string | null | undefined) {
  const { source, cle } = useLecture();
  return useQuery({
    queryKey: cle(cles.analyse(id ?? "")),
    queryFn: () => source.lireAnalyse(id ?? ""),
    enabled: Boolean(id),
  });
}

/**
 * Analyse à afficher : celle de `?analyse=<id>` si l'identifiant est fourni,
 * sinon l'analyse par défaut du sport (comportement de la maquette).
 */
export function useAnalyseOuDefaut(
  id: string | null | undefined,
  sport: Sport,
) {
  const { source, cle } = useLecture();
  return useQuery<Analyse>({
    queryKey: cle(id ? cles.analyse(id) : cles.analyseParDefaut(sport)),
    queryFn: () =>
      id ? source.lireAnalyse(id) : source.lireAnalyseParDefaut(sport),
  });
}

/**
 * Progression d'une analyse, consultée toutes les `intervalleMs` tant
 * qu'elle n'est ni terminée ni en erreur.
 */
export function useProgression(
  id: string | null | undefined,
  intervalleMs = INTERVALLE_SUIVI_MS,
) {
  return useQuery<Progression>({
    queryKey: cles.progression(id ?? ""),
    queryFn: () => lireProgression(id ?? ""),
    enabled: Boolean(id),
    refetchInterval: (query) => {
      if (query.state.status === "error") return false;
      const etat = query.state.data?.etat;
      return etat === "terminee" || etat === "erreur" ? false : intervalleMs;
    },
  });
}

export function useCreerAnalyse() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (demande: DemandeAnalyse) => creerAnalyse(demande),
    onSuccess: (analyse) => {
      client.setQueryData(["demo", ...cles.analyse(analyse.id)], analyse);
      void client.invalidateQueries({
        queryKey: ["demo", ...cles.analyses],
        exact: true,
      });
    },
  });
}

/* ---- Tracking ------------------------------------------------------------ */

export function useParticipants(analyseId: string | null | undefined) {
  const { source, cle } = useLecture();
  return useQuery({
    queryKey: cle(cles.participants(analyseId ?? "")),
    queryFn: () => source.lireParticipants(analyseId ?? ""),
    enabled: Boolean(analyseId),
    ...FIGE,
  });
}

export function useEvenements(analyseId: string | null | undefined) {
  const { source, cle } = useLecture();
  return useQuery({
    queryKey: cle(cles.evenements(analyseId ?? "")),
    queryFn: () => source.lireEvenements(analyseId ?? ""),
    enabled: Boolean(analyseId),
    ...FIGE,
  });
}

/**
 * Segment de tracking [debut, fin] (secondes dans l'extrait). Utiliser
 * fenetreTracking() de src/lib/tracking.ts pour des fenêtres alignées, donc
 * partagées par le cache. Garde le segment précédent affiché pendant le
 * chargement du suivant.
 */
export function useSegmentTracking(
  analyseId: string | null | undefined,
  debut: number,
  fin: number,
  actif = true,
) {
  const { source, cle } = useLecture();
  return useQuery({
    queryKey: cle(cles.segmentTracking(analyseId ?? "", debut, fin)),
    queryFn: () => source.lireSegmentTracking(analyseId ?? "", debut, fin),
    enabled: Boolean(analyseId) && actif && fin > debut,
    placeholderData: keepPreviousData,
    ...FIGE,
  });
}

/* ---- Statistiques -------------------------------------------------------- */

export function useStatistiques(analyseId: string | null | undefined) {
  const { source, cle } = useLecture();
  return useQuery({
    queryKey: cle(cles.statistiques(analyseId ?? "")),
    queryFn: () => source.lireStatistiques(analyseId ?? ""),
    enabled: Boolean(analyseId),
    ...FIGE,
  });
}

export function useStatistiquesJoueur(
  analyseId: string | null | undefined,
  joueurId: string | null | undefined,
) {
  const { source, cle } = useLecture();
  return useQuery({
    queryKey: cle(cles.statistiquesJoueur(analyseId ?? "", joueurId ?? "")),
    queryFn: () =>
      source.lireStatistiquesJoueur(analyseId ?? "", joueurId ?? ""),
    enabled: Boolean(analyseId) && Boolean(joueurId),
    ...FIGE,
  });
}

/** Trajectoire d'un joueur ; `actif` à false tant que l'intervalle saisi est invalide. */
export function useTrajectoire(
  analyseId: string | null | undefined,
  joueurId: string | null | undefined,
  debut: number,
  fin: number,
  actif = true,
) {
  const { source, cle } = useLecture();
  return useQuery({
    queryKey: cle(
      cles.trajectoire(analyseId ?? "", joueurId ?? "", debut, fin),
    ),
    queryFn: () =>
      source.lireTrajectoire(analyseId ?? "", joueurId ?? "", debut, fin),
    enabled: Boolean(analyseId) && Boolean(joueurId) && actif,
    placeholderData: keepPreviousData,
    ...FIGE,
  });
}

/* ---- Exports --------------------------------------------------------------- */

export function useExports() {
  const { source, cle } = useLecture();
  return useQuery({
    queryKey: cle(cles.exports),
    queryFn: source.listerExports,
    retry: false,
  });
}

/** Export suivi toutes les `intervalleMs` tant qu'il est en cours. */
export function useExport(
  id: string | null | undefined,
  intervalleMs = INTERVALLE_SUIVI_MS,
) {
  const { source, cle } = useLecture();
  return useQuery<Export>({
    queryKey: cle(cles.export(id ?? "")),
    queryFn: () => source.lireExport(id ?? ""),
    enabled: ({ state }) =>
      Boolean(id) && (!state.data || state.data.etat === "en_cours"),
    retry: false,
    refetchInterval: (query) => {
      if (query.state.status === "error") return false;
      const etat = query.state.data?.etat;
      return etat === undefined || etat === "en_cours" ? intervalleMs : false;
    },
  });
}

export function useCreerExport() {
  const client = useQueryClient();
  const { source, cle } = useLecture();
  return useMutation({
    mutationFn: (demande: DemandeExport) => source.creerExport(demande),
    onSuccess: (exp) => {
      client.setQueryData(cle(cles.export(exp.id)), exp);
      void client.invalidateQueries({
        queryKey: cle(cles.exports),
        exact: true,
      });
    },
  });
}
