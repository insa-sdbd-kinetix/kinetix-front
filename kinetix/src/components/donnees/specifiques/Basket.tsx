/* Bloc basket de donnees-specifiques.html (basket()). */

import type {
  Equipe,
  SpecifiqueBasket,
  TentativesReussies,
} from "../../../api/types";
import { pct } from "../../../lib/donnees";
import { CarteTerrain } from "../CarteTerrain";
import { Panneau } from "../Panneau";
import { Tableau } from "../Tableau";
import styles from "./DonneesSpecifiques.module.css";

function ligne(libelle: string, { tentes, reussis }: TentativesReussies) {
  return [
    libelle,
    tentes,
    reussis,
    tentes - reussis,
    pct(reussis, tentes),
    pct(tentes - reussis, tentes),
  ];
}

export function Basket({
  specifique: s,
  equipe,
}: {
  specifique: SpecifiqueBasket;
  equipe: Equipe;
}) {
  const ftMade = s.lancersFrancs.reussis;
  return (
    <div className="grid-2">
      <Panneau
        titre={"Tirs du joueur · " + s.points + " points"}
        cu={["CU-B02 P1", "CU-B08 P1"]}
      >
        <Tableau
          entetes={[
            "Type",
            "Tentés",
            "Réussis",
            "Manqués",
            "Réussite",
            "Échec",
          ]}
          lignes={[
            ligne("2 pts", s.tirs2),
            ligne("3 pts", s.tirs3),
            ligne("Total tirs en jeu", {
              tentes: s.tirs2.tentes + s.tirs3.tentes,
              reussis: s.tirs2.reussis + s.tirs3.reussis,
            }),
            ligne("Lancers francs (1 pt)", s.lancersFrancs),
          ]}
        />
        <p className={`chart-caption ${styles["espace-3"]}`}>
          {s.pointsEnJeu +
            " pts en jeu + " +
            ftMade +
            " pt" +
            (ftMade > 1 ? "s" : "") +
            " sur lancers francs."}
        </p>
      </Panneau>
      <Panneau titre="Zones de tir du joueur" cu={["CU-B06 P1"]}>
        <div className="map-block">
          <CarteTerrain
            sport="basket"
            libelle="Zones de tir du joueur"
            viewBox="0 0 84 90"
          >
            {s.tirs.map((e, i) => (
              <circle
                key={i}
                className={
                  e.reussi ? `map-made-${e.equipe}` : `map-miss-${e.equipe}`
                }
                cx={e.x.toFixed(1)}
                cy={e.y.toFixed(1)}
                r={e.reussi ? "1.6" : "1.4"}
              />
            ))}
          </CarteTerrain>
          <ul className="legend">
            <li className="legend-item">
              <span className={`legend-swatch is-${equipe}`}></span>Réussi
            </li>
            <li className="legend-item">
              <span className="legend-swatch is-box"></span>Manqué
            </li>
          </ul>
          <p className="chart-caption">
            Tirs en jeu uniquement : les lancers francs partent tous de la même
            ligne et sont comptés dans le tableau.
          </p>
        </div>
      </Panneau>
    </div>
  );
}
