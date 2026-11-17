import { Fragment, type ReactNode } from "react";

/** Paire libellé / valeur. */
export type LigneStat = readonly [libelle: ReactNode, valeur: ReactNode];

/** Liste de statistiques clé / valeur (statList() de la maquette). */
export function ListeStats({ lignes }: { lignes: readonly LigneStat[] }) {
  return (
    <dl className="stat-list">
      {lignes.map(([libelle, valeur], i) => (
        <Fragment key={i}>
          <dt>{libelle}</dt>
          <dd>{valeur}</dd>
        </Fragment>
      ))}
    </dl>
  );
}
