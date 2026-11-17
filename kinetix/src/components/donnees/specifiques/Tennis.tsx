/* Bloc tennis de donnees-specifiques.html (tennis()). */

import type { Equipe, SpecifiqueTennis } from "../../../api/types";
import { pct } from "../../../lib/donnees";
import { CarteTerrain } from "../CarteTerrain";
import { ListeStats } from "../ListeStats";
import { Panneau } from "../Panneau";
import styles from "./DonneesSpecifiques.module.css";

export function Tennis({
  specifique: s,
  equipe,
}: {
  specifique: SpecifiqueTennis;
  equipe: Equipe;
}) {
  const n = s.frappes.length;
  return (
    <div className="grid-2">
      <Panneau titre="Zones de frappe" cu={["CU-T05 P1"]}>
        <div className="map-block">
          <CarteTerrain
            sport="tennis"
            id="map-hits"
            className={styles["map-hits"]}
            libelle="Positions de frappe du joueur"
          >
            {s.frappes.map((f, i) => (
              <circle
                key={i}
                className={`map-made-${equipe}`}
                cx={f.x.toFixed(1)}
                cy={f.y.toFixed(1)}
                r="1"
              />
            ))}
          </CarteTerrain>
          <p className="chart-caption">
            {n +
              " frappes en échange (hors services) · " +
              pct(s.frappesAvant, n) +
              " dans le carré de service ou plus près du filet."}
          </p>
        </div>
      </Panneau>
      <Panneau titre="Montées au filet" cu={["CU-T06 P3"]}>
        <ListeStats
          lignes={[
            ["Montées", String(s.filet.montees)],
            [
              "Points gagnés",
              s.filet.gagnees +
                " (" +
                pct(s.filet.gagnees, s.filet.montees) +
                ")",
            ],
          ]}
        />
      </Panneau>
    </div>
  );
}
