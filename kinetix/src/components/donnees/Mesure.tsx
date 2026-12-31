import { fr } from "../../lib/format";

/** Mesure d'un indicateur, unité en petit ; « – » seul si elle est absente. */
export function Mesure({
  valeur,
  unite,
  decimales = 1,
}: {
  valeur: number | null | undefined;
  unite: string;
  decimales?: number;
}) {
  if (valeur == null) return "–";
  return (
    <>
      {fr(valeur, decimales)} <small>{unite}</small>
    </>
  );
}
