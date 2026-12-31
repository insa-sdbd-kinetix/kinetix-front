import { fr } from "../../lib/format";

/** Mesure d'un indicateur, unité en petit ; « – » seul si elle est absente. */
export function Mesure({
  valeur,
  unite,
}: {
  valeur: number | null | undefined;
  unite: string;
}) {
  if (valeur == null) return "–";
  return (
    <>
      {fr(valeur, 1)} <small>{unite}</small>
    </>
  );
}
