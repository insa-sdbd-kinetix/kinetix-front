export type Sport = "basket" | "foot" | "tennis" | "volley";

export const SPORTS: Record<Sport, string> = {
  basket: "Basket",
  foot: "Football",
  tennis: "Tennis",
  volley: "Volley",
};

/** Ordre d'affichage (Demo.ORDER de la maquette). */
export const ORDRE_SPORTS: readonly Sport[] = ["basket", "foot", "volley", "tennis"];

export function estSport(v: unknown): v is Sport {
  return typeof v === "string" && Object.hasOwn(SPORTS, v);
}
