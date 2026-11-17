/* Générateur déterministe et petits outils de demo-data.js (maquette).
   Portage à l'identique : même algorithme (mulberry32), mêmes graines. */

export type Aleatoire = () => number;

export function rng(seed: number): Aleatoire {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function between(r: Aleatoire, a: number, b: number): number {
  return a + (b - a) * r();
}

export function shuffle<T>(r: Aleatoire, arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function pickW<T extends { w: Partial<Record<string, number>> }>(
  r: Aleatoire,
  list: readonly T[],
  key: string,
): T {
  let total = 0;
  for (let i = 0; i < list.length; i++) total += list[i].w[key] || 0;
  let v = r() * total;
  for (let i = 0; i < list.length; i++) {
    v -= list[i].w[key] || 0;
    if (v <= 0 && (list[i].w[key] || 0) > 0) return list[i];
  }
  return list[list.length - 1];
}

export function pick<T>(r: Aleatoire, arr: readonly T[]): T {
  return arr[Math.floor(r() * arr.length)];
}

export function byT(a: { t: number }, b: { t: number }): number {
  return a.t - b.t;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
