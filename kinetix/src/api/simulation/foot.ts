/* FOOTBALL - R1, FC Croix-Rousse 2 - 1 AS Saint-Priest.
   Portage à l'identique de buildFoot() (demo-data.js). */

import type { Equipe } from "../types";
import {
  addPlayers,
  fillKeys,
  finalize,
  make,
  other,
  P,
  position,
  team,
  type JeuBase,
  type JoueurDemo,
} from "./modele";
import { between, pickW, rng } from "./outils";

export interface StatsEquipeFootDemo {
  goals: number;
  shots: number;
  onTarget: number;
  blocked: number;
  keyPasses: number;
  recoveries: number;
  boxEntries: number;
  recThirds: [number, number, number];
  passes: number;
  passesOk: number;
  possession: number;
  zones: [number, number, number];
}

export interface JeuFoot extends JeuBase {
  sport: "foot";
  stats: Record<Equipe, StatsEquipeFootDemo>;
  score: { a: number; b: number; text: string; detail: string };
}

export function buildFoot(): JeuFoot {
  const r = rng(9001);
  const ds = make("foot", {
    title: "R1 – FC Croix-Rousse vs AS Saint-Priest",
    date: "8 nov. 2026",
    dateISO: "2026-11-08",
    duration: 5692,
    teams: {
      a: { name: "FC Croix-Rousse", short: "FCC" },
      b: { name: "AS Saint-Priest", short: "ASP" },
    },
    board0: "FCC 0 – 0 ASP",
    eventTypes: [
      { key: "but", label: "Buts", code: "BUT" },
      { key: "tir", label: "Tirs", code: "TIR" },
      { key: "passe", label: "Passes clés", code: "PAS" },
      { key: "recup", label: "Récupérations", code: "REC" },
      { key: "surface", label: "Entrées dans la surface", code: "SUR" },
    ],
  });
  const G = { pas: 0.2, rec: 0.3, sur: 0, tir: 0 };
  const D = { pas: 0.6, rec: 2, sur: 0.15, tir: 0.15 };
  const M = { pas: 2, rec: 1.4, sur: 0.7, tir: 0.6 };
  const F = { pas: 0.8, rec: 0.4, sur: 2, tir: 2 };
  addPlayers(ds, [
    P("J1", 1, "Maxime Perrin", "Gardien", "a", [16, 45], G, 0.25),
    P("J2", 2, "Hugo Bertrand", "Latéral droit", "a", [36, 72], D),
    P("J3", 3, "Lucas Vidal", "Latéral gauche", "a", [36, 18], D),
    P("J4", 4, "Bilal Aït-Ali", "Défenseur central", "a", [32, 54], D),
    P("J5", 5, "Romain Caron", "Défenseur central", "a", [32, 36], D),
    P("J6", 6, "Kylian Faure", "Milieu défensif", "a", [52, 45], M),
    P("J8", 8, "Nathan Roux", "Milieu", "a", [62, 30], M),
    P("J10", 10, "Rayan Chérif", "Milieu offensif", "a", [72, 54], M),
    P("J7", 7, "Yann Colin", "Ailier droit", "a", [82, 72], F),
    P("J11", 11, "Ismaël Bouzid", "Ailier gauche", "a", [82, 18], F),
    P("J9", 9, "Ilyes Mansouri", "Avant-centre", "a", [92, 45], F),
    P("J12", 1, "Thomas Garnier", "Gardien", "b", [144, 45], G, 0.25),
    P("J13", 2, "Florian Blanc", "Latéral droit", "b", [124, 18], D),
    P("J14", 3, "Jordan Petit", "Latéral gauche", "b", [124, 72], D),
    P("J15", 4, "Mehdi Saïdi", "Défenseur central", "b", [128, 36], D),
    P("J16", 5, "Kevin Moulin", "Défenseur central", "b", [128, 54], D),
    P("J17", 6, "Arthur Lambert", "Milieu défensif", "b", [108, 45], M),
    P("J18", 8, "Sami Benarfa", "Milieu", "b", [98, 60], M),
    P("J19", 10, "Dylan Mercier", "Milieu offensif", "b", [88, 36], M),
    P("J20", 7, "Loïc Fabre", "Ailier droit", "b", [78, 18], F),
    P("J21", 11, "Bryan Lopes", "Ailier gauche", "b", [78, 72], F),
    P("J22", 9, "Sofiane Kaci", "Avant-centre", "b", [68, 45], F),
  ]);
  const roster = { a: team(ds, "a"), b: team(ds, "b") };
  const gk: Record<Equipe, JoueurDemo> = { a: ds.byId.J1, b: ds.byId.J12 };
  const ev = ds.events;
  const keys = ds.ballKeys;
  const jumps = ds.jumpList;
  const Dur = ds.duration;
  const goals: Array<{
    f: number;
    team: Equipe;
    scorer: string;
    assist: string;
  }> = [
    { f: 0.24, team: "a", scorer: "J9", assist: "J10" },
    { f: 0.58, team: "b", scorer: "J22", assist: "J19" },
    { f: 0.79, team: "a", scorer: "J10", assist: "J7" },
  ];
  const score = { a: 0, b: 0 };
  const goalX = (tm: Equipe) => (tm === "a" ? 153 : 7);
  const boxX = (tm: Equipe) =>
    tm === "a" ? between(r, 128, 146) : between(r, 14, 32);

  let t = 40;
  let gi = 0;
  while (t < Dur - 60) {
    if (gi < goals.length && t >= goals[gi].f * Dur) {
      const g = goals[gi++];
      ev.push({
        t: t - 7,
        type: "passe",
        team: g.team,
        player: g.assist,
        label: "Passe clé — " + g.assist + " pour " + g.scorer,
      });
      keys.push({ t: t - 7, player: g.assist, flight: 0.8, arc: 0.3 });
      ev.push({
        t: t - 4,
        type: "surface",
        team: g.team,
        player: g.scorer,
        label: "Entrée dans la surface — " + g.scorer,
        x: boxX(g.team),
        y: between(r, 32, 58),
      });
      keys.push({ t: t - 4, player: g.scorer, flight: 1.4, arc: 0.4 });
      score[g.team]++;
      ev.push({
        t,
        type: "but",
        team: g.team,
        player: g.scorer,
        label: "But — " + g.scorer + " (passe de " + g.assist + ")",
        x: boxX(g.team),
        y: between(r, 34, 56),
        onTarget: true,
        score: score.a + " – " + score.b,
        board: "FCC " + score.a + " – " + score.b + " ASP",
      });
      keys.push({ t, player: g.scorer, flight: 0.6, arc: 0.2 });
      keys.push({
        t: t + 0.9,
        x: goalX(g.team),
        y: between(r, 41, 49),
        flight: 0.9,
        arc: 0.4,
      });
      keys.push({ t: t + 45, x: 80, y: 45, flight: 1.5, arc: 0.3 });
      keys.push({
        t: t + 48,
        player: other(g.team) === "a" ? "J9" : "J22",
        flight: 0.5,
        arc: 0,
      });
      t += 70;
      continue;
    }
    const side: Equipe = r() < 0.58 ? "a" : "b";
    const opp = other(side);
    const roll = r();
    const type =
      roll < 0.34
        ? "passe"
        : roll < 0.64
          ? "recup"
          : roll < 0.84
            ? "surface"
            : "tir";
    let actor: JoueurDemo;
    if (type === "passe") {
      actor = pickW(r, roster[side], "pas");
      const passer = actor;
      const recv = pickW(
        r,
        roster[side].filter((p) => p !== passer),
        "sur",
      );
      ev.push({
        t,
        type: "passe",
        team: side,
        player: actor.id,
        label: "Passe clé — " + actor.id + " pour " + recv.id,
      });
      keys.push({ t, player: actor.id, flight: 0.8, arc: 0.3 });
      keys.push({ t: t + 1.4, player: recv.id, flight: 1.4, arc: 0.4 });
    } else if (type === "recup") {
      actor = pickW(r, roster[side], "rec");
      ev.push({
        t,
        type: "recup",
        team: side,
        player: actor.id,
        label: "Récupération — " + actor.id,
        x: position(ds, actor, t)[0],
      });
      keys.push({ t, player: actor.id, flight: 0.7, arc: 0.2 });
      if (r() < 0.3) jumps.push({ t, player: actor.id });
    } else if (type === "surface") {
      actor = pickW(r, roster[side], "sur");
      ev.push({
        t,
        type: "surface",
        team: side,
        player: actor.id,
        label: "Entrée dans la surface — " + actor.id,
        x: boxX(side),
        y: between(r, 28, 62),
      });
      keys.push({ t, player: actor.id, flight: 1.0, arc: 0.3 });
    } else {
      actor = pickW(r, roster[side], "tir");
      const o = r();
      const outcome =
        o < 0.42
          ? "cadré (arrêt du gardien)"
          : o < 0.82
            ? "non cadré"
            : "contré";
      /* Ordre d'évaluation de la maquette : x (boxX puis r()) avant y */
      const x = boxX(side) + (r() < 0.4 ? (side === "a" ? -14 : 14) : 0);
      const y = between(r, 24, 66);
      ev.push({
        t,
        type: "tir",
        team: side,
        player: actor.id,
        label: "Tir " + outcome + " — " + actor.id,
        onTarget: o < 0.42,
        blocked: o >= 0.82,
        x,
        y,
      });
      keys.push({ t, player: actor.id, flight: 0.8, arc: 0.3 });
      keys.push({
        t: t + 0.9,
        x: goalX(side),
        y: between(r, 36, 54),
        flight: 0.9,
        arc: 0.5,
      });
      keys.push({ t: t + 4, player: gk[opp].id, flight: 1.0, arc: 0.3 });
      if (r() < 0.25) jumps.push({ t, player: actor.id });
    }
    t += between(r, 22, 58);
  }
  fillKeys(ds, r);
  finalize(ds);

  function equipe(tm: Equipe): StatsEquipeFootDemo {
    const mine = ds.events.filter((e) => e.team === tm);
    const count = (fn: (e: (typeof mine)[number]) => boolean) =>
      mine.filter(fn).length;
    /* Récupérations par tiers (dans le sens d'attaque de l'équipe) */
    const thirds: [number, number, number] = [0, 0, 0];
    mine
      .filter((e) => e.type === "recup")
      .forEach((e) => {
        const ex = e.x ?? 0;
        const x = tm === "a" ? ex : 160 - ex;
        thirds[x < 56 ? 0 : x < 104 ? 1 : 2]++;
      });
    return {
      goals: count((e) => e.type === "but"),
      shots: count((e) => e.type === "tir" || e.type === "but"),
      onTarget: count(
        (e) => (e.type === "tir" && e.onTarget === true) || e.type === "but",
      ),
      blocked: count((e) => e.type === "tir" && e.blocked === true),
      keyPasses: count((e) => e.type === "passe"),
      recoveries: count((e) => e.type === "recup"),
      boxEntries: count((e) => e.type === "surface"),
      recThirds: thirds,
      passes: 0,
      passesOk: 0,
      possession: 0,
      zones: [0, 0, 0],
    };
  }
  const S = { a: equipe("a"), b: equipe("b") };
  S.a.passes = 412;
  S.a.passesOk = 0.84;
  S.a.possession = 58;
  S.a.zones = [21, 47, 32];
  S.b.passes = 318;
  S.b.passesOk = 0.77;
  S.b.possession = 42;
  S.b.zones = [30, 46, 24];
  return {
    ...ds,
    sport: "foot",
    stats: S,
    score: { a: 2, b: 1, text: "2 – 1", detail: "Fin du match" },
  };
}
