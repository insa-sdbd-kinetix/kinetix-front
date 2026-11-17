/* Jeux de démonstration par sport, construits une seule fois (cache). */

import type { Sport } from "../types";
import { buildBasket, type JeuBasket } from "./basket";
import { buildFoot, type JeuFoot } from "./foot";
import { buildTennis, type JeuTennis } from "./tennis";
import { buildVolley, type JeuVolley } from "./volley";

export type JeuDemo = JeuBasket | JeuFoot | JeuVolley | JeuTennis;

interface JeuxParSport {
  basket: JeuBasket;
  foot: JeuFoot;
  volley: JeuVolley;
  tennis: JeuTennis;
}

const BUILDERS: { [S in Sport]: () => JeuxParSport[S] } = {
  basket: buildBasket,
  foot: buildFoot,
  volley: buildVolley,
  tennis: buildTennis,
};

const CACHE: Partial<JeuxParSport> = {};

/** Jeu de démonstration d'un sport (Demo.get de la maquette). */
export function jeuDemo<S extends Sport>(sport: S): JeuxParSport[S] {
  const enCache: JeuxParSport[S] | undefined = CACHE[sport];
  if (enCache) return enCache;
  const jeu = BUILDERS[sport]();
  CACHE[sport] = jeu;
  return jeu;
}
