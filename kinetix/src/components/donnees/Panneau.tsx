import type { ReactNode } from "react";
import { CuTags } from "../CuTags";

interface PanneauProps {
  titre: ReactNode;
  /** Étiquettes de cas d'utilisation (« CU-B02 P1 »), à droite du titre. */
  cu?: readonly string[];
  /** Identifiant de la section (donnees-specifiques.html). */
  id?: string;
  children: ReactNode;
}

/** Bloc titré des pages Données (panel() de la maquette). */
export function Panneau({ titre, cu, id, children }: PanneauProps) {
  return (
    <section className="card panel" id={id}>
      <div className="panel-header">
        <h2>{titre}</h2>
        {cu && <CuTags ids={cu} />}
      </div>
      {children}
    </section>
  );
}
