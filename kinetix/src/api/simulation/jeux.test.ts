/* Fidélité du portage de demo-data.js : les valeurs de référence de
   reference-maquette.json ont été produites en exécutant le fichier de la
   maquette avec Node (voir l'en-tête de docs/api.md, « Simulation »). */

import { describe, expect, it } from "vitest";
import { ORDRE_SPORTS } from "../../lib/sports";
import { jeuDemo } from "./jeux";
import { ball, jumpZ, position } from "./modele";
import { hash } from "./outils";
import { tableauA, scoreA } from "../../lib/tracking";
import reference from "./reference-maquette.json";

const f6 = (v: number | undefined | null) =>
  v == null ? "" : Number(v).toFixed(6);
const r9 = (v: number) => Math.round(v * 1e9) / 1e9;
/** Arrondi à 1e-9 de tous les nombres d'une structure (comme le script de référence). */
function arrondir(v: unknown): unknown {
  return JSON.parse(
    JSON.stringify(v, (_k, x: unknown) => (typeof x === "number" ? r9(x) : x)),
  );
}

describe.each(ORDRE_SPORTS)("jeu de démonstration %s", (sport) => {
  const ref = reference.sports[sport];
  const ds = jeuDemo(sport);

  it("a le même score, les mêmes événements et les mêmes compteurs", () => {
    // currentSet : ajouté au jeu de démo (volley, tennis) pour le champ
    // setEnCours du contrat ; absent de la maquette, qui ne le donnait pas.
    const { currentSet: _setEnCours, ...score } =
      ds.score as typeof ds.score & {
        currentSet?: number | null;
      };
    expect(score).toEqual(ref.score);
    expect(ds.events.length).toBe(ref.nombreEvenements);
    expect(ds.ballKeys.length).toBe(ref.nombreClesBallon);
    expect(ds.jumpList.length).toBe(ref.nombreSauts);
    expect(ds.eventTypes.map((t) => [t.key, t.count])).toEqual(
      ref.typesEvenements,
    );
    const evenements = ds.events
      .map((e) =>
        [
          f6(e.t),
          e.type,
          e.team,
          e.player,
          e.label,
          e.code,
          e.score || "",
          e.board || "",
          e.major,
        ].join("|"),
      )
      .join("\n");
    expect(hash(evenements)).toBe(ref.empreinteEvenements);
    const cles = ds.ballKeys
      .map((k) =>
        [
          f6(k.t),
          k.player || "",
          f6(k.x),
          f6(k.y),
          f6(k.flight),
          f6(k.arc),
        ].join("|"),
      )
      .join("\n");
    expect(hash(cles)).toBe(ref.empreinteClesBallon);
    const sauts = ds.players
      .map((p) => p.id + ":" + ds.jumps[p.id].map((j) => f6(j.t)).join(","))
      .join("\n");
    expect(hash(sauts)).toBe(ref.empreinteSauts);
  });

  it("a les mêmes statistiques d'équipe et données physiques", () => {
    expect(arrondir(ds.stats)).toEqual(ref.stats);
    expect(arrondir(ds.phys)).toEqual(ref.phys);
    if ("rallyStats" in ds)
      expect(arrondir(ds.rallyStats)).toEqual(ref.rallyStats);
    else expect(ref.rallyStats).toBeNull();
  });

  it("place joueurs et ballon aux mêmes positions", () => {
    const evenementsScore = ds.scoreEvents.map((e) => ({
      t: e.t,
      tableau: e.board ?? null,
      score: e.score ?? null,
    }));
    for (const instant of ref.positions) {
      const joueurs = ds.players.map((p) => [
        ...position(ds, p, instant.t).map(r9),
        r9(jumpZ(ds, p, instant.t)),
      ]);
      expect(joueurs).toEqual(instant.joueurs);
      const b = ball(ds, instant.t);
      expect([r9(b.x), r9(b.y), r9(b.z)]).toEqual(instant.ballon);
      // boardAt / scoreAt de la maquette, via les outils de src/lib/tracking.ts
      const liste = evenementsScore as unknown as Parameters<
        typeof tableauA
      >[0];
      expect(tableauA(liste, ds.board0, instant.t)).toBe(instant.tableau);
      expect(scoreA(liste, instant.t)).toBe(instant.score);
    }
    const p = ds.byId[ref.saut.joueur];
    expect(r9(jumpZ(ds, p, ref.saut.t))).toBe(ref.saut.z);
  });
});

it("indique le set en cours (volley : 4e set, tennis : 2e set)", () => {
  expect(jeuDemo("volley").score).toMatchObject({ currentSet: 3 });
  expect(jeuDemo("tennis").score).toMatchObject({ currentSet: 1 });
});
