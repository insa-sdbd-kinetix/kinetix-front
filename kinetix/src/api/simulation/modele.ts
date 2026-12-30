/* Modèle commun des jeux de démonstration (portage de demo-data.js) :
   structures, paramètres par sport, modèle de mouvement, mise en forme.
   Les noms reprennent ceux de la maquette pour faciliter la comparaison ;
   la conversion vers le contrat d'API est faite dans conversion.ts. */

import type { Equipe, Sport } from "../types";
import { dernierIndiceAvant } from "../../lib/tracking";
import { between, byT, clamp, hash, pick, rng, type Aleatoire } from "./outils";

export type Poids = Partial<Record<string, number>>;

export interface JoueurDemo {
  id: string;
  num: number;
  name: string;
  role: string;
  team: Equipe;
  base: readonly [number, number];
  w: Poids;
  mob: number;
  idx: number;
  w1: number;
  w2: number;
  p1: number;
  p2: number;
  conf: number;
}

export interface EvenementDemo {
  t: number;
  type: string;
  team: Equipe;
  player: string;
  label: string;
  code?: string;
  /** Basket */
  pts?: number;
  made?: boolean;
  ft?: boolean;
  offensive?: boolean;
  /** Positions (tirs, surface, récupérations) */
  x?: number;
  y?: number;
  /** Foot */
  onTarget?: boolean;
  blocked?: boolean;
  /** Volley, tennis */
  ri?: number;
  poste?: string;
  kill?: boolean;
  error?: boolean;
  winner?: Equipe;
  dir?: number;
  first?: boolean;
  /** Score et tableau d'affichage après l'événement */
  score?: string;
  board?: string;
  /** Posés par finalize() */
  i?: number;
  major?: boolean;
}

export interface CleBallon {
  t: number;
  ri?: number;
  player?: string;
  x?: number;
  y?: number;
  flight?: number;
  arc?: number;
  filler?: boolean;
}

export interface SautDemo {
  t: number;
  player: string;
  ri?: number;
}

export interface TypeEvenementDemo {
  key: string;
  label: string;
  code: string;
  count?: number;
}

export interface PhysDemo {
  distance: number;
  vavg: number;
  vmax: number;
  vmaxT: number;
  dirChanges: number;
  dirChangesFast: number;
  touches: number | null;
}

export interface Equipes {
  a: { name: string; short: string };
  b: { name: string; short: string };
}

/** Partie commune d'un jeu de démonstration, pendant et après sa construction. */
export interface JeuBase {
  sport: Sport;
  title: string;
  date: string;
  dateISO: string;
  duration: number;
  teams: Equipes;
  players: JoueurDemo[];
  byId: Record<string, JoueurDemo>;
  events: EvenementDemo[];
  ballKeys: CleBallon[];
  jumpList: SautDemo[];
  jumps: Record<string, Array<{ t: number }>>;
  eventTypes: TypeEvenementDemo[];
  board0: string;
  mPerUnit: { x: number; y: number };
  scoreEvents: EvenementDemo[];
  phys: Record<string, PhysDemo>;
}

/* ---- Paramètres par sport ------------------------------------------------ */

interface Mouvement {
  ax: number;
  ay: number;
  drift: number;
  period: number;
  bounds: readonly [number, number, number, number];
  split: boolean;
}

const MOTION: Record<Sport, Mouvement> = {
  basket: {
    ax: 9,
    ay: 7,
    drift: 18,
    period: 36,
    bounds: [10, 150, 9, 81],
    split: false,
  },
  foot: {
    ax: 8,
    ay: 7,
    drift: 22,
    period: 60,
    bounds: [10, 150, 8, 82],
    split: false,
  },
  tennis: {
    ax: 6,
    ay: 22,
    drift: 0,
    period: 36,
    bounds: [8, 152, 14, 76],
    split: true,
  },
  volley: {
    ax: 4,
    ay: 4,
    drift: 0,
    period: 36,
    bounds: [30, 130, 16, 74],
    split: true,
  },
};

/** Mètres par unité de la vue de dessus (160 x 90). */
const M_PER_UNIT: Record<Sport, { x: number; y: number }> = {
  basket: { x: 28 / 144, y: 28 / 144 },
  foot: { x: 105 / 144, y: 68 / 78 },
  volley: { x: 18 / 96, y: 18 / 96 },
  tennis: { x: 23.77 / 124, y: 23.77 / 124 },
};

type Intervalle = readonly [number, number];
const PHYS: Record<
  Sport,
  {
    dist: Intervalle;
    vavg: Intervalle;
    vmax: Intervalle;
    dirs: Intervalle;
    touches: Intervalle;
  }
> = {
  basket: {
    dist: [2.6, 3.6],
    vavg: [6.2, 7.8],
    vmax: [22, 26.4],
    dirs: [55, 95],
    touches: [25, 60],
  },
  foot: {
    dist: [8.6, 10.9],
    vavg: [5.6, 7.0],
    vmax: [27, 32.5],
    dirs: [80, 140],
    touches: [30, 70],
  },
  volley: {
    dist: [1.1, 1.9],
    vavg: [2.8, 3.9],
    vmax: [15, 19.5],
    dirs: [60, 110],
    touches: [40, 90],
  },
  tennis: {
    dist: [3.1, 3.6],
    vavg: [5.4, 6.6],
    vmax: [22.5, 25.1],
    dirs: [180, 240],
    touches: [0, 0],
  },
};

/* ---- Construction -------------------------------------------------------- */

export function P(
  id: string,
  num: number,
  name: string,
  role: string,
  team: Equipe,
  base: readonly [number, number],
  w?: Poids,
  mob?: number,
): JoueurDemo {
  return {
    id,
    num,
    name,
    role,
    team,
    base,
    w: w || {},
    mob: mob || 1,
    idx: 0,
    w1: 0,
    w2: 0,
    p1: 0,
    p2: 0,
    conf: 0,
  };
}

export function make(
  sport: Sport,
  meta: {
    title: string;
    date: string;
    dateISO: string;
    duration: number;
    teams: Equipes;
    eventTypes: TypeEvenementDemo[];
    board0: string;
  },
): JeuBase {
  return {
    sport,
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
    mPerUnit: M_PER_UNIT[sport],
    scoreEvents: [],
    phys: {},
  };
}

export function addPlayers(ds: JeuBase, list: JoueurDemo[]): void {
  list.forEach((p) => {
    p.idx = ds.players.length;
    const i = p.idx;
    p.w1 = 0.35 + (i % 4) * 0.11;
    p.w2 = 0.28 + (i % 3) * 0.13;
    p.p1 = i * 1.7;
    p.p2 = i * 2.3;
    p.conf = 99 - ((i * 7) % 8);
    ds.players.push(p);
    ds.byId[p.id] = p;
  });
}

export function team(ds: JeuBase, t: Equipe): JoueurDemo[] {
  return ds.players.filter((p) => p.team === t);
}

export function other(t: Equipe): Equipe {
  return t === "a" ? "b" : "a";
}

/* ---- Modèle de mouvement partagé ---------------------------------------- */

export function position(
  ds: JeuBase,
  p: JoueurDemo,
  t: number,
): [number, number] {
  const m = MOTION[ds.sport];
  const drift = m.drift * Math.sin((t * 2 * Math.PI) / m.period) * p.mob;
  const x = p.base[0] + drift + m.ax * p.mob * Math.sin(p.w1 * t + p.p1);
  const y = p.base[1] + m.ay * p.mob * Math.sin(p.w2 * t + p.p2);
  let lo = m.bounds[0];
  let hi = m.bounds[1];
  if (m.split) {
    if (p.team === "a") hi = 77;
    else lo = 83;
  }
  return [clamp(x, lo, hi), clamp(y, m.bounds[2], m.bounds[3])];
}

/** Hauteur relative (0 à 1) d'un joueur : sauts autour des événements. */
export function jumpZ(ds: JeuBase, p: JoueurDemo, t: number): number {
  const list = ds.jumps[p.id] || [];
  const i = dernierIndiceAvant(list, t + 0.45);
  for (let k = i; k >= 0 && k > i - 3; k--) {
    const d = t - list[k].t;
    if (d > -0.45 && d < 0.45) return Math.cos(((d / 0.45) * Math.PI) / 2);
  }
  return 0;
}

function keyPos(ds: JeuBase, k: CleBallon, t: number): [number, number] {
  return k.player ? position(ds, ds.byId[k.player], t) : [k.x ?? 0, k.y ?? 0];
}

/** Ballon : tenu par le porteur, puis vole vers la clé suivante. z de 0 à 1. */
export function ball(
  ds: JeuBase,
  t: number,
): { x: number; y: number; z: number } {
  const keys = ds.ballKeys;
  if (!keys.length) return { x: 80, y: 45, z: 0 };
  const i = dernierIndiceAvant(keys, t);
  const dribble = ds.sport === "basket" ? 0.08 * Math.abs(Math.sin(t * 8)) : 0;
  if (i < 0) {
    const p0 = keyPos(ds, keys[0], t);
    return { x: p0[0], y: p0[1], z: 0 };
  }
  const k0 = keys[i];
  const k1 = keys[i + 1];
  const off = k0.player ? 1.5 : 0;
  if (!k1) {
    const pl = keyPos(ds, k0, t);
    return { x: pl[0] + off, y: pl[1] + off, z: 0 };
  }
  const flight = Math.min(k1.flight || 0.8, k1.t - k0.t);
  const fs = k1.t - flight;
  if (t < fs) {
    const h = keyPos(ds, k0, t);
    return { x: h[0] + off, y: h[1] + off, z: k0.player ? dribble : 0 };
  }
  const f = (t - fs) / flight;
  const a = keyPos(ds, k0, fs);
  const b = keyPos(ds, k1, k1.t);
  return {
    x: a[0] + (b[0] - a[0]) * f,
    y: a[1] + (b[1] - a[1]) * f,
    z: Math.sin(Math.PI * f) * (k1.arc || 0.4),
  };
}

/* ---- Mise en forme commune ---------------------------------------------- */

export function scaleAll(
  ds: JeuBase,
  lists: ReadonlyArray<ReadonlyArray<{ t: number; dur?: number }>>,
  rawEnd: number,
): void {
  const f = (ds.duration - 30) / rawEnd;
  lists.forEach((list) => {
    list.forEach((o) => {
      o.t = 15 + o.t * f;
      if (o.dur != null) o.dur *= f;
    });
  });
}

/** Étire les temps morts entre échanges pour remplir la durée de la vidéo. */
export function stretchGaps(
  ds: JeuBase,
  lists: ReadonlyArray<ReadonlyArray<{ t: number; ri?: number }>>,
  tEnd: number,
  n: number,
): void {
  const extra = ds.duration - 20 - tEnd;
  lists.forEach((list) => {
    list.forEach((o) => {
      o.t += (extra * (o.ri || 0)) / n;
    });
  });
}

/** Ajoute des passes « de liaison » dans les longs intervalles (basket, foot). */
export function fillKeys(ds: JeuBase, r: Aleatoire): void {
  const keys = ds.ballKeys.slice().sort(byT);
  const out: CleBallon[] = [];
  for (let i = 0; i < keys.length; i++) {
    out.push(keys[i]);
    const k0 = keys[i];
    const k1 = keys[i + 1];
    if (!k1 || !k0.player || k1.t - k0.t < 7) continue;
    const tm = ds.byId[k0.player].team;
    const mates = team(ds, tm).filter((p) => p.role !== "Gardien");
    let t = k0.t + between(r, 2.5, 4.5);
    while (t < k1.t - 3) {
      out.push({
        t,
        player: pick(r, mates).id,
        flight: 0.8,
        arc: 0.3,
        filler: true,
      });
      t += between(r, 2.5, 4.5);
    }
  }
  ds.ballKeys = out;
}

export function finalize(ds: JeuBase): void {
  ds.events.sort(byT);
  ds.events.forEach((e, i) => {
    e.i = i;
    if (!e.code) {
      const type = ds.eventTypes.filter((ty) => ty.key === e.type)[0];
      e.code = type ? type.code : e.type.toUpperCase();
    }
    e.major = !!e.score;
  });
  ds.scoreEvents = ds.events.filter((e) => e.board);
  ds.ballKeys.sort(byT);
  ds.players.forEach((p) => {
    ds.jumps[p.id] = [];
  });
  ds.jumpList.sort(byT).forEach((j) => {
    if (ds.jumps[j.player]) ds.jumps[j.player].push({ t: j.t });
  });
  ds.eventTypes.forEach((ty) => {
    ty.count = ds.events.filter((e) => e.type === ty.key).length;
  });
  ds.players.forEach((p) => {
    ds.phys[p.id] = physical(ds, p);
  });
}

/** Données physiques d'un joueur : distance, vitesses, changements de direction. */
function physical(ds: JeuBase, p: JoueurDemo): PhysDemo {
  const r = rng(hash(ds.sport + p.id));
  const c = PHYS[ds.sport];
  const k = p.role === "Gardien" ? 0.48 : p.role === "Libéro" ? 0.9 : 1;
  const dist = between(r, c.dist[0], c.dist[1]) * k;
  const vmax =
    between(r, c.vmax[0], c.vmax[1]) * (p.role === "Gardien" ? 0.75 : 1);
  const vavg =
    between(r, c.vavg[0], c.vavg[1]) * (p.role === "Gardien" ? 0.6 : 1);
  const dirs = Math.round(between(r, c.dirs[0], c.dirs[1]) * k);
  const own = ds.events.filter((e) => e.player === p.id).length;
  return {
    distance: dist,
    vavg,
    vmax,
    vmaxT: Math.round(between(r, 0.1, 0.95) * ds.duration),
    dirChanges: dirs,
    dirChangesFast: Math.round(dirs * between(r, 0.18, 0.32)),
    touches:
      ds.sport === "tennis"
        ? null
        : own + Math.round(between(r, c.touches[0], c.touches[1])),
  };
}
