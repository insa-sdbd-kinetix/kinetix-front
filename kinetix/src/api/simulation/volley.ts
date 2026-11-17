/* VOLLEY - N3 féminine, Villeurbanne 2 sets à 1 Chambéry (4e set en cours).
   Portage à l'identique de buildVolley() (demo-data.js). */

import { POSTES_ATTAQUE, type Equipe, type PosteAttaque } from "../types";
import {
  addPlayers,
  finalize,
  make,
  other,
  P,
  stretchGaps,
  team,
  type JeuBase,
  type JoueurDemo,
} from "./modele";
import { between, pickW, rng, shuffle } from "./outils";

export interface EchangeVolleyDemo {
  t: number;
  ri: number;
  dur: number;
  set: number;
}

export interface StatsEquipeVolleyDemo {
  serves: number;
  aces: number;
  serveErrors: number;
  receptions: number;
  attacks: number;
  kills: number;
  attackErrors: number;
  passes: number;
  points: number;
  byPoste: Record<PosteAttaque, { n: number; kills: number }>;
  recPositive: number;
}

export interface JeuVolley extends JeuBase {
  sport: "volley";
  stats: Record<Equipe, StatsEquipeVolleyDemo>;
  rallies: EchangeVolleyDemo[];
  rallyStats: { count: number; avg: number; longest: EchangeVolleyDemo };
  score: {
    a: number;
    b: number;
    text: string;
    sets: Array<[number, number]>;
    /** Indice du set en cours dans `sets`, null si le match est terminé. */
    currentSet: number | null;
    detail: string;
  };
}

export function buildVolley(): JeuVolley {
  const r = rng(4242);
  const ds = make("volley", {
    title: "N3 féminine – Villeurbanne vs Chambéry",
    date: "1 nov. 2026",
    dateISO: "2026-11-01",
    duration: 6485,
    teams: {
      a: { name: "Villeurbanne", short: "VIL" },
      b: { name: "Chambéry", short: "CHA" },
    },
    board0: "VIL 0 – 0 CHA   0-0",
    eventTypes: [
      { key: "point", label: "Points", code: "PT" },
      { key: "service", label: "Services", code: "SER" },
      { key: "reception", label: "Réceptions", code: "RÉC" },
      { key: "attaque", label: "Attaques", code: "ATT" },
    ],
  });
  const SET = { srv: 1, rec: 0.2, att: 0.4, blk: 0.6 };
  const R4 = { srv: 1, rec: 3, att: 3, blk: 1 };
  const MB = { srv: 1, rec: 0.3, att: 2, blk: 3 };
  const OPP = { srv: 1, rec: 0.4, att: 3.5, blk: 1.5 };
  const LIB = { srv: 0, rec: 4, att: 0, blk: 0 };
  addPlayers(ds, [
    P("J2", 2, "Camille Dubois", "Passeuse", "a", [52, 62], SET),
    P("J5", 5, "Inès Moreau", "Réceptionneuse-attaquante", "a", [46, 28], R4),
    P("J7", 7, "Manon Petit", "Centrale", "a", [72, 45], MB),
    P("J9", 9, "Sarah Bernard", "Pointue", "a", [72, 64], OPP),
    P(
      "J11",
      11,
      "Chloé Laurent",
      "Réceptionneuse-attaquante",
      "a",
      [72, 26],
      R4,
    ),
    P("J14", 14, "Jade Simon", "Libéro", "a", [44, 45], LIB),
    P("J1", 1, "Emma Rousseau", "Passeuse", "b", [108, 28], SET),
    P(
      "J4",
      4,
      "Lina Fournier",
      "Réceptionneuse-attaquante",
      "b",
      [114, 62],
      R4,
    ),
    P("J6", 6, "Zoé Girard", "Centrale", "b", [88, 45], MB),
    P("J10", 10, "Louise Bonnet", "Pointue", "b", [88, 26], OPP),
    P(
      "J12",
      12,
      "Clara Dupont",
      "Réceptionneuse-attaquante",
      "b",
      [88, 64],
      R4,
    ),
    P("J17", 17, "Anaïs Muller", "Libéro", "b", [116, 45], LIB),
  ]);
  const roster = { a: team(ds, "a"), b: team(ds, "b") };
  const servers = {
    a: roster.a.filter((p) => p.role !== "Libéro"),
    b: roster.b.filter((p) => p.role !== "Libéro"),
  };
  const setter: Record<Equipe, JoueurDemo> = { a: ds.byId.J2, b: ds.byId.J1 };
  const short: Record<Equipe, string> = { a: "VIL", b: "CHA" };
  const POSTE_PAR_ROLE: Partial<Record<string, PosteAttaque>> = {
    Pointue: "Poste 2",
    Centrale: "Poste 3",
    "Réceptionneuse-attaquante": "Poste 4",
    Passeuse: "2e main",
  };
  function poste(p: JoueurDemo): PosteAttaque {
    if (
      (p.role === "Pointue" || p.role === "Réceptionneuse-attaquante") &&
      r() < 0.15
    )
      return "Arrière";
    return POSTE_PAR_ROLE[p.role] || "Poste 4";
  }
  const landX = (tm: Equipe) =>
    tm === "a" ? between(r, 36, 76) : between(r, 84, 124);

  const ev = ds.events;
  const keys = ds.ballKeys;
  const jumps = ds.jumpList;
  const rallies: EchangeVolleyDemo[] = [];
  const sets: Array<[number, number]> = [
    [25, 21],
    [23, 25],
    [25, 19],
    [18, 15],
  ];
  const setsWon = { a: 0, b: 0 };
  const rot = { a: 0, b: 0 };
  const passes = { a: 0, b: 0 };
  let t = 20;
  let ri = 0;

  sets.forEach((target, s) => {
    const complete = s < 3;
    const seq: Equipe[] = [];
    for (let i = 0; i < target[0]; i++) seq.push("a");
    for (let i = 0; i < target[1]; i++) seq.push("b");
    shuffle(r, seq);
    const winner: Equipe = target[0] > target[1] ? "a" : "b";
    if (complete) {
      const li = seq.lastIndexOf(winner);
      seq[li] = seq[seq.length - 1];
      seq[seq.length - 1] = winner;
    }
    const pts = { a: 0, b: 0 };
    let serveTeam: Equipe = s % 2 === 0 ? "a" : "b";

    seq.forEach((w) => {
      ri++;
      const t0 = t;
      let tt = t;
      const server =
        servers[serveTeam][rot[serveTeam] % servers[serveTeam].length];
      const recvTeam = other(serveTeam);
      const jumpServe = r() < 0.5;
      ev.push({
        t,
        ri,
        type: "service",
        team: serveTeam,
        player: server.id,
        label:
          "Service " + (jumpServe ? "smashé" : "flottant") + " — " + server.id,
      });
      keys.push({ t, ri, player: server.id, flight: 0.6, arc: 0.3 });
      if (jumpServe) jumps.push({ t, ri, player: server.id });

      let endLabel: string;
      let endPlayer: string;
      let endTeam: Equipe;
      let endCode: string | undefined;
      if (w === serveTeam && r() < 0.1) {
        tt += 1.3;
        endLabel = "Point " + short[w] + " — ace " + server.id;
        endPlayer = server.id;
        endTeam = serveTeam;
        endCode = "ACE";
      } else if (w !== serveTeam && r() < 0.14) {
        tt += 1.3;
        endLabel = "Point " + short[w] + " — faute de service " + server.id;
        endPlayer = server.id;
        endTeam = serveTeam;
      } else {
        tt += 1.3;
        const rec = pickW(r, roster[recvTeam], "rec");
        ev.push({
          t: tt,
          ri,
          type: "reception",
          team: recvTeam,
          player: rec.id,
          label: "Réception — " + rec.id,
        });
        keys.push({ t: tt, ri, player: rec.id, flight: 1.3, arc: 0.9 });
        const nAtt =
          1 + (r() < 0.4 ? 1 : 0) + (r() < 0.2 ? 1 : 0) + (r() < 0.08 ? 2 : 0);
        let attTeam = recvTeam;
        let att: JoueurDemo | null = null;
        for (let k = 0; k < nAtt; k++) {
          const st = setter[attTeam];
          tt += 1.2;
          keys.push({ t: tt, ri, player: st.id, flight: 1.2, arc: 0.6 });
          passes[attTeam]++;
          if (r() < 0.4) jumps.push({ t: tt, ri, player: st.id });
          att = pickW(r, roster[attTeam], "att");
          tt += 1.1;
          const last = k === nAtt - 1;
          const po = poste(att);
          ev.push({
            t: tt,
            ri,
            type: "attaque",
            team: attTeam,
            player: att.id,
            poste: po,
            label:
              "Attaque " +
              (po === "Arrière"
                ? "de l'arrière"
                : po === "2e main"
                  ? "en 2e main"
                  : "au " + po.toLowerCase()) +
              " — " +
              att.id,
            kill: last && attTeam === w,
            error: last && attTeam !== w,
          });
          keys.push({ t: tt, ri, player: att.id, flight: 1.1, arc: 0.8 });
          jumps.push({ t: tt, ri, player: att.id });
          if (r() < 0.5)
            jumps.push({
              t: tt + 0.15,
              ri,
              player: pickW(r, roster[other(attTeam)], "blk").id,
            });
          if (!last) {
            const dig = pickW(r, roster[other(attTeam)], "rec");
            tt += 1.0;
            keys.push({ t: tt, ri, player: dig.id, flight: 0.6, arc: 0.4 });
            attTeam = other(attTeam);
          }
        }
        const attaquant = att as JoueurDemo;
        if (attTeam === w) {
          endLabel =
            "Point " + short[w] + " — attaque gagnante " + attaquant.id;
          endPlayer = attaquant.id;
          endTeam = w;
        } else if (r() < 0.5) {
          const blocker = pickW(r, roster[w], "blk");
          endLabel = "Point " + short[w] + " — contre " + blocker.id;
          endPlayer = blocker.id;
          endTeam = w;
          jumps.push({ t: tt + 0.1, ri, player: blocker.id });
        } else {
          endLabel = "Point " + short[w] + " — faute d'attaque " + attaquant.id;
          endPlayer = attaquant.id;
          endTeam = attTeam;
        }
      }
      tt += 0.7;
      pts[w]++;
      ev.push({
        t: tt,
        ri,
        type: "point",
        team: endTeam,
        player: endPlayer,
        label: endLabel,
        code: endCode,
        winner: w,
        score: "Set " + (s + 1) + " · " + pts.a + "-" + pts.b,
        board:
          "VIL " +
          setsWon.a +
          " – " +
          setsWon.b +
          " CHA   " +
          pts.a +
          "-" +
          pts.b,
      });
      keys.push({
        t: tt,
        ri,
        x: landX(other(w)),
        y: between(r, 22, 68),
        flight: 0.7,
        arc: 0.4,
      });
      rallies.push({ t: t0, ri, dur: tt - t0, set: s + 1 });
      if (w !== serveTeam) {
        rot[w]++;
        serveTeam = w;
      }
      t = tt + between(r, 16, 28);
    });
    if (complete) {
      setsWon[winner]++;
      t += 150;
      /* Le tableau d'affichage passe au set suivant */
      const lastPoint = ev[ev.length - 1];
      lastPoint.board = "VIL " + setsWon.a + " – " + setsWon.b + " CHA   0-0";
      lastPoint.label += " · gain du set " + (s + 1);
    }
  });
  stretchGaps(ds, [ev, keys, jumps, rallies], t, ri);
  finalize(ds);

  function equipe(tm: Equipe): StatsEquipeVolleyDemo {
    const mine = ds.events.filter((e) => e.team === tm);
    const count = (fn: (e: (typeof mine)[number]) => boolean) =>
      mine.filter(fn).length;
    const byPoste = {} as Record<PosteAttaque, { n: number; kills: number }>;
    POSTES_ATTAQUE.forEach((po) => {
      const list = mine.filter((e) => e.type === "attaque" && e.poste === po);
      byPoste[po] = {
        n: list.length,
        kills: list.filter((e) => e.kill).length,
      };
    });
    return {
      serves: count((e) => e.type === "service"),
      aces: count((e) => e.type === "point" && e.code === "ACE"),
      serveErrors: count(
        (e) => e.type === "point" && e.label.indexOf("faute de service") !== -1,
      ),
      receptions: count((e) => e.type === "reception"),
      attacks: count((e) => e.type === "attaque"),
      kills: count((e) => e.type === "attaque" && e.kill === true),
      attackErrors: count((e) => e.type === "attaque" && e.error === true),
      passes: passes[tm],
      points: ds.events.filter((e) => e.type === "point" && e.winner === tm)
        .length,
      byPoste,
      recPositive: 0,
    };
  }
  const S = { a: equipe("a"), b: equipe("b") };
  S.a.recPositive = 0.61;
  S.b.recPositive = 0.54;
  const longest = rallies.reduce((m, x) => (x.dur > m.dur ? x : m), rallies[0]);
  return {
    ...ds,
    sport: "volley",
    stats: S,
    rallies,
    rallyStats: {
      count: rallies.length,
      avg: rallies.reduce((a, x) => a + x.dur, 0) / rallies.length,
      longest,
    },
    score: {
      a: 2,
      b: 1,
      text: "2 – 1",
      sets,
      currentSet: 3,
      detail: "Sets : 25-21, 23-25, 25-19 · 4e set en cours 18-15",
    },
  };
}
