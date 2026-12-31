import { requete } from "./client";
import type { JournalEvenements, Participants, SegmentTracking } from "./types";

export function lireParticipants(id: string): Promise<Participants> {
  return requete(`/analyses/${encodeURIComponent(id)}/participants`);
}

export function lireEvenements(id: string): Promise<JournalEvenements> {
  return requete(`/analyses/${encodeURIComponent(id)}/evenements`);
}

export function lireSegmentTracking(
  id: string,
  debut: number,
  fin: number,
): Promise<SegmentTracking> {
  return requete(`/analyses/${encodeURIComponent(id)}/tracking`, {
    parametres: { debut, fin },
  });
}
