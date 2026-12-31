import { afterEach, expect, it, vi } from "vitest";
import { lireAnalyse, lireAnalyseParDefaut, listerAnalyses } from "./analyses";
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

afterEach(() => vi.unstubAllGlobals());

it("adresse les neuf lectures à l'API et encode les identifiants", async () => {
  const appels: string[] = [];
  vi.stubGlobal("fetch", async (url: URL, options: RequestInit) => {
    expect(options.method).toBe("GET");
    appels.push(url.pathname + url.search);
    return Response.json([{ id: "test" }]);
  });
  await listerAnalyses();
  await lireAnalyse("extrait 1");
  expect(await lireAnalyseParDefaut("foot")).toEqual({ id: "test" });
  await lireParticipants("extrait 1");
  await lireEvenements("extrait 1");
  await lireSegmentTracking("extrait 1", 30, 59.5);
  await lireStatistiques("extrait 1");
  await lireStatistiquesJoueur("extrait 1", "player 7");
  await lireTrajectoire("extrait 1", "player 7", 4, 14);
  expect(appels).toEqual([
    "/api/analyses",
    "/api/analyses/extrait%201",
    "/api/analyses?sport=foot&etat=terminee&limite=1",
    "/api/analyses/extrait%201/participants",
    "/api/analyses/extrait%201/evenements",
    "/api/analyses/extrait%201/tracking?debut=30&fin=59.5",
    "/api/analyses/extrait%201/statistiques",
    "/api/analyses/extrait%201/joueurs/player%207/statistiques",
    "/api/analyses/extrait%201/joueurs/player%207/trajectoire?debut=4&fin=14",
  ]);
});

it("ne substitue pas la démo si le catalogue est vide ou le service indisponible", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(
        Response.json({ detail: "Segment invalide" }, { status: 422 }),
      )
      .mockRejectedValueOnce(new TypeError("fetch")),
  );
  await expect(lireAnalyseParDefaut("foot")).rejects.toMatchObject({
    statut: 404,
  });
  await expect(lireSegmentTracking("a2", 0, 61)).rejects.toMatchObject({
    statut: 422,
    message: "Segment invalide",
  });
  await expect(lireAnalyse("a2")).rejects.toMatchObject({
    statut: 0,
    code: "reseau",
  });
});
