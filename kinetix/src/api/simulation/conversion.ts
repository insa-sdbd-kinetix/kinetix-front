/* Réponses simulées du contrat d'API, calculées à partir des jeux de
   démonstration. Une analyse dont l'extrait n'a pas la durée du jeu de démo
   y est ramenée par un facteur d'échelle (tracking.html : scale =
   duration / ds.duration, modelT(t) = t / scale) : toutes les réponses
   expriment les temps dans le repère de l'extrait. */

import { ErreurApi } from "../client";
import type {
  Analyse,
  CarteChaleur,
  Equipe,
  Evenement,
  JournalEvenements,
  Participants,
  PhysiqueEquipe,
  PhysiqueGlobale,
  Point3D,
  Score,
  SegmentTracking,
  Specifique,
  Statistiques,
  StatistiquesEchanges,
  StatistiquesJoueur,
  StatsEquipeBasket,
  StatsEquipeFoot,
  StatsEquipeVolley,
  StatsJoueurTennis,
  TirCarte,
  Trajectoire,
  TypeEvenement,
} from "../types";
import { POSTES_ATTAQUE, type PosteAttaque } from "../types";
import { analyseSimulee } from "./catalogue";
import { jeuDemo, type JeuDemo } from "./jeux";
import {
  ball,
  jumpZ,
  position,
  type EvenementDemo,
  type JoueurDemo,
} from "./modele";
import { hash, rng } from "./outils";

/** Images par seconde des segments de tracking. */
export const FREQUENCE_TRACKING = 10;
/** Durée maximale d'un segment de tracking, en secondes. */
export const DUREE_MAX_SEGMENT = 60;
/** Durée maximale d'une trajectoire, en secondes (limite de donnees-specifiques.html). */
export const DUREE_MAX_TRAJECTOIRE = 120;

interface Contexte {
  analyse: Analyse;
  ds: JeuDemo;
  /** Durée de l'extrait / durée du jeu de démo. */
  echelle: number;
}

function contexte(analyseId: string): Contexte {
  const analyse = analyseSimulee(analyseId);
  const ds = jeuDemo(analyse.sport);
  return { analyse, ds, echelle: analyse.duree / ds.duration };
}

function joueurDemo(c: Contexte, joueurId: string): JoueurDemo {
  const p = Object.hasOwn(c.ds.byId, joueurId)
    ? c.ds.byId[joueurId]
    : undefined;
  if (!p)
    throw new ErreurApi(
      404,
      "Joueur introuvable dans cette analyse.",
      "joueur_introuvable",
    );
  return p;
}

const arrondi = (v: number, decimales: number) => {
  const f = 10 ** decimales;
  return Math.round(v * f) / f;
};

/* ---- Participants et événements ----------------------------------------- */

export function participantsSimules(analyseId: string): Participants {
  const c = contexte(analyseId);
  return {
    analyseId,
    equipes: {
      a: { nom: c.ds.teams.a.name, court: c.ds.teams.a.short },
      b: { nom: c.ds.teams.b.name, court: c.ds.teams.b.short },
    },
    joueurs: c.ds.players.map((p) => ({
      id: p.id,
      numero: p.num,
      nom: p.name,
      poste: p.role,
      equipe: p.team,
      confiance: p.conf,
    })),
    metresParUnite: c.ds.mPerUnit,
  };
}

function versEvenement(e: EvenementDemo, echelle: number): Evenement {
  return {
    indice: e.i ?? 0,
    t: e.t * echelle,
    type: e.type,
    code: e.code ?? e.type.toUpperCase(),
    libelle: e.label,
    equipe: e.team,
    joueurId: e.player,
    majeur: e.major === true,
    score: e.score ?? null,
    tableau: e.board ?? null,
  };
}

function typesEvenements(ds: JeuDemo): TypeEvenement[] {
  return ds.eventTypes.map((ty) => ({
    cle: ty.key,
    libelle: ty.label,
    code: ty.code,
    nombre: ty.count ?? 0,
  }));
}

export function journalSimule(analyseId: string): JournalEvenements {
  const c = contexte(analyseId);
  return {
    analyseId,
    types: typesEvenements(c.ds),
    evenements: c.ds.events.map((e) => versEvenement(e, c.echelle)),
    tableauInitial: c.ds.board0,
  };
}

/* ---- Tracking ------------------------------------------------------------ */

export function segmentSimule(
  analyseId: string,
  debut: number,
  fin: number,
): SegmentTracking {
  const c = contexte(analyseId);
  if (
    !Number.isFinite(debut) ||
    !Number.isFinite(fin) ||
    debut < 0 ||
    fin <= debut
  ) {
    throw new ErreurApi(
      422,
      "Fenêtre invalide : 0 ≤ debut < fin attendu.",
      "validation",
    );
  }
  if (fin - debut > DUREE_MAX_SEGMENT) {
    throw new ErreurApi(
      422,
      `Fenêtre limitée à ${DUREE_MAX_SEGMENT} s.`,
      "validation",
    );
  }
  if (debut >= c.analyse.duree) {
    throw new ErreurApi(
      422,
      "La fenêtre commence après la fin de l'extrait.",
      "validation",
    );
  }
  const finEffective = Math.min(fin, c.analyse.duree);
  const nombre = Math.ceil((finEffective - debut) * FREQUENCE_TRACKING - 1e-9);
  const images = [];
  for (let i = 0; i <= nombre; i++) {
    const t = Math.min(finEffective, debut + i / FREQUENCE_TRACKING);
    const tm = t / c.echelle;
    const joueurs: Point3D[] = c.ds.players.map((p) => {
      const pos = position(c.ds, p, tm);
      return [
        arrondi(pos[0], 2),
        arrondi(pos[1], 2),
        arrondi(jumpZ(c.ds, p, tm), 3),
      ];
    });
    const b = ball(c.ds, tm);
    images.push({
      t: arrondi(t, 3),
      joueurs,
      ballon: [arrondi(b.x, 2), arrondi(b.y, 2), arrondi(b.z, 3)] as Point3D,
    });
  }
  return {
    analyseId,
    debut,
    fin: finEffective,
    frequence: FREQUENCE_TRACKING,
    joueurs: c.ds.players.map((p) => p.id),
    images,
  };
}

/* ---- Statistiques générales --------------------------------------------- */

const somme = <T>(liste: readonly T[], fn: (x: T) => number) =>
  liste.reduce((a, x) => a + fn(x), 0);

function physiqueGlobale(ds: JeuDemo): PhysiqueGlobale {
  const phys = (p: JoueurDemo) => ds.phys[p.id];
  const plusRapide = (liste: readonly JoueurDemo[]) =>
    liste.reduce((m, p) => (phys(p).vmax > phys(m).vmax ? p : m), liste[0]);
  const equipe = (tm: Equipe) => {
    const liste = ds.players.filter((p) => p.team === tm);
    const top = plusRapide(liste);
    return {
      distanceKm: somme(liste, (p) => phys(p).distance),
      vitesseMoyenneKmh: somme(liste, (p) => phys(p).vavg) / liste.length,
      vitesseMax: { kmh: phys(top).vmax, joueurId: top.id },
    } satisfies PhysiqueEquipe;
  };
  const a = equipe("a");
  const b = equipe("b");
  const top = plusRapide(ds.players);
  return {
    distanceTotaleKm: a.distanceKm + b.distanceKm,
    plusRapide: { kmh: phys(top).vmax, joueurId: top.id },
    equipes: { a, b },
  };
}

function score(ds: JeuDemo, echelle: number): Score {
  const dernier = ds.scoreEvents[ds.scoreEvents.length - 1];
  const derniereMiseAJour = dernier
    ? { t: dernier.t * echelle, libelle: dernier.label }
    : null;
  switch (ds.sport) {
    case "basket":
    case "foot":
      return {
        a: ds.score.a,
        b: ds.score.b,
        texte: ds.score.text,
        detail: ds.score.detail,
        sets: null,
        setEnCours: null,
        jeuEnCours: null,
        derniereMiseAJour,
      };
    case "volley":
      return {
        a: ds.score.a,
        b: ds.score.b,
        texte: ds.score.text,
        detail: ds.score.detail,
        sets: ds.score.sets,
        setEnCours: ds.score.currentSet,
        jeuEnCours: null,
        derniereMiseAJour,
      };
    case "tennis":
      return {
        a: null,
        b: null,
        texte: ds.score.text,
        detail: ds.score.detail,
        sets: ds.score.sets,
        setEnCours: ds.score.currentSet,
        jeuEnCours: ds.score.game,
        derniereMiseAJour,
      };
  }
}

function tirCarte(e: EvenementDemo, echelle: number): TirCarte {
  return {
    t: e.t * echelle,
    equipe: e.team,
    joueurId: e.player,
    points: e.pts === 3 ? 3 : 2,
    reussi: e.made === true,
    x: e.x ?? 0,
    y: e.y ?? 0,
  };
}

const estTirEnJeu = (e: EvenementDemo) =>
  e.type === "panier" || e.type === "tir";

function parEquipe<T>(fn: (tm: Equipe) => T): Record<Equipe, T> {
  return { a: fn("a"), b: fn("b") };
}

export function statistiquesSimulees(analyseId: string): Statistiques {
  const c = contexte(analyseId);
  const { ds, echelle } = c;
  const communes = {
    analyseId,
    duree: c.analyse.duree,
    score: score(ds, echelle),
    nombreEvenements: ds.events.length,
    typesEvenements: typesEvenements(ds),
    physique: physiqueGlobale(ds),
  };
  switch (ds.sport) {
    case "basket":
      return {
        ...communes,
        sport: "basket",
        equipes: parEquipe((tm): StatsEquipeBasket => {
          const s = ds.stats[tm];
          return {
            points: s.points,
            tirs2: { tentes: s.att2, reussis: s.made2 },
            tirs3: { tentes: s.att3, reussis: s.made3 },
            lancersFrancs: { tentes: s.attFt, reussis: s.madeFt },
            fautes: s.fouls,
            rebondsOffensifs: s.rebOff,
            rebondsDefensifs: s.rebDef,
            passes: s.passes,
            tauxPassesReussies: s.passesOk,
            passesDecisives: s.assists,
            interceptions: s.steals,
            pertesDeBalle: s.turnovers,
            possessions: s.possessions,
            dureeMoyennePossession: s.possAvg * echelle,
            dureePossessionPlusLongue: s.possLongest.dur * echelle,
          };
        }),
        tirs: ds.events.filter(estTirEnJeu).map((e) => tirCarte(e, echelle)),
      };
    case "foot":
      return {
        ...communes,
        sport: "foot",
        equipes: parEquipe((tm): StatsEquipeFoot => {
          const s = ds.stats[tm];
          return {
            buts: s.goals,
            tirs: s.shots,
            tirsCadres: s.onTarget,
            tirsContres: s.blocked,
            passes: s.passes,
            tauxPassesReussies: s.passesOk,
            passesCles: s.keyPasses,
            recuperations: s.recoveries,
            recuperationsParTiers: s.recThirds,
            entreesSurface: s.boxEntries,
            possession: s.possession,
            zonesPossession: s.zones,
          };
        }),
      };
    case "volley": {
      const R = ds.rallyStats;
      const echanges: StatistiquesEchanges = {
        nombre: R.count,
        dureeMoyenne: R.avg * echelle,
        plusLong: { t: R.longest.t * echelle, duree: R.longest.dur * echelle },
        durees: ds.rallies.map((x) => x.dur * echelle),
      };
      return {
        ...communes,
        sport: "volley",
        equipes: parEquipe((tm): StatsEquipeVolley => {
          const s = ds.stats[tm];
          const parPoste = {} as StatsEquipeVolley["attaquesParPoste"];
          POSTES_ATTAQUE.forEach((po) => {
            parPoste[po] = {
              attaques: s.byPoste[po].n,
              gagnantes: s.byPoste[po].kills,
            };
          });
          return {
            points: s.points,
            services: s.serves,
            aces: s.aces,
            fautesService: s.serveErrors,
            receptions: s.receptions,
            tauxReceptionsPositives: s.recPositive,
            passes: s.passes,
            attaques: s.attacks,
            attaquesGagnantes: s.kills,
            fautesAttaque: s.attackErrors,
            attaquesParPoste: parPoste,
          };
        }),
        echanges,
      };
    }
    case "tennis": {
      const R = ds.rallyStats;
      return {
        ...communes,
        sport: "tennis",
        equipes: parEquipe((tm): StatsJoueurTennis => {
          const s = ds.stats[tm];
          return {
            services: s.serves,
            tauxPremieresBalles: s.firstPct,
            directionsService: s.dirs,
            aces: s.aces,
            doublesFautes: s.doubleFaults,
            coupsGagnants: s.winners,
            fautesDirectes: s.unforced,
            coupsDroits: s.forehands,
            revers: s.backhands,
            filet: { montees: s.net.n, gagnees: s.net.won },
            pointsGagnes: s.pointsWon,
          };
        }),
        echanges: {
          nombre: R.count,
          dureeMoyenne: R.avg * echelle,
          frappesMoyennes: R.avgShots,
          plusLong: {
            t: R.longest.t * echelle,
            duree: R.longest.dur * echelle,
            frappes: R.longest.shots,
          },
          durees: ds.rallies.map((x) => x.dur * echelle),
        },
        rebonds: ds.bounces.map((bn) => ({
          equipe: bn.team,
          x: bn.p[0],
          y: bn.p[1],
          service: bn.serve === true,
        })),
      };
    }
  }
}

/* ---- Statistiques d'un joueur (donnees-specifiques.html) ---------------- */

/** Carte de chaleur : échantillonnage du modèle de mouvement (1 200 points sur le jeu). */
function carteChaleur(ds: JeuDemo, p: JoueurDemo): CarteChaleur {
  const cols = 16;
  const rows = 9;
  const cells: number[] = [];
  for (let i = 0; i < cols * rows; i++) cells.push(0);
  const step = ds.duration / 1200;
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (let t = 0; t < ds.duration; t += step) {
    const pos = position(ds, p, t);
    const col = Math.min(cols - 1, Math.floor(pos[0] / 10));
    const row = Math.min(rows - 1, Math.floor(pos[1] / 10));
    cells[row * cols + col]++;
    sx += pos[0];
    sy += pos[1];
    n++;
  }
  return {
    colonnes: cols,
    lignes: rows,
    cellules: cells,
    positionMoyenne: { x: sx / n, y: sy / n },
  };
}

function specifique(
  c: Contexte,
  p: JoueurDemo,
  mine: (fn?: (e: EvenementDemo) => boolean) => EvenementDemo[],
): Specifique {
  const { ds, echelle } = c;
  switch (ds.sport) {
    case "basket": {
      const shots = mine(estTirEnJeu);
      const freeThrows = mine((e) => e.type === "lf");
      const tentatives = (list: EvenementDemo[]) => ({
        tentes: list.length,
        reussis: list.filter((e) => e.made).length,
      });
      const pointsEnJeu = mine((e) => e.type === "panier").reduce(
        (a, e) => a + (e.pts ?? 0),
        0,
      );
      const lancers = tentatives(freeThrows);
      return {
        sport: "basket",
        tirs2: tentatives(shots.filter((e) => e.pts === 2)),
        tirs3: tentatives(shots.filter((e) => e.pts === 3)),
        lancersFrancs: lancers,
        pointsEnJeu,
        points: pointsEnJeu + lancers.reussis,
        tirs: shots.map((e) => tirCarte(e, echelle)),
      };
    }
    case "foot": {
      /* Valeurs fabriquées dans la page de la maquette, même graine et même ordre */
      const r = rng(hash("foot-ind" + p.id));
      const gk = p.role === "Gardien";
      const passes = Math.round(gk ? 18 + r() * 10 : 24 + r() * 38);
      const ok = gk ? 0.68 + r() * 0.1 : 0.72 + r() * 0.2;
      const shots = mine((e) => e.type === "tir" || e.type === "but");
      const duelsN = Math.round(
        gk
          ? 2 + r() * 3
          : 3 +
              r() *
                (p.role.indexOf("central") !== -1 || p.role === "Avant-centre"
                  ? 9
                  : 4),
      );
      const duelsW = Math.round(duelsN * (0.35 + r() * 0.4));
      return {
        sport: "foot",
        passesTentees: passes,
        passesReussies: Math.round(passes * ok),
        tauxPassesReussies: ok,
        passesCles: mine((e) => e.type === "passe").length,
        tirs: shots.length,
        tirsCadres: shots.filter((e) => e.type === "but" || e.onTarget).length,
        buts: shots.filter((e) => e.type === "but").length,
        duelsAeriens: { disputes: duelsN, gagnes: duelsW },
      };
    }
    case "volley": {
      const jumps = ds.jumps[p.id] || [];
      const r = rng(hash("volley-jump" + p.id));
      const BASE: Partial<Record<string, number>> = {
        Centrale: 62,
        Pointue: 60,
        "Réceptionneuse-attaquante": 56,
        Passeuse: 44,
        Libéro: 30,
      };
      const baseH = BASE[p.role] || 50;
      const heights = jumps.map(() => baseH - 8 + r() * 16);
      const att = mine((e) => e.type === "attaque");
      const parPoste: Array<{ poste: PosteAttaque; attaques: number }> = [];
      att.forEach((e) => {
        const poste = e.poste as PosteAttaque;
        const ligne = parPoste.find((x) => x.poste === poste);
        if (ligne) ligne.attaques++;
        else parPoste.push({ poste, attaques: 1 });
      });
      return {
        sport: "volley",
        sauts: jumps.map((j, k) => ({
          t: j.t * echelle,
          hauteurCm: heights[k],
        })),
        hauteurMoyenneCm: heights.length
          ? heights.reduce((a, h) => a + h, 0) / heights.length
          : null,
        hauteurMaxCm: heights.length ? Math.max(...heights) : null,
        attaques: att.length,
        attaquesGagnantes: att.filter((e) => e.kill).length,
        fautesAttaque: att.filter((e) => e.error).length,
        attaquesParPoste: parPoste,
      };
    }
    case "tennis": {
      const hits = ds.hits.filter((h) => h.player === p.id);
      const frappes = hits.map((h) => {
        const pos = position(ds, p, h.t);
        return { t: h.t * echelle, x: pos[0], y: pos[1] };
      });
      const net = ds.stats[p.team].net;
      return {
        sport: "tennis",
        frappes,
        frappesAvant: frappes.filter((f) =>
          p.team === "a" ? f.x > 47 : f.x < 113,
        ).length,
        filet: { montees: net.n, gagnees: net.won },
      };
    }
  }
}

export function statistiquesJoueurSimulees(
  analyseId: string,
  joueurId: string,
): StatistiquesJoueur {
  const c = contexte(analyseId);
  const p = joueurDemo(c, joueurId);
  const ph = c.ds.phys[p.id];
  const mine = (fn?: (e: EvenementDemo) => boolean) =>
    c.ds.events.filter((e) => e.player === p.id && (!fn || fn(e)));
  const touches =
    c.ds.sport === "tennis"
      ? c.ds.hits.filter((h) => h.player === p.id).length +
        mine((e) => e.type === "service").length
      : (ph.touches ?? 0);
  return {
    analyseId,
    joueurId: p.id,
    physique: {
      distanceKm: ph.distance,
      vitesseMoyenneKmh: ph.vavg,
      vitesseMaxKmh: ph.vmax,
      vitesseMaxT: ph.vmaxT * c.echelle,
      changementsDirection: ph.dirChanges,
      changementsDirectionRapides: ph.dirChangesFast,
    },
    touches,
    carteChaleur: carteChaleur(c.ds, p),
    evenements: mine().map((e) => versEvenement(e, c.echelle)),
    specifique: specifique(c, p, mine),
  };
}

/** Trajectoire d'un joueur sur un intervalle (pas de 0,2 s). */
export function trajectoireSimulee(
  analyseId: string,
  joueurId: string,
  debut: number,
  fin: number,
): Trajectoire {
  const c = contexte(analyseId);
  const p = joueurDemo(c, joueurId);
  if (
    !Number.isFinite(debut) ||
    !Number.isFinite(fin) ||
    debut < 0 ||
    debut >= fin
  ) {
    throw new ErreurApi(
      422,
      "Le début doit être antérieur à la fin.",
      "validation",
    );
  }
  if (fin > c.analyse.duree)
    throw new ErreurApi(422, "La fin dépasse la durée analysée.", "validation");
  if (fin - debut > DUREE_MAX_TRAJECTOIRE) {
    throw new ErreurApi(
      422,
      `Intervalle limité à ${DUREE_MAX_TRAJECTOIRE / 60} minutes.`,
      "validation",
    );
  }
  const points: Array<readonly [number, number]> = [];
  let dist = 0;
  let prev: readonly [number, number] | null = null;
  for (let t = debut; t <= fin + 0.001; t += 0.2) {
    const pos = position(c.ds, p, t / c.echelle);
    if (prev) {
      const { x, y } = c.ds.mPerUnit;
      dist += Math.hypot((pos[0] - prev[0]) * x, (pos[1] - prev[1]) * y);
    }
    points.push(pos);
    prev = pos;
  }
  return {
    analyseId,
    joueurId: p.id,
    debut,
    fin,
    points,
    distanceM: dist,
  };
}
