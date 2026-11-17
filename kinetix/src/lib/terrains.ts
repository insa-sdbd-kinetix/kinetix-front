import type { Sport } from "./sports";

export type Pos = readonly [number, number];
export interface Joueurs {
  a: readonly Pos[];
  b: readonly Pos[];
  ball: Pos;
}

/** Positions de joueurs fictives (vue de dessus 160 x 90) pour les miniatures. */
export const PLAYERS: Record<Sport, Joueurs> = {
  basket: { a: [[40, 30], [52, 50], [62, 68], [30, 60], [70, 40]], b: [[46, 36], [58, 56], [66, 62], [36, 52], [24, 44]], ball: [52, 46] },
  foot: { a: [[22, 45], [44, 28], [48, 60], [70, 42], [92, 30], [96, 62]], b: [[138, 45], [112, 34], [108, 58], [84, 50], [64, 24], [60, 66]], ball: [74, 44] },
  tennis: { a: [[30, 56]], b: [[132, 32]], ball: [96, 40] },
  volley: { a: [[44, 30], [44, 60], [60, 26], [60, 45], [60, 64], [52, 45]], b: [[116, 30], [116, 60], [100, 26], [100, 45], [100, 64], [108, 45]], ball: [86, 22] },
};

/** Petit décalage déterministe pour que deux miniatures du même sport diffèrent. */
export function jitter(seed: number, i: number, axis: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233 + axis * 37.719) * 43758.5453;
  return (v - Math.floor(v) - 0.5) * 14;
}

/** Positions de base des joueurs d'un sport (sport inconnu : basket). */
export function courtPlayers(sport: string): Joueurs {
  return PLAYERS[Object.hasOwn(PLAYERS, sport) ? (sport as Sport) : "basket"];
}
