/* TENNIS - Demi-finale interclubs, Roux 6-3 4-4 Haddad, jeu en cours.
   Portage à l'identique de buildTennis() (demo-data.js). */

import type { Equipe } from "../types";
import {
  addPlayers,
  finalize,
  make,
  other,
  P,
  stretchGaps,
  type JeuBase,
  type JoueurDemo,
} from "./modele";
import { between, rng, shuffle } from "./outils";

export interface EchangeTennisDemo {
  t: number;
  ri: number;
  dur: number;
  shots: number;
}

export interface FrappeDemo {
  t: number;
  ri: number;
  player: string;
}

export interface RebondDemo {
  team: Equipe;
  p: [number, number];
  serve?: boolean;
}

export interface StatsJoueurTennisDemo {
  serves: number;
  firstPct: number;
  dirs: [number, number, number];
  aces: number;
  doubleFaults: number;
  winners: number;
  unforced: number;
  forehands: number;
  backhands: number;
  net: { n: number; won: number };
  pointsWon: number;
}

export interface JeuTennis extends JeuBase {
  sport: "tennis";
  stats: Record<Equipe, StatsJoueurTennisDemo>;
  rallies: EchangeTennisDemo[];
  hits: FrappeDemo[];
  bounces: RebondDemo[];
  rallyStats: {
    count: number;
    avg: number;
    avgShots: number;
    longest: EchangeTennisDemo;
  };
  score: {
    text: string;
    detail: string;
    sets: Array<[number, number]>;
    /** Indice du set en cours dans `sets`, null si le match est terminé. */
    currentSet: number | null;
    game: string;
  };
}

export function buildTennis(): JeuTennis {
  const r = rng(777);
  const ds = make("tennis", {
    title: "Tournoi interclubs – demi-finale simple messieurs",
    date: "26 oct. 2026",
    dateISO: "2026-10-26",
    duration: 4360,
    teams: {
      a: { name: "Antoine Roux", short: "ROUX" },
      b: { name: "Karim Haddad", short: "HADDAD" },
    },
    board0: "ROUX 0 · HADDAD 0",
    eventTypes: [
      { key: "service", label: "Services", code: "SER" },
      { key: "gagnant", label: "Coups gagnants", code: "GAG" },
      { key: "faute", label: "Fautes directes", code: "FD" },
      { key: "fin", label: "Fins d'échange", code: "FIN" },
    ],
  });
  addPlayers(ds, [
    P(
      "J1",
      1,
      "Antoine Roux",
      "Droitier, revers à deux mains",
      "a",
      [20, 45],
      {},
    ),
    P(
      "J2",
      2,
      "Karim Haddad",
      "Gaucher, revers à une main",
      "b",
      [140, 45],
      {},
    ),
  ]);
  const pl: Record<Equipe, JoueurDemo> = { a: ds.byId.J1, b: ds.byId.J2 };
  const PTS = ["0", "15", "30", "40"];
  const DIRS: Record<Equipe, readonly [number, number, number]> = {
    a: [0.38, 0.2, 0.42],
    b: [0.5, 0.15, 0.35],
  };
  const DIR_LABEL = ["large", "au corps", "dans le T"];

  function gamePoints(w: Equipe): Equipe[] {
    const l = other(w);
    const arr: Equipe[] = [];
    const k = Math.floor(r() * 3);
    for (let i = 0; i < 3; i++) arr.push(w);
    for (let i = 0; i < k; i++) arr.push(l);
    shuffle(r, arr);
    arr.push(w);
    return arr;
  }
  const s1 = shuffle<Equipe>(r, ["a", "a", "a", "a", "a", "b", "b", "b"]);
  s1.push("a");
  const s2 = shuffle<Equipe>(r, ["a", "a", "a", "a", "b", "b", "b", "b"]);
  const plan: Array<{ set: number; points: Equipe[]; current?: boolean }> = [];
  s1.forEach((w) => {
    plan.push({ set: 0, points: gamePoints(w) });
  });
  s2.forEach((w) => {
    plan.push({ set: 1, points: gamePoints(w) });
  });
  plan.push({ set: 1, current: true, points: ["b", "a", "b", "a", "b"] });

  const ev = ds.events;
  const keys = ds.ballKeys;
  const jumps = ds.jumpList;
  const rallies: EchangeTennisDemo[] = [];
  const hits: FrappeDemo[] = [];
  const bounces: RebondDemo[] = [];
  const serve: Record<
    Equipe,
    { n: number; first: number; dirs: [number, number, number] }
  > = {
    a: { n: 0, first: 0, dirs: [0, 0, 0] },
    b: { n: 0, first: 0, dirs: [0, 0, 0] },
  };
  const strokes: Record<Equipe, { cd: number; rv: number }> = {
    a: { cd: 0, rv: 0 },
    b: { cd: 0, rv: 0 },
  };
  const net: Record<Equipe, { n: number; won: number }> = {
    a: { n: 0, won: 0 },
    b: { n: 0, won: 0 },
  };
  const games = [
    { a: 0, b: 0 },
    { a: 0, b: 0 },
  ];
  let t = 30;
  let ri = 0;
  let pointInGame = 0;

  function board(gp: string, setIdx: number): string {
    const played = games.slice(0, setIdx + 1);
    const a = played.map((g) => g.a).join(" ");
    const b = played.map((g) => g.b).join(" ");
    return "ROUX " + a + " · HADDAD " + b + (gp ? " · " + gp : "");
  }
  function bounceOn(
    tm: Equipe,
    service: boolean,
    deuceSide?: boolean,
  ): [number, number] {
    /* tm = côté où rebondit la balle */
    if (service) {
      const bx = tm === "b" ? between(r, 82, 112) : between(r, 48, 78);
      const by = deuceSide ? between(r, 46, 69) : between(r, 21, 44);
      return [bx, by];
    }
    const deep = r() < 0.6;
    const x =
      tm === "b"
        ? deep
          ? between(r, 120, 141)
          : between(r, 84, 120)
        : deep
          ? between(r, 19, 40)
          : between(r, 40, 76);
    return [x, between(r, 14, 76)];
  }

  plan.forEach((game, gi) => {
    const server: Equipe = gi % 2 === 0 ? "a" : "b";
    const recv = other(server);
    const gp = { a: 0, b: 0 };
    pointInGame = 0;
    game.points.forEach((pw, pi) => {
      ri++;
      const t0 = t;
      let tt = t;
      const sp = pl[server];
      const dw = DIRS[server];
      const dr = r();
      const dir = dr < dw[0] ? 0 : dr < dw[0] + dw[1] ? 1 : 2;
      const first = r() < 0.62;
      serve[server].n++;
      if (first) serve[server].first++;
      serve[server].dirs[dir]++;
      ev.push({
        t,
        ri,
        type: "service",
        team: server,
        player: sp.id,
        dir,
        first,
        label:
          "Service " +
          (first ? "1re" : "2e") +
          " balle " +
          DIR_LABEL[dir] +
          " — " +
          sp.id,
      });
      keys.push({ t, ri, player: sp.id, flight: 0.5, arc: 0.6 });
      jumps.push({ t: t + 0.1, ri, player: sp.id });
      bounces.push({
        team: server,
        p: bounceOn(recv, true, pointInGame % 2 === 0),
        serve: true,
      });

      let shots: number;
      let endType: string;
      let endLabel: string;
      let endPlayer: string;
      let endCode: string | undefined;
      if (pw === server && r() < 0.09) {
        shots = 1;
        tt += 0.9;
        endType = "gagnant";
        endCode = "ACE";
        endLabel = "Ace — " + sp.id;
        endPlayer = sp.id;
      } else if (pw !== server && r() < 0.05) {
        shots = 1;
        tt += 3;
        endType = "faute";
        endCode = "DF";
        endLabel = "Double faute — " + sp.id;
        endPlayer = sp.id;
      } else {
        shots = 2 + Math.min(20, Math.floor(-Math.log(1 - r()) * 3.6));
        for (let k = 1; k < shots; k++) {
          tt += between(r, 1.1, 1.4);
          const hitter = k % 2 === 0 ? server : recv;
          keys.push({
            t: tt,
            ri,
            player: pl[hitter].id,
            flight: 1.1,
            arc: 0.5,
          });
          strokes[hitter][r() < 0.57 ? "cd" : "rv"]++;
          hits.push({ t: tt, ri, player: pl[hitter].id });
          bounces.push({ team: hitter, p: bounceOn(other(hitter), false) });
        }
        const loser = other(pw);
        const ro = r();
        const wing = r() < 0.6 ? "coup droit" : "revers";
        if (ro < 0.3) {
          endType = "gagnant";
          endLabel = "Coup gagnant en " + wing + " — " + pl[pw].id;
          endPlayer = pl[pw].id;
        } else if (ro < 0.68) {
          endType = "faute";
          endLabel = "Faute directe en " + wing + " — " + pl[loser].id;
          endPlayer = pl[loser].id;
        } else {
          endType = "fin";
          endLabel =
            "Fin d'échange — point " + pl[pw].id + " (faute provoquée)";
          endPlayer = pl[pw].id;
        }
        if (shots >= 4 && r() < 0.18) {
          const ap: Equipe = r() < 0.5 ? server : recv;
          net[ap].n++;
          if (ap === pw) net[ap].won++;
        }
      }
      tt += 0.8;
      gp[pw]++;
      pointInGame++;
      const lastOfGame = !game.current && pi === game.points.length - 1;
      let scoreText: string;
      let boardText: string;
      if (lastOfGame) {
        games[game.set][pw]++;
        scoreText =
          "Set " +
          (game.set + 1) +
          " · " +
          games[game.set].a +
          "-" +
          games[game.set].b;
        boardText = board("", game.set);
      } else {
        const pts = PTS[Math.min(3, gp.a)] + "-" + PTS[Math.min(3, gp.b)];
        scoreText =
          "Set " +
          (game.set + 1) +
          " · " +
          games[game.set].a +
          "-" +
          games[game.set].b +
          " · " +
          pts;
        boardText = board(pts, game.set);
      }
      ev.push({
        t: tt,
        ri,
        type: endType,
        team: ds.byId[endPlayer].team,
        player: endPlayer,
        label: endLabel,
        code: endCode,
        winner: pw,
        score: scoreText,
        board: boardText,
      });
      keys.push({
        t: tt,
        ri,
        x: pw === "a" ? between(r, 100, 150) : between(r, 10, 60),
        y: between(r, 8, 82),
        flight: 0.8,
        arc: 0.3,
      });
      rallies.push({ t: t0, ri, dur: tt - t0, shots });
      t = tt + between(r, 20, 30);
    });
    if (gi % 2 === 0 && gi > 0) t += 75;
    if (game.set === 0 && gi === s1.length - 1) t += 120;
  });
  stretchGaps(ds, [ev, keys, jumps, rallies, hits], t, ri);
  finalize(ds);

  function joueur(tm: Equipe): StatsJoueurTennisDemo {
    const id = pl[tm].id;
    return {
      serves: serve[tm].n,
      firstPct: serve[tm].first / serve[tm].n,
      dirs: serve[tm].dirs,
      aces: ds.events.filter((e) => e.player === id && e.code === "ACE").length,
      doubleFaults: ds.events.filter((e) => e.player === id && e.code === "DF")
        .length,
      winners: ds.events.filter((e) => e.player === id && e.type === "gagnant")
        .length,
      unforced: ds.events.filter(
        (e) => e.player === id && e.type === "faute" && e.code !== "DF",
      ).length,
      forehands: strokes[tm].cd,
      backhands: strokes[tm].rv,
      net: net[tm],
      pointsWon: ds.events.filter((e) => e.winner === tm).length,
    };
  }
  const S = { a: joueur("a"), b: joueur("b") };
  const longest = rallies.reduce((m, x) => (x.dur > m.dur ? x : m), rallies[0]);
  return {
    ...ds,
    sport: "tennis",
    stats: S,
    rallies,
    hits,
    bounces,
    rallyStats: {
      count: rallies.length,
      avg: rallies.reduce((a, x) => a + x.dur, 0) / rallies.length,
      avgShots: rallies.reduce((a, x) => a + x.shots, 0) / rallies.length,
      longest,
    },
    score: {
      text: "6-3 · 4-4",
      detail: "2e set en cours · jeu en cours 40-30, Haddad au service",
      sets: [
        [6, 3],
        [4, 4],
      ],
      currentSet: 1,
      game: "40-30",
    },
  };
}
