/* BASKET - Finale U17, Villeurbanne Sud 52 - 48 Lyon
   (tirs en jeu à 2 et 3 points + lancers francs à 1 point).
   Portage à l'identique de buildBasket() (demo-data.js). */

import type { Equipe } from "../types";
import {
  addPlayers,
  fillKeys,
  finalize,
  make,
  other,
  P,
  scaleAll,
  team,
  type JeuBase,
} from "./modele";
import { between, pick, pickW, rng, shuffle } from "./outils";

interface PossessionDemo {
  t: number;
  dur: number;
  team: Equipe;
}

export interface StatsEquipeBasketDemo {
  att2: number;
  made2: number;
  att3: number;
  made3: number;
  attFt: number;
  madeFt: number;
  fouls: number;
  points: number;
  rebOff: number;
  rebDef: number;
  assists: number;
  steals: number;
  turnovers: number;
  possessions: number;
  possAvg: number;
  possLongest: PossessionDemo;
  passes: number;
  passesOk: number;
}

export interface JeuBasket extends JeuBase {
  sport: "basket";
  stats: Record<Equipe, StatsEquipeBasketDemo>;
  score: { a: number; b: number; text: string; detail: string };
}

export function buildBasket(): JeuBasket {
  const r = rng(1709);
  const ds = make("basket", {
    title: "Finale U17 – Villeurbanne Sud vs Lyon",
    date: "9 nov. 2026",
    dateISO: "2026-11-09",
    duration: 2538,
    teams: {
      a: { name: "Villeurbanne Sud", short: "VBS" },
      b: { name: "Lyon", short: "LYO" },
    },
    board0: "VBS 0 – 0 LYO",
    eventTypes: [
      { key: "panier", label: "Paniers", code: "PAN" },
      { key: "tir", label: "Tirs manqués", code: "TIR" },
      { key: "lf", label: "Lancers francs", code: "LF" },
      { key: "faute", label: "Fautes", code: "FTE" },
      { key: "rebond", label: "Rebonds", code: "REB" },
      { key: "passe", label: "Passes clés", code: "PAS" },
      { key: "possession", label: "Changements de possession", code: "POS" },
    ],
  });
  addPlayers(ds, [
    P("J4", 4, "Hugo Martin", "Meneur", "a", [58, 44], {
      s2: 2,
      s3: 3,
      reb: 1,
      ast: 5,
      stl: 3,
    }),
    P("J7", 7, "Yanis Benali", "Arrière", "a", [46, 22], {
      s2: 2,
      s3: 4,
      reb: 1,
      ast: 2,
      stl: 3,
    }),
    P("J9", 9, "Théo Lefèvre", "Ailier", "a", [44, 72], {
      s2: 2,
      s3: 3,
      reb: 1.5,
      ast: 1.5,
      stl: 2,
    }),
    P("J12", 12, "Samuel Diarra", "Ailier fort", "a", [34, 62], {
      s2: 3,
      s3: 1,
      reb: 3,
      ast: 1,
      stl: 1,
    }),
    P("J15", 15, "Noah Girard", "Pivot", "a", [26, 44], {
      s2: 4,
      s3: 0.2,
      reb: 4,
      ast: 0.5,
      stl: 1,
    }),
    P("J5", 5, "Lucas Morel", "Meneur", "b", [52, 40], {
      s2: 2,
      s3: 3,
      reb: 1,
      ast: 5,
      stl: 3,
    }),
    P("J8", 8, "Adam Chevalier", "Arrière", "b", [42, 26], {
      s2: 2,
      s3: 4,
      reb: 1,
      ast: 2,
      stl: 3,
    }),
    P("J10", 10, "Enzo Robert", "Ailier", "b", [40, 68], {
      s2: 2,
      s3: 3,
      reb: 1.5,
      ast: 1.5,
      stl: 2,
    }),
    P("J13", 13, "Malik Traoré", "Ailier fort", "b", [30, 58], {
      s2: 3,
      s3: 1,
      reb: 3,
      ast: 1,
      stl: 1,
    }),
    P("J21", 21, "Jules Fontaine", "Pivot", "b", [22, 48], {
      s2: 4,
      s3: 0.2,
      reb: 4,
      ast: 0.5,
      stl: 1,
    }),
  ]);
  const roster = { a: team(ds, "a"), b: team(ds, "b") };

  function shots(m2: number, x2: number, m3: number, x3: number) {
    const list: Array<{ pts: number; made: boolean }> = [];
    for (let i = 0; i < m2; i++) list.push({ pts: 2, made: true });
    for (let i = 0; i < x2; i++) list.push({ pts: 2, made: false });
    for (let i = 0; i < m3; i++) list.push({ pts: 3, made: true });
    for (let i = 0; i < x3; i++) list.push({ pts: 3, made: false });
    return shuffle(r, list);
  }
  /* Tirs en jeu (réussis / manqués) puis lancers francs (1 pt), score final conservé :
     52 = 13 x 2 + 5 x 3 + 11 LF (LF : 11 / 16) ; 48 = 12 x 2 + 5 x 3 + 9 LF (LF : 9 / 13). */
  const pools = { a: shots(13, 18, 5, 12), b: shots(12, 18, 5, 13) };

  /* Lancers francs : séries de 1 à 3 tirs après une faute */
  function ftSeries(att: number, made: number) {
    const flags: boolean[] = [];
    const out: boolean[][] = [];
    for (let i = 0; i < att; i++) flags.push(i < made);
    shuffle(r, flags);
    while (flags.length)
      out.push(
        flags.splice(0, Math.min(flags.length, pick(r, [1, 2, 2, 2, 3]))),
      );
    return out;
  }
  const series = { a: ftSeries(16, 11), b: ftSeries(13, 9) };

  /* Ligne des lancers francs : bord de la raquette (x = 36), dans l'axe du panier (13, 45) */
  function ftSpot(): [number, number] {
    return [36 + between(r, -0.4, 0.4), 45 + between(r, -0.8, 0.8)];
  }

  function shotSpot(pts: number): [number, number] {
    const th = between(r, -1.45, 1.45);
    const d = pts === 2 ? 2 + Math.pow(r(), 0.8) * 25 : between(r, 34, 38);
    let x = 13 + d * Math.cos(th);
    let y = 45 + d * Math.sin(th);
    if (y < 9 || y > 81) {
      y = y < 9 ? between(r, 9, 11.5) : between(r, 78.5, 81);
      x = between(r, 9, 17);
    }
    return [x, y];
  }

  const ev = ds.events;
  const keys = ds.ballKeys;
  const jumps = ds.jumpList;
  const poss: PossessionDemo[] = [];
  const score = { a: 0, b: 0 };
  let side: Equipe = "a";
  let t = 6;
  let guard = 0;
  while (
    (pools.a.length || pools.b.length || series.a.length || series.b.length) &&
    guard++ < 600
  ) {
    const opp = other(side);
    const dur = between(r, 5, 21);
    const handler = pickW(r, roster[side], "ast");
    keys.push({ t, player: handler.id, flight: 0.9, arc: 0.3 });

    /* Faute subie puis série de lancers francs (1 à 3) */
    if (series[side].length && (!pools[side].length || r() < 0.2)) {
      const ser = series[side].shift() as boolean[];
      const play = dur * 0.6;
      t += play;
      poss.push({ t: t - play, dur: play, team: side });
      const fshooter = pickW(r, roster[side], "s2");
      const fouler = pickW(r, roster[opp], "stl");
      ev.push({
        t,
        type: "faute",
        team: opp,
        player: fouler.id,
        label:
          "Faute de " +
          fouler.id +
          " sur " +
          fshooter.id +
          " — " +
          ser.length +
          (ser.length > 1 ? " lancers francs" : " lancer franc"),
      });
      t += between(r, 6, 9);
      for (let f = 0; f < ser.length; f++) {
        if (f) t += between(r, 7, 10);
        const fspot = ftSpot();
        const flabel =
          "Lancer franc " +
          (ser[f] ? "réussi" : "manqué") +
          " (" +
          (f + 1) +
          " sur " +
          ser.length +
          ") — " +
          fshooter.id;
        keys.push({ t, player: fshooter.id, flight: 0.8, arc: 0.2 });
        keys.push({ t: t + 1.0, x: 13, y: 45, flight: 1.0, arc: 1 });
        if (ser[f]) {
          score[side] += 1;
          ev.push({
            t,
            type: "lf",
            team: side,
            player: fshooter.id,
            label: flabel,
            pts: 1,
            made: true,
            ft: true,
            x: fspot[0],
            y: fspot[1],
            score: score.a + " – " + score.b,
            board: "VBS " + score.a + " – " + score.b + " LYO",
          });
        } else {
          ev.push({
            t,
            type: "lf",
            team: side,
            player: fshooter.id,
            label: flabel,
            pts: 1,
            made: false,
            ft: true,
            x: fspot[0],
            y: fspot[1],
          });
        }
      }
      if (ser[ser.length - 1]) {
        const inb2 = pickW(r, roster[opp], "ast");
        keys.push({ t: t + 3.5, player: inb2.id, flight: 1.2, arc: 0.3 });
        side = opp;
        t += between(r, 4, 8);
      } else {
        const offFt = r() < 0.15;
        const rtF = offFt ? side : opp;
        const rebF = pickW(r, roster[rtF], "reb");
        ev.push({
          t: t + 1.4,
          type: "rebond",
          team: rtF,
          player: rebF.id,
          offensive: offFt,
          label:
            "Rebond " + (offFt ? "offensif" : "défensif") + " — " + rebF.id,
        });
        keys.push({ t: t + 1.4, player: rebF.id, flight: 0.4, arc: 0.4 });
        jumps.push({ t: t + 1.35, player: rebF.id });
        t += 1.4;
        if (!offFt) {
          side = opp;
          t += between(r, 2, 5);
        } else {
          t += between(r, 0.5, 1.5);
        }
      }
      continue;
    }

    if (!pools[side].length || r() < 0.11) {
      t += dur;
      if (r() < 0.6) {
        const st = pickW(r, roster[opp], "stl");
        ev.push({
          t,
          type: "possession",
          team: opp,
          player: st.id,
          label: "Interception — " + st.id,
        });
        keys.push({ t, player: st.id, flight: 0.5, arc: 0.2 });
      } else {
        const lo = pickW(r, roster[side], "stl");
        ev.push({
          t,
          type: "possession",
          team: side,
          player: lo.id,
          label: "Perte de balle — " + lo.id,
        });
      }
      poss.push({ t: t - dur, dur, team: side });
      side = opp;
      t += between(r, 2, 6);
      continue;
    }

    const shot = pools[side].shift() as { pts: number; made: boolean };
    t += dur;
    const shooter = pickW(r, roster[side], shot.pts === 3 ? "s3" : "s2");
    const spot = shotSpot(shot.pts);
    if (shot.made && r() < 0.55) {
      const mates = roster[side].filter((p) => p !== shooter);
      const pa = pickW(r, mates, "ast");
      ev.push({
        t: t - 1.6,
        type: "passe",
        team: side,
        player: pa.id,
        label: "Passe décisive — " + pa.id + " pour " + shooter.id,
      });
      keys.push({ t: t - 1.6, player: pa.id, flight: 0.7, arc: 0.3 });
    }
    keys.push({ t, player: shooter.id, flight: 0.7, arc: 0.3 });
    keys.push({ t: t + 1.0, x: 13, y: 45, flight: 1.0, arc: 1 });
    jumps.push({ t: t + 0.1, player: shooter.id });
    const label =
      "Tir à " +
      shot.pts +
      " pts " +
      (shot.made ? "réussi" : "manqué") +
      " — " +
      shooter.id;
    if (shot.made) {
      score[side] += shot.pts;
      ev.push({
        t,
        type: "panier",
        team: side,
        player: shooter.id,
        label,
        pts: shot.pts,
        made: true,
        code: shot.pts + " PTS",
        x: spot[0],
        y: spot[1],
        score: score.a + " – " + score.b,
        board: "VBS " + score.a + " – " + score.b + " LYO",
      });
      poss.push({ t: t - dur, dur, team: side });
      const inb = pickW(r, roster[opp], "ast");
      keys.push({ t: t + 3.5, player: inb.id, flight: 1.2, arc: 0.3 });
      side = opp;
      t += between(r, 4, 10);
    } else {
      ev.push({
        t,
        type: "tir",
        team: side,
        player: shooter.id,
        label,
        pts: shot.pts,
        made: false,
        x: spot[0],
        y: spot[1],
      });
      const offensive = r() < 0.28 && pools[side].length > 0;
      const rt = offensive ? side : opp;
      const reb = pickW(r, roster[rt], "reb");
      ev.push({
        t: t + 1.4,
        type: "rebond",
        team: rt,
        player: reb.id,
        offensive,
        label:
          "Rebond " + (offensive ? "offensif" : "défensif") + " — " + reb.id,
      });
      keys.push({ t: t + 1.4, player: reb.id, flight: 0.4, arc: 0.4 });
      jumps.push({ t: t + 1.35, player: reb.id });
      poss.push({ t: t - dur, dur, team: side });
      t += 1.4;
      if (!offensive) {
        side = opp;
        t += between(r, 2, 5);
      } else {
        t += between(r, 0.5, 1.5);
      }
    }
  }
  scaleAll(ds, [ev, keys, jumps, poss], t);
  fillKeys(ds, r);
  finalize(ds);

  /* Statistiques d'équipe déduites des événements */
  function equipe(tm: Equipe): StatsEquipeBasketDemo {
    const mine = ds.events.filter((e) => e.team === tm);
    const count = (fn: (e: (typeof mine)[number]) => boolean) =>
      mine.filter(fn).length;
    const made2 = count((e) => e.type === "panier" && e.pts === 2);
    const made3 = count((e) => e.type === "panier" && e.pts === 3);
    const madeFt = count((e) => e.type === "lf" && e.made === true);
    const ps = poss.filter((p) => p.team === tm);
    return {
      att2: count(
        (e) => (e.type === "panier" || e.type === "tir") && e.pts === 2,
      ),
      made2,
      att3: count(
        (e) => (e.type === "panier" || e.type === "tir") && e.pts === 3,
      ),
      made3,
      attFt: count((e) => e.type === "lf"),
      madeFt,
      fouls: count((e) => e.type === "faute"),
      points: made2 * 2 + made3 * 3 + madeFt,
      rebOff: count((e) => e.type === "rebond" && e.offensive === true),
      rebDef: count((e) => e.type === "rebond" && !e.offensive),
      assists: count((e) => e.type === "passe"),
      steals: count(
        (e) => e.type === "possession" && e.label.indexOf("Interception") === 0,
      ),
      turnovers: ds.events.filter(
        (e) =>
          e.type === "possession" &&
          ((e.team === tm && e.label.indexOf("Perte") === 0) ||
            (e.team !== tm && e.label.indexOf("Interception") === 0)),
      ).length,
      possessions: ps.length,
      possAvg: ps.reduce((acc, p) => acc + p.dur, 0) / ps.length,
      possLongest: ps.reduce((m, p) => (p.dur > m.dur ? p : m), ps[0]),
      passes: 0,
      passesOk: 0,
    };
  }
  const S = { a: equipe("a"), b: equipe("b") };
  S.a.passes = 238;
  S.a.passesOk = 0.91;
  S.b.passes = 221;
  S.b.passesOk = 0.88;
  return {
    ...ds,
    sport: "basket",
    stats: S,
    score: {
      a: S.a.points,
      b: S.b.points,
      text: S.a.points + " – " + S.b.points,
      detail: "Fin du 4e quart-temps",
    },
  };
}
