/* ==========================================================================
   Tracéo - Jeux de données de démonstration (script classique, file://)
   Un match fictif par sport. Les événements sont générés de façon
   déterministe (mêmes valeurs à chaque chargement) et les statistiques en
   sont déduites : score, tirs, rebonds, etc. sont cohérents entre les pages.
   Le modèle de mouvement (positions, sauts, ballon) est partagé par
   tracking.html et les pages Données.
   Expose window.Demo.
   ========================================================================== */
(function () {
  "use strict";

  /* ---- Outils ------------------------------------------------------------ */
  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function between(r, a, b) { return a + (b - a) * r(); }
  function shuffle(r, arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(r() * (i + 1));
      var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }
  function pickW(r, list, key) {
    var total = 0, i;
    for (i = 0; i < list.length; i++) total += list[i].w[key] || 0;
    var v = r() * total;
    for (i = 0; i < list.length; i++) {
      v -= list[i].w[key] || 0;
      if (v <= 0 && (list[i].w[key] || 0) > 0) return list[i];
    }
    return list[list.length - 1];
  }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }
  function other(team) { return team === "a" ? "b" : "a"; }
  function byT(a, b) { return a.t - b.t; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lastIndexAtOrBefore(list, t) {
    var lo = 0, hi = list.length - 1, res = -1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (list[mid].t <= t) { res = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return res;
  }

  function P(id, num, name, role, team, base, w, mob) {
    return { id: id, num: num, name: name, role: role, team: team, base: base, w: w || {}, mob: mob || 1 };
  }

  /* ---- Paramètres par sport --------------------------------------------- */
  var MOTION = {
    basket: { ax: 9, ay: 7, drift: 18, period: 36, bounds: [10, 150, 9, 81], split: false },
    foot:   { ax: 8, ay: 7, drift: 22, period: 60, bounds: [10, 150, 8, 82], split: false },
    tennis: { ax: 6, ay: 22, drift: 0, period: 36, bounds: [8, 152, 14, 76], split: true },
    volley: { ax: 4, ay: 4, drift: 0, period: 36, bounds: [30, 130, 16, 74], split: true }
  };

  /* Mètres par unité de la vue de dessus (160 x 90) */
  var M_PER_UNIT = { basket: 28 / 144, foot: 105 / 144, volley: 18 / 96, tennis: 23.77 / 124 };

  var PHYS = {
    basket: { dist: [2.6, 3.6], vavg: [6.2, 7.8], vmax: [22, 26.4], dirs: [55, 95], touches: [25, 60] },
    foot:   { dist: [8.6, 10.9], vavg: [5.6, 7.0], vmax: [27, 32.5], dirs: [80, 140], touches: [30, 70] },
    volley: { dist: [1.1, 1.9], vavg: [2.8, 3.9], vmax: [15, 19.5], dirs: [60, 110], touches: [40, 90] },
    tennis: { dist: [3.1, 3.6], vavg: [5.4, 6.6], vmax: [22.5, 25.1], dirs: [180, 240], touches: [0, 0] }
  };

  function make(sport, meta) {
    return {
      sport: sport,
      title: meta.title,
      date: meta.date,
      dateISO: meta.dateISO,
      duration: meta.duration,
      teams: meta.teams,
      players: [],
      byId: {},
      events: [],
      ballKeys: [],
      jumpList: [],
      jumps: {},
      eventTypes: meta.eventTypes,
      board0: meta.board0,
      stats: {},
      mPerUnit: M_PER_UNIT[sport]
    };
  }

  function addPlayers(ds, list) {
    list.forEach(function (p) {
      p.idx = ds.players.length;
      var i = p.idx;
      p.w1 = 0.35 + (i % 4) * 0.11;
      p.w2 = 0.28 + (i % 3) * 0.13;
      p.p1 = i * 1.7;
      p.p2 = i * 2.3;
      p.conf = 99 - ((i * 7) % 8);
      ds.players.push(p);
      ds.byId[p.id] = p;
    });
  }

  function team(ds, t) {
    return ds.players.filter(function (p) { return p.team === t; });
  }

  /* ---- Modèle de mouvement partagé -------------------------------------- */
  function position(ds, p, t) {
    var m = MOTION[ds.sport];
    var drift = m.drift * Math.sin(t * 2 * Math.PI / m.period) * p.mob;
    var x = p.base[0] + drift + m.ax * p.mob * Math.sin(p.w1 * t + p.p1);
    var y = p.base[1] + m.ay * p.mob * Math.sin(p.w2 * t + p.p2);
    var lo = m.bounds[0], hi = m.bounds[1];
    if (m.split) {
      if (p.team === "a") hi = 77; else lo = 83;
    }
    return [clamp(x, lo, hi), clamp(y, m.bounds[2], m.bounds[3])];
  }

  /* Hauteur relative (0 à 1) d'un joueur : sauts autour des événements */
  function jumpZ(ds, p, t) {
    var list = ds.jumps[p.id] || [];
    var i = lastIndexAtOrBefore(list, t + 0.45);
    for (var k = i; k >= 0 && k > i - 3; k--) {
      var d = t - list[k].t;
      if (d > -0.45 && d < 0.45) return Math.cos((d / 0.45) * Math.PI / 2);
    }
    return 0;
  }

  function keyPos(ds, k, t) {
    return k.player ? position(ds, ds.byId[k.player], t) : [k.x, k.y];
  }

  /* Ballon : tenu par le porteur, puis vole vers la clé suivante.
     z (0 à 1) = hauteur relative, utilisée pour la taille du point. */
  function ball(ds, t) {
    var keys = ds.ballKeys;
    if (!keys.length) return { x: 80, y: 45, z: 0 };
    var i = lastIndexAtOrBefore(keys, t);
    var dribble = ds.sport === "basket" ? 0.08 * Math.abs(Math.sin(t * 8)) : 0;
    if (i < 0) {
      var p0 = keyPos(ds, keys[0], t);
      return { x: p0[0], y: p0[1], z: 0 };
    }
    var k0 = keys[i], k1 = keys[i + 1];
    var off = k0.player ? 1.5 : 0;
    if (!k1) {
      var pl = keyPos(ds, k0, t);
      return { x: pl[0] + off, y: pl[1] + off, z: 0 };
    }
    var flight = Math.min(k1.flight || 0.8, k1.t - k0.t);
    var fs = k1.t - flight;
    if (t < fs) {
      var h = keyPos(ds, k0, t);
      return { x: h[0] + off, y: h[1] + off, z: k0.player ? dribble : 0 };
    }
    var f = (t - fs) / flight;
    var a = keyPos(ds, k0, fs), b = keyPos(ds, k1, k1.t);
    return {
      x: a[0] + (b[0] - a[0]) * f,
      y: a[1] + (b[1] - a[1]) * f,
      z: Math.sin(Math.PI * f) * (k1.arc || 0.4)
    };
  }

  function boardAt(ds, t) {
    var i = lastIndexAtOrBefore(ds.scoreEvents, t);
    return i < 0 ? ds.board0 : ds.scoreEvents[i].board;
  }

  function scoreAt(ds, t) {
    var i = lastIndexAtOrBefore(ds.scoreEvents, t);
    return i < 0 ? null : ds.scoreEvents[i].score;
  }

  /* ---- Mise en forme commune ------------------------------------------- */
  function scaleAll(ds, lists, rawEnd) {
    var f = (ds.duration - 30) / rawEnd;
    lists.forEach(function (list) {
      list.forEach(function (o) {
        o.t = 15 + o.t * f;
        if (o.dur != null) o.dur *= f;
      });
    });
  }

  /* Étire les temps morts entre échanges pour remplir la durée de la vidéo */
  function stretchGaps(ds, lists, tEnd, n) {
    var extra = (ds.duration - 20) - tEnd;
    lists.forEach(function (list) {
      list.forEach(function (o) { o.t += extra * (o.ri || 0) / n; });
    });
  }

  /* Ajoute des passes « de liaison » dans les longs intervalles (basket, foot) */
  function fillKeys(ds, r) {
    var keys = ds.ballKeys.slice().sort(byT);
    var out = [];
    for (var i = 0; i < keys.length; i++) {
      out.push(keys[i]);
      var k0 = keys[i], k1 = keys[i + 1];
      if (!k1 || !k0.player || k1.t - k0.t < 7) continue;
      var tm = ds.byId[k0.player].team;
      var mates = team(ds, tm).filter(function (p) { return p.role !== "Gardien"; });
      var t = k0.t + between(r, 2.5, 4.5);
      while (t < k1.t - 3) {
        out.push({ t: t, player: pick(r, mates).id, flight: 0.8, arc: 0.3, filler: true });
        t += between(r, 2.5, 4.5);
      }
    }
    ds.ballKeys = out;
  }

  function finalize(ds, r) {
    ds.events.sort(byT);
    ds.events.forEach(function (e, i) {
      e.i = i;
      if (!e.code) {
        var type = ds.eventTypes.filter(function (ty) { return ty.key === e.type; })[0];
        e.code = type ? type.code : e.type.toUpperCase();
      }
      e.major = !!e.score;
    });
    ds.scoreEvents = ds.events.filter(function (e) { return e.board; });
    ds.ballKeys.sort(byT);
    ds.players.forEach(function (p) { ds.jumps[p.id] = []; });
    ds.jumpList.sort(byT).forEach(function (j) {
      if (ds.jumps[j.player]) ds.jumps[j.player].push({ t: j.t });
    });
    ds.eventTypes.forEach(function (ty) {
      ty.count = ds.events.filter(function (e) { return e.type === ty.key; }).length;
    });
    ds.players.forEach(function (p) { p.phys = physical(ds, p); });
    return ds;
  }

  /* Données physiques d'un joueur : distance, vitesses, changements de direction */
  function physical(ds, p) {
    var r = rng(hash(ds.sport + p.id));
    var c = PHYS[ds.sport];
    var k = p.role === "Gardien" ? 0.48 : p.role === "Libéro" ? 0.9 : 1;
    var dist = between(r, c.dist[0], c.dist[1]) * k;
    var vmax = between(r, c.vmax[0], c.vmax[1]) * (p.role === "Gardien" ? 0.75 : 1);
    var vavg = between(r, c.vavg[0], c.vavg[1]) * (p.role === "Gardien" ? 0.6 : 1);
    var dirs = Math.round(between(r, c.dirs[0], c.dirs[1]) * k);
    var own = ds.events.filter(function (e) { return e.player === p.id; }).length;
    return {
      distance: dist,
      vavg: vavg,
      vmax: vmax,
      vmaxT: Math.round(between(r, 0.1, 0.95) * ds.duration),
      dirChanges: dirs,
      dirChangesFast: Math.round(dirs * between(r, 0.18, 0.32)),
      touches: ds.sport === "tennis" ? null : own + Math.round(between(r, c.touches[0], c.touches[1]))
    };
  }

  /* ======================================================================
     BASKET - Finale U17, Villeurbanne Sud 52 - 48 Lyon
     (tirs en jeu à 2 et 3 points + lancers francs à 1 point)
     ====================================================================== */
  function buildBasket() {
    var r = rng(1709);
    var ds = make("basket", {
      title: "Finale U17 – Villeurbanne Sud vs Lyon",
      date: "9 nov. 2026", dateISO: "2026-11-09", duration: 2538,
      teams: { a: { name: "Villeurbanne Sud", short: "VBS" }, b: { name: "Lyon", short: "LYO" } },
      board0: "VBS 0 – 0 LYO",
      eventTypes: [
        { key: "panier", label: "Paniers", code: "PAN" },
        { key: "tir", label: "Tirs manqués", code: "TIR" },
        { key: "lf", label: "Lancers francs", code: "LF" },
        { key: "faute", label: "Fautes", code: "FTE" },
        { key: "rebond", label: "Rebonds", code: "REB" },
        { key: "passe", label: "Passes clés", code: "PAS" },
        { key: "possession", label: "Changements de possession", code: "POS" }
      ]
    });
    addPlayers(ds, [
      P("J4", 4, "Hugo Martin", "Meneur", "a", [58, 44], { s2: 2, s3: 3, reb: 1, ast: 5, stl: 3 }),
      P("J7", 7, "Yanis Benali", "Arrière", "a", [46, 22], { s2: 2, s3: 4, reb: 1, ast: 2, stl: 3 }),
      P("J9", 9, "Théo Lefèvre", "Ailier", "a", [44, 72], { s2: 2, s3: 3, reb: 1.5, ast: 1.5, stl: 2 }),
      P("J12", 12, "Samuel Diarra", "Ailier fort", "a", [34, 62], { s2: 3, s3: 1, reb: 3, ast: 1, stl: 1 }),
      P("J15", 15, "Noah Girard", "Pivot", "a", [26, 44], { s2: 4, s3: 0.2, reb: 4, ast: 0.5, stl: 1 }),
      P("J5", 5, "Lucas Morel", "Meneur", "b", [52, 40], { s2: 2, s3: 3, reb: 1, ast: 5, stl: 3 }),
      P("J8", 8, "Adam Chevalier", "Arrière", "b", [42, 26], { s2: 2, s3: 4, reb: 1, ast: 2, stl: 3 }),
      P("J10", 10, "Enzo Robert", "Ailier", "b", [40, 68], { s2: 2, s3: 3, reb: 1.5, ast: 1.5, stl: 2 }),
      P("J13", 13, "Malik Traoré", "Ailier fort", "b", [30, 58], { s2: 3, s3: 1, reb: 3, ast: 1, stl: 1 }),
      P("J21", 21, "Jules Fontaine", "Pivot", "b", [22, 48], { s2: 4, s3: 0.2, reb: 4, ast: 0.5, stl: 1 })
    ]);
    var roster = { a: team(ds, "a"), b: team(ds, "b") };

    function shots(m2, x2, m3, x3) {
      var list = [], i;
      for (i = 0; i < m2; i++) list.push({ pts: 2, made: true });
      for (i = 0; i < x2; i++) list.push({ pts: 2, made: false });
      for (i = 0; i < m3; i++) list.push({ pts: 3, made: true });
      for (i = 0; i < x3; i++) list.push({ pts: 3, made: false });
      return shuffle(r, list);
    }
    /* Tirs en jeu (réussis / manqués) puis lancers francs (1 pt), score final conservé :
       52 = 13 x 2 + 5 x 3 + 11 LF (LF : 11 / 16) ; 48 = 12 x 2 + 5 x 3 + 9 LF (LF : 9 / 13).
       Tirs en jeu VBS : 2 pts 13 / 31, 3 pts 5 / 17 ; LYO : 2 pts 12 / 30, 3 pts 5 / 18. */
    var pools = { a: shots(13, 18, 5, 12), b: shots(12, 18, 5, 13) };

    /* Lancers francs : séries de 1 à 3 tirs après une faute (réussite 69 %) */
    function ftSeries(att, made) {
      var flags = [], out = [], i;
      for (i = 0; i < att; i++) flags.push(i < made);
      shuffle(r, flags);
      while (flags.length) out.push(flags.splice(0, Math.min(flags.length, pick(r, [1, 2, 2, 2, 3]))));
      return out;
    }
    var series = { a: ftSeries(16, 11), b: ftSeries(13, 9) };

    /* Ligne des lancers francs : bord de la raquette (x = 36), dans l'axe du panier (13, 45) */
    function ftSpot() { return [36 + between(r, -0.4, 0.4), 45 + between(r, -0.8, 0.8)]; }

    function shotSpot(pts) {
      var th = between(r, -1.45, 1.45);
      var d = pts === 2 ? 2 + Math.pow(r(), 0.8) * 25 : between(r, 34, 38);
      var x = 13 + d * Math.cos(th), y = 45 + d * Math.sin(th);
      if (y < 9 || y > 81) {
        y = y < 9 ? between(r, 9, 11.5) : between(r, 78.5, 81);
        x = between(r, 9, 17);
      }
      return [x, y];
    }

    var ev = ds.events, keys = ds.ballKeys, jumps = ds.jumpList;
    var poss = [];
    var score = { a: 0, b: 0 };
    var side = "a";
    var t = 6;
    var guard = 0;
    while ((pools.a.length || pools.b.length || series.a.length || series.b.length) && guard++ < 600) {
      var opp = other(side);
      var dur = between(r, 5, 21);
      var handler = pickW(r, roster[side], "ast");
      keys.push({ t: t, player: handler.id, flight: 0.9, arc: 0.3 });

      /* Faute subie puis série de lancers francs (1 à 3) */
      if (series[side].length && (!pools[side].length || r() < 0.2)) {
        var ser = series[side].shift();
        var play = dur * 0.6;
        t += play;
        poss.push({ t: t - play, dur: play, team: side });
        var fshooter = pickW(r, roster[side], "s2");
        var fouler = pickW(r, roster[opp], "stl");
        ev.push({
          t: t, type: "faute", team: opp, player: fouler.id,
          label: "Faute de " + fouler.id + " sur " + fshooter.id + " — " + ser.length + (ser.length > 1 ? " lancers francs" : " lancer franc")
        });
        t += between(r, 6, 9);
        for (var f = 0; f < ser.length; f++) {
          if (f) t += between(r, 7, 10);
          var fspot = ftSpot();
          var flabel = "Lancer franc " + (ser[f] ? "réussi" : "manqué") + " (" + (f + 1) + " sur " + ser.length + ") — " + fshooter.id;
          keys.push({ t: t, player: fshooter.id, flight: 0.8, arc: 0.2 });
          keys.push({ t: t + 1.0, x: 13, y: 45, flight: 1.0, arc: 1 });
          if (ser[f]) {
            score[side] += 1;
            ev.push({
              t: t, type: "lf", team: side, player: fshooter.id, label: flabel, pts: 1, made: true, ft: true,
              x: fspot[0], y: fspot[1], score: score.a + " – " + score.b, board: "VBS " + score.a + " – " + score.b + " LYO"
            });
          } else {
            ev.push({ t: t, type: "lf", team: side, player: fshooter.id, label: flabel, pts: 1, made: false, ft: true, x: fspot[0], y: fspot[1] });
          }
        }
        if (ser[ser.length - 1]) {
          var inb2 = pickW(r, roster[opp], "ast");
          keys.push({ t: t + 3.5, player: inb2.id, flight: 1.2, arc: 0.3 });
          side = opp;
          t += between(r, 4, 8);
        } else {
          var offFt = r() < 0.15;
          var rtF = offFt ? side : opp;
          var rebF = pickW(r, roster[rtF], "reb");
          ev.push({ t: t + 1.4, type: "rebond", team: rtF, player: rebF.id, offensive: offFt, label: "Rebond " + (offFt ? "offensif" : "défensif") + " — " + rebF.id });
          keys.push({ t: t + 1.4, player: rebF.id, flight: 0.4, arc: 0.4 });
          jumps.push({ t: t + 1.35, player: rebF.id });
          t += 1.4;
          if (!offFt) { side = opp; t += between(r, 2, 5); } else { t += between(r, 0.5, 1.5); }
        }
        continue;
      }

      if (!pools[side].length || r() < 0.11) {
        t += dur;
        if (r() < 0.6) {
          var st = pickW(r, roster[opp], "stl");
          ev.push({ t: t, type: "possession", team: opp, player: st.id, label: "Interception — " + st.id });
          keys.push({ t: t, player: st.id, flight: 0.5, arc: 0.2 });
        } else {
          var lo = pickW(r, roster[side], "stl");
          ev.push({ t: t, type: "possession", team: side, player: lo.id, label: "Perte de balle — " + lo.id });
        }
        poss.push({ t: t - dur, dur: dur, team: side });
        side = opp;
        t += between(r, 2, 6);
        continue;
      }

      var shot = pools[side].shift();
      t += dur;
      var shooter = pickW(r, roster[side], shot.pts === 3 ? "s3" : "s2");
      var spot = shotSpot(shot.pts);
      if (shot.made && r() < 0.55) {
        var mates = roster[side].filter(function (p) { return p !== shooter; });
        var pa = pickW(r, mates, "ast");
        ev.push({ t: t - 1.6, type: "passe", team: side, player: pa.id, label: "Passe décisive — " + pa.id + " pour " + shooter.id });
        keys.push({ t: t - 1.6, player: pa.id, flight: 0.7, arc: 0.3 });
      }
      keys.push({ t: t, player: shooter.id, flight: 0.7, arc: 0.3 });
      keys.push({ t: t + 1.0, x: 13, y: 45, flight: 1.0, arc: 1 });
      jumps.push({ t: t + 0.1, player: shooter.id });
      var label = "Tir à " + shot.pts + " pts " + (shot.made ? "réussi" : "manqué") + " — " + shooter.id;
      if (shot.made) {
        score[side] += shot.pts;
        ev.push({
          t: t, type: "panier", team: side, player: shooter.id, label: label, pts: shot.pts, made: true,
          code: shot.pts + " PTS", x: spot[0], y: spot[1],
          score: score.a + " – " + score.b, board: "VBS " + score.a + " – " + score.b + " LYO"
        });
        poss.push({ t: t - dur, dur: dur, team: side });
        var inb = pickW(r, roster[opp], "ast");
        keys.push({ t: t + 3.5, player: inb.id, flight: 1.2, arc: 0.3 });
        side = opp;
        t += between(r, 4, 10);
      } else {
        ev.push({ t: t, type: "tir", team: side, player: shooter.id, label: label, pts: shot.pts, made: false, x: spot[0], y: spot[1] });
        var offensive = r() < 0.28 && pools[side].length > 0;
        var rt = offensive ? side : opp;
        var reb = pickW(r, roster[rt], "reb");
        ev.push({ t: t + 1.4, type: "rebond", team: rt, player: reb.id, offensive: offensive, label: "Rebond " + (offensive ? "offensif" : "défensif") + " — " + reb.id });
        keys.push({ t: t + 1.4, player: reb.id, flight: 0.4, arc: 0.4 });
        jumps.push({ t: t + 1.35, player: reb.id });
        poss.push({ t: t - dur, dur: dur, team: side });
        t += 1.4;
        if (!offensive) { side = opp; t += between(r, 2, 5); } else { t += between(r, 0.5, 1.5); }
      }
    }
    scaleAll(ds, [ev, keys, jumps, poss], t);
    fillKeys(ds, r);
    finalize(ds, r);

    /* Statistiques d'équipe déduites des événements */
    var S = { a: {}, b: {} };
    ["a", "b"].forEach(function (tm) {
      var s = S[tm];
      var mine = ds.events.filter(function (e) { return e.team === tm; });
      function count(fn) { return mine.filter(fn).length; }
      s.att2 = count(function (e) { return (e.type === "panier" || e.type === "tir") && e.pts === 2; });
      s.made2 = count(function (e) { return e.type === "panier" && e.pts === 2; });
      s.att3 = count(function (e) { return (e.type === "panier" || e.type === "tir") && e.pts === 3; });
      s.made3 = count(function (e) { return e.type === "panier" && e.pts === 3; });
      s.attFt = count(function (e) { return e.type === "lf"; });
      s.madeFt = count(function (e) { return e.type === "lf" && e.made; });
      s.fouls = count(function (e) { return e.type === "faute"; });
      s.points = s.made2 * 2 + s.made3 * 3 + s.madeFt;
      s.rebOff = count(function (e) { return e.type === "rebond" && e.offensive; });
      s.rebDef = count(function (e) { return e.type === "rebond" && !e.offensive; });
      s.assists = count(function (e) { return e.type === "passe"; });
      s.steals = count(function (e) { return e.type === "possession" && e.label.indexOf("Interception") === 0; });
      s.turnovers = ds.events.filter(function (e) {
        return e.type === "possession" && ((e.team === tm && e.label.indexOf("Perte") === 0) || (e.team !== tm && e.label.indexOf("Interception") === 0));
      }).length;
      var ps = poss.filter(function (p) { return p.team === tm; });
      s.possessions = ps.length;
      s.possAvg = ps.reduce(function (acc, p) { return acc + p.dur; }, 0) / ps.length;
      s.possLongest = ps.reduce(function (m, p) { return p.dur > m.dur ? p : m; }, ps[0]);
    });
    S.a.passes = 238; S.a.passesOk = 0.91;
    S.b.passes = 221; S.b.passesOk = 0.88;
    ds.stats = S;
    ds.score = { a: S.a.points, b: S.b.points, text: S.a.points + " – " + S.b.points, detail: "Fin du 4e quart-temps" };
    return ds;
  }

  /* ======================================================================
     FOOTBALL - R1, FC Croix-Rousse 2 - 1 AS Saint-Priest
     ====================================================================== */
  function buildFoot() {
    var r = rng(9001);
    var ds = make("foot", {
      title: "R1 – FC Croix-Rousse vs AS Saint-Priest",
      date: "8 nov. 2026", dateISO: "2026-11-08", duration: 5692,
      teams: { a: { name: "FC Croix-Rousse", short: "FCC" }, b: { name: "AS Saint-Priest", short: "ASP" } },
      board0: "FCC 0 – 0 ASP",
      eventTypes: [
        { key: "but", label: "Buts", code: "BUT" },
        { key: "tir", label: "Tirs", code: "TIR" },
        { key: "passe", label: "Passes clés", code: "PAS" },
        { key: "recup", label: "Récupérations", code: "REC" },
        { key: "surface", label: "Entrées dans la surface", code: "SUR" }
      ]
    });
    var G = { pas: 0.2, rec: 0.3, sur: 0, tir: 0 };
    var D = { pas: 0.6, rec: 2, sur: 0.15, tir: 0.15 };
    var M = { pas: 2, rec: 1.4, sur: 0.7, tir: 0.6 };
    var F = { pas: 0.8, rec: 0.4, sur: 2, tir: 2 };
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
      P("J22", 9, "Sofiane Kaci", "Avant-centre", "b", [68, 45], F)
    ]);
    var roster = { a: team(ds, "a"), b: team(ds, "b") };
    var gk = { a: ds.byId.J1, b: ds.byId.J12 };
    var ev = ds.events, keys = ds.ballKeys, jumps = ds.jumpList;
    var Dur = ds.duration;
    var goals = [
      { f: 0.24, team: "a", scorer: "J9", assist: "J10" },
      { f: 0.58, team: "b", scorer: "J22", assist: "J19" },
      { f: 0.79, team: "a", scorer: "J10", assist: "J7" }
    ];
    var score = { a: 0, b: 0 };
    function goalX(tm) { return tm === "a" ? 153 : 7; }
    function boxX(tm) { return tm === "a" ? between(r, 128, 146) : between(r, 14, 32); }

    var t = 40, gi = 0;
    while (t < Dur - 60) {
      if (gi < goals.length && t >= goals[gi].f * Dur) {
        var g = goals[gi++];
        ev.push({ t: t - 7, type: "passe", team: g.team, player: g.assist, label: "Passe clé — " + g.assist + " pour " + g.scorer });
        keys.push({ t: t - 7, player: g.assist, flight: 0.8, arc: 0.3 });
        ev.push({ t: t - 4, type: "surface", team: g.team, player: g.scorer, label: "Entrée dans la surface — " + g.scorer, x: boxX(g.team), y: between(r, 32, 58) });
        keys.push({ t: t - 4, player: g.scorer, flight: 1.4, arc: 0.4 });
        score[g.team]++;
        ev.push({
          t: t, type: "but", team: g.team, player: g.scorer, label: "But — " + g.scorer + " (passe de " + g.assist + ")",
          x: boxX(g.team), y: between(r, 34, 56), onTarget: true,
          score: score.a + " – " + score.b, board: "FCC " + score.a + " – " + score.b + " ASP"
        });
        keys.push({ t: t, player: g.scorer, flight: 0.6, arc: 0.2 });
        keys.push({ t: t + 0.9, x: goalX(g.team), y: between(r, 41, 49), flight: 0.9, arc: 0.4 });
        keys.push({ t: t + 45, x: 80, y: 45, flight: 1.5, arc: 0.3 });
        keys.push({ t: t + 48, player: other(g.team) === "a" ? "J9" : "J22", flight: 0.5, arc: 0 });
        t += 70;
        continue;
      }
      var side = r() < 0.58 ? "a" : "b";
      var opp = other(side);
      var roll = r();
      var type = roll < 0.34 ? "passe" : roll < 0.64 ? "recup" : roll < 0.84 ? "surface" : "tir";
      var actor;
      if (type === "passe") {
        actor = pickW(r, roster[side], "pas");
        var recv = pickW(r, roster[side].filter(function (p) { return p !== actor; }), "sur");
        ev.push({ t: t, type: "passe", team: side, player: actor.id, label: "Passe clé — " + actor.id + " pour " + recv.id });
        keys.push({ t: t, player: actor.id, flight: 0.8, arc: 0.3 });
        keys.push({ t: t + 1.4, player: recv.id, flight: 1.4, arc: 0.4 });
      } else if (type === "recup") {
        actor = pickW(r, roster[side], "rec");
        ev.push({ t: t, type: "recup", team: side, player: actor.id, label: "Récupération — " + actor.id, x: position(ds, actor, t)[0] });
        keys.push({ t: t, player: actor.id, flight: 0.7, arc: 0.2 });
        if (r() < 0.3) jumps.push({ t: t, player: actor.id });
      } else if (type === "surface") {
        actor = pickW(r, roster[side], "sur");
        ev.push({ t: t, type: "surface", team: side, player: actor.id, label: "Entrée dans la surface — " + actor.id, x: boxX(side), y: between(r, 28, 62) });
        keys.push({ t: t, player: actor.id, flight: 1.0, arc: 0.3 });
      } else {
        actor = pickW(r, roster[side], "tir");
        var o = r();
        var outcome = o < 0.42 ? "cadré (arrêt du gardien)" : o < 0.82 ? "non cadré" : "contré";
        ev.push({
          t: t, type: "tir", team: side, player: actor.id, label: "Tir " + outcome + " — " + actor.id,
          onTarget: o < 0.42, blocked: o >= 0.82, x: boxX(side) + (r() < 0.4 ? (side === "a" ? -14 : 14) : 0), y: between(r, 24, 66)
        });
        keys.push({ t: t, player: actor.id, flight: 0.8, arc: 0.3 });
        keys.push({ t: t + 0.9, x: goalX(side), y: between(r, 36, 54), flight: 0.9, arc: 0.5 });
        keys.push({ t: t + 4, player: gk[opp].id, flight: 1.0, arc: 0.3 });
        if (r() < 0.25) jumps.push({ t: t, player: actor.id });
      }
      t += between(r, 22, 58);
    }
    fillKeys(ds, r);
    finalize(ds, r);

    var S = { a: {}, b: {} };
    ["a", "b"].forEach(function (tm) {
      var mine = ds.events.filter(function (e) { return e.team === tm; });
      function count(fn) { return mine.filter(fn).length; }
      var s = S[tm];
      s.goals = count(function (e) { return e.type === "but"; });
      s.shots = count(function (e) { return e.type === "tir" || e.type === "but"; });
      s.onTarget = count(function (e) { return (e.type === "tir" && e.onTarget) || e.type === "but"; });
      s.blocked = count(function (e) { return e.type === "tir" && e.blocked; });
      s.keyPasses = count(function (e) { return e.type === "passe"; });
      s.recoveries = count(function (e) { return e.type === "recup"; });
      s.boxEntries = count(function (e) { return e.type === "surface"; });
      /* Récupérations par tiers (dans le sens d'attaque de l'équipe) */
      var thirds = [0, 0, 0];
      mine.filter(function (e) { return e.type === "recup"; }).forEach(function (e) {
        var x = tm === "a" ? e.x : 160 - e.x;
        thirds[x < 56 ? 0 : x < 104 ? 1 : 2]++;
      });
      s.recThirds = thirds;
    });
    S.a.passes = 412; S.a.passesOk = 0.84; S.a.possession = 58; S.a.zones = [21, 47, 32];
    S.b.passes = 318; S.b.passesOk = 0.77; S.b.possession = 42; S.b.zones = [30, 46, 24];
    ds.stats = S;
    ds.score = { a: 2, b: 1, text: "2 – 1", detail: "Fin du match" };
    return ds;
  }

  /* ======================================================================
     VOLLEY - N3 féminine, Villeurbanne 2 sets à 1 Chambéry (4e set en cours)
     ====================================================================== */
  function buildVolley() {
    var r = rng(4242);
    var ds = make("volley", {
      title: "N3 féminine – Villeurbanne vs Chambéry",
      date: "1 nov. 2026", dateISO: "2026-11-01", duration: 6485,
      teams: { a: { name: "Villeurbanne", short: "VIL" }, b: { name: "Chambéry", short: "CHA" } },
      board0: "VIL 0 – 0 CHA   0-0",
      eventTypes: [
        { key: "point", label: "Points", code: "PT" },
        { key: "service", label: "Services", code: "SER" },
        { key: "reception", label: "Réceptions", code: "RÉC" },
        { key: "attaque", label: "Attaques", code: "ATT" }
      ]
    });
    var SET = { srv: 1, rec: 0.2, att: 0.4, blk: 0.6 };
    var R4 = { srv: 1, rec: 3, att: 3, blk: 1 };
    var MB = { srv: 1, rec: 0.3, att: 2, blk: 3 };
    var OPP = { srv: 1, rec: 0.4, att: 3.5, blk: 1.5 };
    var LIB = { srv: 0, rec: 4, att: 0, blk: 0 };
    addPlayers(ds, [
      P("J2", 2, "Camille Dubois", "Passeuse", "a", [52, 62], SET),
      P("J5", 5, "Inès Moreau", "Réceptionneuse-attaquante", "a", [46, 28], R4),
      P("J7", 7, "Manon Petit", "Centrale", "a", [72, 45], MB),
      P("J9", 9, "Sarah Bernard", "Pointue", "a", [72, 64], OPP),
      P("J11", 11, "Chloé Laurent", "Réceptionneuse-attaquante", "a", [72, 26], R4),
      P("J14", 14, "Jade Simon", "Libéro", "a", [44, 45], LIB),
      P("J1", 1, "Emma Rousseau", "Passeuse", "b", [108, 28], SET),
      P("J4", 4, "Lina Fournier", "Réceptionneuse-attaquante", "b", [114, 62], R4),
      P("J6", 6, "Zoé Girard", "Centrale", "b", [88, 45], MB),
      P("J10", 10, "Louise Bonnet", "Pointue", "b", [88, 26], OPP),
      P("J12", 12, "Clara Dupont", "Réceptionneuse-attaquante", "b", [88, 64], R4),
      P("J17", 17, "Anaïs Muller", "Libéro", "b", [116, 45], LIB)
    ]);
    var roster = { a: team(ds, "a"), b: team(ds, "b") };
    var servers = {
      a: roster.a.filter(function (p) { return p.role !== "Libéro"; }),
      b: roster.b.filter(function (p) { return p.role !== "Libéro"; })
    };
    var setter = { a: ds.byId.J2, b: ds.byId.J1 };
    var short = { a: "VIL", b: "CHA" };
    function poste(p) {
      if ((p.role === "Pointue" || p.role === "Réceptionneuse-attaquante") && r() < 0.15) return "Arrière";
      return { "Pointue": "Poste 2", "Centrale": "Poste 3", "Réceptionneuse-attaquante": "Poste 4", "Passeuse": "2e main" }[p.role] || "Poste 4";
    }
    function landX(tm) { return tm === "a" ? between(r, 36, 76) : between(r, 84, 124); }

    var ev = ds.events, keys = ds.ballKeys, jumps = ds.jumpList;
    var rallies = [];
    var sets = [[25, 21], [23, 25], [25, 19], [18, 15]];
    var setsWon = { a: 0, b: 0 };
    var rot = { a: 0, b: 0 };
    var passes = { a: 0, b: 0 };
    var t = 20, ri = 0;

    sets.forEach(function (target, s) {
      var complete = s < 3;
      var seq = [], i;
      for (i = 0; i < target[0]; i++) seq.push("a");
      for (i = 0; i < target[1]; i++) seq.push("b");
      shuffle(r, seq);
      var winner = target[0] > target[1] ? "a" : "b";
      if (complete) {
        var li = seq.lastIndexOf(winner);
        seq[li] = seq[seq.length - 1];
        seq[seq.length - 1] = winner;
      }
      var pts = { a: 0, b: 0 };
      var serveTeam = s % 2 === 0 ? "a" : "b";

      seq.forEach(function (w) {
        ri++;
        var t0 = t, tt = t;
        var server = servers[serveTeam][rot[serveTeam] % servers[serveTeam].length];
        var recvTeam = other(serveTeam);
        var jumpServe = r() < 0.5;
        ev.push({ t: t, ri: ri, type: "service", team: serveTeam, player: server.id, label: "Service " + (jumpServe ? "smashé" : "flottant") + " — " + server.id });
        keys.push({ t: t, ri: ri, player: server.id, flight: 0.6, arc: 0.3 });
        if (jumpServe) jumps.push({ t: t, ri: ri, player: server.id });

        var endLabel, endPlayer, endTeam, endCode;
        if (w === serveTeam && r() < 0.1) {
          tt += 1.3;
          endLabel = "Point " + short[w] + " — ace " + server.id;
          endPlayer = server.id; endTeam = serveTeam; endCode = "ACE";
        } else if (w !== serveTeam && r() < 0.14) {
          tt += 1.3;
          endLabel = "Point " + short[w] + " — faute de service " + server.id;
          endPlayer = server.id; endTeam = serveTeam;
        } else {
          tt += 1.3;
          var rec = pickW(r, roster[recvTeam], "rec");
          ev.push({ t: tt, ri: ri, type: "reception", team: recvTeam, player: rec.id, label: "Réception — " + rec.id });
          keys.push({ t: tt, ri: ri, player: rec.id, flight: 1.3, arc: 0.9 });
          var nAtt = 1 + (r() < 0.4 ? 1 : 0) + (r() < 0.2 ? 1 : 0) + (r() < 0.08 ? 2 : 0);
          var attTeam = recvTeam;
          var att = null;
          for (var k = 0; k < nAtt; k++) {
            var st = setter[attTeam];
            tt += 1.2;
            keys.push({ t: tt, ri: ri, player: st.id, flight: 1.2, arc: 0.6 });
            passes[attTeam]++;
            if (r() < 0.4) jumps.push({ t: tt, ri: ri, player: st.id });
            att = pickW(r, roster[attTeam], "att");
            tt += 1.1;
            var last = k === nAtt - 1;
            var po = poste(att);
            ev.push({
              t: tt, ri: ri, type: "attaque", team: attTeam, player: att.id, poste: po,
              label: "Attaque " + (po === "Arrière" ? "de l'arrière" : po === "2e main" ? "en 2e main" : "au " + po.toLowerCase()) + " — " + att.id,
              kill: last && attTeam === w, error: last && attTeam !== w
            });
            keys.push({ t: tt, ri: ri, player: att.id, flight: 1.1, arc: 0.8 });
            jumps.push({ t: tt, ri: ri, player: att.id });
            if (r() < 0.5) jumps.push({ t: tt + 0.15, ri: ri, player: pickW(r, roster[other(attTeam)], "blk").id });
            if (!last) {
              var dig = pickW(r, roster[other(attTeam)], "rec");
              tt += 1.0;
              keys.push({ t: tt, ri: ri, player: dig.id, flight: 0.6, arc: 0.4 });
              attTeam = other(attTeam);
            }
          }
          if (attTeam === w) {
            endLabel = "Point " + short[w] + " — attaque gagnante " + att.id;
            endPlayer = att.id; endTeam = w;
          } else if (r() < 0.5) {
            var blocker = pickW(r, roster[w], "blk");
            endLabel = "Point " + short[w] + " — contre " + blocker.id;
            endPlayer = blocker.id; endTeam = w;
            jumps.push({ t: tt + 0.1, ri: ri, player: blocker.id });
          } else {
            endLabel = "Point " + short[w] + " — faute d'attaque " + att.id;
            endPlayer = att.id; endTeam = attTeam;
          }
        }
        tt += 0.7;
        pts[w]++;
        ev.push({
          t: tt, ri: ri, type: "point", team: endTeam, player: endPlayer, label: endLabel, code: endCode, winner: w,
          score: "Set " + (s + 1) + " · " + pts.a + "-" + pts.b,
          board: "VIL " + setsWon.a + " – " + setsWon.b + " CHA   " + pts.a + "-" + pts.b
        });
        keys.push({ t: tt, ri: ri, x: landX(other(w)), y: between(r, 22, 68), flight: 0.7, arc: 0.4 });
        rallies.push({ t: t0, ri: ri, dur: tt - t0, set: s + 1 });
        if (w !== serveTeam) { rot[w]++; serveTeam = w; }
        t = tt + between(r, 16, 28);
      });
      if (complete) {
        setsWon[winner]++;
        t += 150;
        /* Le tableau d'affichage passe au set suivant */
        var lastPoint = ev[ev.length - 1];
        lastPoint.board = "VIL " + setsWon.a + " – " + setsWon.b + " CHA   0-0";
        lastPoint.label += " · gain du set " + (s + 1);
      }
    });
    stretchGaps(ds, [ev, keys, jumps, rallies], t, ri);
    finalize(ds, r);

    var S = { a: {}, b: {} };
    ["a", "b"].forEach(function (tm) {
      var mine = ds.events.filter(function (e) { return e.team === tm; });
      function count(fn) { return mine.filter(fn).length; }
      var s = S[tm];
      s.serves = count(function (e) { return e.type === "service"; });
      s.aces = count(function (e) { return e.type === "point" && e.code === "ACE"; });
      s.serveErrors = count(function (e) { return e.type === "point" && e.label.indexOf("faute de service") !== -1; });
      s.receptions = count(function (e) { return e.type === "reception"; });
      s.attacks = count(function (e) { return e.type === "attaque"; });
      s.kills = count(function (e) { return e.type === "attaque" && e.kill; });
      s.attackErrors = count(function (e) { return e.type === "attaque" && e.error; });
      s.passes = passes[tm];
      s.points = ds.events.filter(function (e) { return e.type === "point" && e.winner === tm; }).length;
      s.byPoste = {};
      ["Poste 4", "Poste 3", "Poste 2", "Arrière", "2e main"].forEach(function (po) {
        var list = mine.filter(function (e) { return e.type === "attaque" && e.poste === po; });
        s.byPoste[po] = { n: list.length, kills: list.filter(function (e) { return e.kill; }).length };
      });
    });
    S.a.recPositive = 0.61; S.b.recPositive = 0.54;
    var longest = rallies.reduce(function (m, x) { return x.dur > m.dur ? x : m; }, rallies[0]);
    ds.stats = S;
    ds.rallies = rallies;
    ds.rallyStats = {
      count: rallies.length,
      avg: rallies.reduce(function (a, x) { return a + x.dur; }, 0) / rallies.length,
      longest: longest
    };
    ds.score = {
      a: 2, b: 1, text: "2 – 1", sets: sets,
      detail: "Sets : 25-21, 23-25, 25-19 · 4e set en cours 18-15"
    };
    return ds;
  }

  /* ======================================================================
     TENNIS - Demi-finale interclubs, Roux 6-3 4-4 Haddad, jeu en cours
     ====================================================================== */
  function buildTennis() {
    var r = rng(777);
    var ds = make("tennis", {
      title: "Tournoi interclubs – demi-finale simple messieurs",
      date: "26 oct. 2026", dateISO: "2026-10-26", duration: 4360,
      teams: { a: { name: "Antoine Roux", short: "ROUX" }, b: { name: "Karim Haddad", short: "HADDAD" } },
      board0: "ROUX 0 · HADDAD 0",
      eventTypes: [
        { key: "service", label: "Services", code: "SER" },
        { key: "gagnant", label: "Coups gagnants", code: "GAG" },
        { key: "faute", label: "Fautes directes", code: "FD" },
        { key: "fin", label: "Fins d'échange", code: "FIN" }
      ]
    });
    addPlayers(ds, [
      P("J1", 1, "Antoine Roux", "Droitier, revers à deux mains", "a", [20, 45], {}),
      P("J2", 2, "Karim Haddad", "Gaucher, revers à une main", "b", [140, 45], {})
    ]);
    var pl = { a: ds.byId.J1, b: ds.byId.J2 };
    var PTS = ["0", "15", "30", "40"];
    var DIRS = { a: [0.38, 0.2, 0.42], b: [0.5, 0.15, 0.35] };
    var DIR_LABEL = ["large", "au corps", "dans le T"];

    function gamePoints(w) {
      var l = other(w), arr = [], k = Math.floor(r() * 3), i;
      for (i = 0; i < 3; i++) arr.push(w);
      for (i = 0; i < k; i++) arr.push(l);
      shuffle(r, arr);
      arr.push(w);
      return arr;
    }
    var s1 = shuffle(r, ["a", "a", "a", "a", "a", "b", "b", "b"]); s1.push("a");
    var s2 = shuffle(r, ["a", "a", "a", "a", "b", "b", "b", "b"]);
    var plan = [];
    s1.forEach(function (w) { plan.push({ set: 0, points: gamePoints(w) }); });
    s2.forEach(function (w) { plan.push({ set: 1, points: gamePoints(w) }); });
    plan.push({ set: 1, current: true, points: ["b", "a", "b", "a", "b"] });

    var ev = ds.events, keys = ds.ballKeys, jumps = ds.jumpList;
    var rallies = [], hits = [], bounces = [];
    var serve = { a: { n: 0, first: 0, dirs: [0, 0, 0] }, b: { n: 0, first: 0, dirs: [0, 0, 0] } };
    var strokes = { a: { cd: 0, rv: 0 }, b: { cd: 0, rv: 0 } };
    var net = { a: { n: 0, won: 0 }, b: { n: 0, won: 0 } };
    var games = [{ a: 0, b: 0 }, { a: 0, b: 0 }];
    var t = 30, ri = 0, pointInGame = 0;

    function board(gp, setIdx) {
      var played = games.slice(0, setIdx + 1);
      var a = played.map(function (g) { return g.a; }).join(" ");
      var b = played.map(function (g) { return g.b; }).join(" ");
      return "ROUX " + a + " · HADDAD " + b + (gp ? " · " + gp : "");
    }
    function bounceOn(tm, service, deuceSide) {
      /* tm = côté où rebondit la balle */
      if (service) {
        var bx = tm === "b" ? between(r, 82, 112) : between(r, 48, 78);
        var by = deuceSide ? between(r, 46, 69) : between(r, 21, 44);
        return [bx, by];
      }
      var deep = r() < 0.6;
      var x = tm === "b" ? (deep ? between(r, 120, 141) : between(r, 84, 120)) : (deep ? between(r, 19, 40) : between(r, 40, 76));
      return [x, between(r, 14, 76)];
    }

    plan.forEach(function (game, gi) {
      var server = gi % 2 === 0 ? "a" : "b";
      var recv = other(server);
      var gp = { a: 0, b: 0 };
      pointInGame = 0;
      game.points.forEach(function (pw, pi) {
        ri++;
        var t0 = t, tt = t;
        var sp = pl[server];
        var dw = DIRS[server], dr = r();
        var dir = dr < dw[0] ? 0 : dr < dw[0] + dw[1] ? 1 : 2;
        var first = r() < 0.62;
        serve[server].n++;
        if (first) serve[server].first++;
        serve[server].dirs[dir]++;
        ev.push({ t: t, ri: ri, type: "service", team: server, player: sp.id, dir: dir, first: first,
          label: "Service " + (first ? "1re" : "2e") + " balle " + DIR_LABEL[dir] + " — " + sp.id });
        keys.push({ t: t, ri: ri, player: sp.id, flight: 0.5, arc: 0.6 });
        jumps.push({ t: t + 0.1, ri: ri, player: sp.id });
        bounces.push({ team: server, p: bounceOn(recv, true, pointInGame % 2 === 0), serve: true });

        var shots, endType, endLabel, endPlayer, endCode;
        if (pw === server && r() < 0.09) {
          shots = 1; tt += 0.9;
          endType = "gagnant"; endCode = "ACE"; endLabel = "Ace — " + sp.id; endPlayer = sp.id;
        } else if (pw !== server && r() < 0.05) {
          shots = 1; tt += 3;
          endType = "faute"; endCode = "DF"; endLabel = "Double faute — " + sp.id; endPlayer = sp.id;
        } else {
          shots = 2 + Math.min(20, Math.floor(-Math.log(1 - r()) * 3.6));
          for (var k = 1; k < shots; k++) {
            tt += between(r, 1.1, 1.4);
            var hitter = k % 2 === 0 ? server : recv;
            keys.push({ t: tt, ri: ri, player: pl[hitter].id, flight: 1.1, arc: 0.5 });
            strokes[hitter][r() < 0.57 ? "cd" : "rv"]++;
            hits.push({ t: tt, ri: ri, player: pl[hitter].id });
            bounces.push({ team: hitter, p: bounceOn(other(hitter), false) });
          }
          var loser = other(pw);
          var ro = r();
          var wing = r() < 0.6 ? "coup droit" : "revers";
          if (ro < 0.3) {
            endType = "gagnant"; endLabel = "Coup gagnant en " + wing + " — " + pl[pw].id; endPlayer = pl[pw].id;
          } else if (ro < 0.68) {
            endType = "faute"; endLabel = "Faute directe en " + wing + " — " + pl[loser].id; endPlayer = pl[loser].id;
          } else {
            endType = "fin"; endLabel = "Fin d'échange — point " + pl[pw].id + " (faute provoquée)"; endPlayer = pl[pw].id;
          }
          if (shots >= 4 && r() < 0.18) {
            var ap = r() < 0.5 ? server : recv;
            net[ap].n++;
            if (ap === pw) net[ap].won++;
          }
        }
        tt += 0.8;
        gp[pw]++;
        pointInGame++;
        var lastOfGame = !game.current && pi === game.points.length - 1;
        var scoreText, boardText;
        if (lastOfGame) {
          games[game.set][pw]++;
          scoreText = "Set " + (game.set + 1) + " · " + games[game.set].a + "-" + games[game.set].b;
          boardText = board("", game.set);
        } else {
          var pts = PTS[Math.min(3, gp.a)] + "-" + PTS[Math.min(3, gp.b)];
          scoreText = "Set " + (game.set + 1) + " · " + games[game.set].a + "-" + games[game.set].b + " · " + pts;
          boardText = board(pts, game.set);
        }
        ev.push({ t: tt, ri: ri, type: endType, team: ds.byId[endPlayer].team, player: endPlayer, label: endLabel, code: endCode,
          winner: pw, score: scoreText, board: boardText });
        keys.push({ t: tt, ri: ri, x: pw === "a" ? between(r, 100, 150) : between(r, 10, 60), y: between(r, 8, 82), flight: 0.8, arc: 0.3 });
        rallies.push({ t: t0, ri: ri, dur: tt - t0, shots: shots });
        t = tt + between(r, 20, 30);
      });
      if (gi % 2 === 0 && gi > 0) t += 75;
      if (game.set === 0 && gi === s1.length - 1) t += 120;
    });
    stretchGaps(ds, [ev, keys, jumps, rallies, hits], t, ri);
    finalize(ds, r);

    var S = { a: {}, b: {} };
    ["a", "b"].forEach(function (tm) {
      var id = pl[tm].id;
      var s = S[tm];
      s.serves = serve[tm].n;
      s.firstPct = serve[tm].first / serve[tm].n;
      s.dirs = serve[tm].dirs;
      s.aces = ds.events.filter(function (e) { return e.player === id && e.code === "ACE"; }).length;
      s.doubleFaults = ds.events.filter(function (e) { return e.player === id && e.code === "DF"; }).length;
      s.winners = ds.events.filter(function (e) { return e.player === id && e.type === "gagnant"; }).length;
      s.unforced = ds.events.filter(function (e) { return e.player === id && e.type === "faute" && e.code !== "DF"; }).length;
      s.forehands = strokes[tm].cd;
      s.backhands = strokes[tm].rv;
      s.net = net[tm];
      s.pointsWon = ds.events.filter(function (e) { return e.winner === tm; }).length;
    });
    var longest = rallies.reduce(function (m, x) { return x.dur > m.dur ? x : m; }, rallies[0]);
    ds.stats = S;
    ds.rallies = rallies;
    ds.hits = hits;
    ds.bounces = bounces;
    ds.rallyStats = {
      count: rallies.length,
      avg: rallies.reduce(function (a, x) { return a + x.dur; }, 0) / rallies.length,
      avgShots: rallies.reduce(function (a, x) { return a + x.shots; }, 0) / rallies.length,
      longest: longest
    };
    ds.score = {
      text: "6-3 · 4-4", detail: "2e set en cours · jeu en cours 40-30, Haddad au service",
      sets: [[6, 3], [4, 4]], game: "40-30"
    };
    return ds;
  }

  var BUILDERS = { basket: buildBasket, foot: buildFoot, volley: buildVolley, tennis: buildTennis };
  var CACHE = {};

  function get(sport) {
    if (!BUILDERS[sport]) sport = "basket";
    if (!CACHE[sport]) CACHE[sport] = BUILDERS[sport]();
    return CACHE[sport];
  }

  window.Demo = {
    ORDER: ["basket", "foot", "volley", "tennis"],
    get: get,
    position: position,
    jumpZ: jumpZ,
    ball: ball,
    boardAt: boardAt,
    scoreAt: scoreAt,
    lastIndexAtOrBefore: lastIndexAtOrBefore,
    rng: rng,
    hash: hash
  };
})();
