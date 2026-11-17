import type { ReactNode } from "react";
import { CuTags } from "../CuTags";

interface KpiProps {
  libelle: ReactNode;
  /** Valeur principale ; unité éventuelle dans un <small>. */
  valeur: ReactNode;
  /** Ligne secondaire (`.kpi-delta`), vide si absente. */
  sousTitre?: ReactNode;
  cu?: readonly string[];
}

/** Indicateur clé, élément d'une liste `.kpi-grid` (kpi() de la maquette). */
export function Kpi({ libelle, valeur, sousTitre, cu }: KpiProps) {
  return (
    <li className="card kpi">
      <span className="kpi-label">{libelle}</span>
      <span className="kpi-value">{valeur}</span>
      <span className="kpi-delta">{sousTitre}</span>
      {cu && <CuTags ids={cu} />}
    </li>
  );
}
