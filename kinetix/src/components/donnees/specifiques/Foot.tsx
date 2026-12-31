/* Bloc football de donnees-specifiques.html (foot()). */

import type { SpecifiqueFoot } from "../../../api/types";
import { pct } from "../../../lib/donnees";
import { mesure, pourcentage } from "../../../lib/format";
import { ListeStats } from "../ListeStats";
import { Panneau } from "../Panneau";

export function Foot({ specifique: s }: { specifique: SpecifiqueFoot }) {
  const duels = s.duelsAeriens;
  return (
    <div className="grid-3">
      <Panneau titre="Passes" cu={["CU-F01 P1"]}>
        <ListeStats
          lignes={[
            ["Passes tentées", mesure(s.passesTentees)],
            [
              "Passes réussies",
              s.passesReussies === null
                ? "–"
                : `${s.passesReussies} (${pourcentage(s.tauxPassesReussies)})`,
            ],
            ["Passes clés", mesure(s.passesCles)],
          ]}
        />
      </Panneau>
      <Panneau titre="Tirs" cu={["CU-F02 P1"]}>
        <ListeStats
          lignes={[
            ["Tirs", mesure(s.tirs)],
            ["Cadrés", mesure(s.tirsCadres)],
            ["Buts", mesure(s.buts)],
          ]}
        />
      </Panneau>
      <Panneau titre="Duels aériens" cu={["CU-F14 P3"]}>
        <ListeStats
          lignes={[
            ["Disputés", mesure(duels?.disputes)],
            [
              "Gagnés",
              duels
                ? `${duels.gagnes} (${pct(duels.gagnes, duels.disputes)})`
                : "–",
            ],
          ]}
        />
      </Panneau>
    </div>
  );
}
