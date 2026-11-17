import type { ReactNode } from "react";
import type { Equipe } from "../../api/types";
import { largeurBarre } from "../../lib/donnees";

export interface Barre {
  libelle: ReactNode;
  /** Valeur affichée à droite du libellé. */
  texte: ReactNode;
  /** Valeur mesurée, rapportée à `max` pour la longueur de la barre. */
  valeur: number;
  /** Équipe b : barre de couleur secondaire. */
  equipe?: Equipe;
}

/** Barres horizontales de comparaison (hbars() de la maquette). */
export function BarresHorizontales({
  barres,
  max,
}: {
  barres: readonly Barre[];
  max: number;
}) {
  return (
    <div className="hbar-list">
      {barres.map((b, i) => {
        const largeur = largeurBarre(b.valeur, max);
        return (
          <div className="hbar-row" key={i}>
            <div className="row-between">
              <span>{b.libelle}</span>
              <strong>{b.texte}</strong>
            </div>
            <div className="progress progress-sm">
              <div
                className={
                  b.equipe === "b"
                    ? "progress-bar is-secondary"
                    : "progress-bar"
                }
                style={{ width: `${largeur.toFixed(1)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
