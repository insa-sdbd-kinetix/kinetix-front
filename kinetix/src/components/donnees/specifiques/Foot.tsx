/* Bloc football de donnees-specifiques.html (foot()). */

import type { SpecifiqueFoot } from "../../../api/types";
import { pct } from "../../../lib/donnees";
import { ListeStats } from "../ListeStats";
import { Panneau } from "../Panneau";

export function Foot({ specifique: s }: { specifique: SpecifiqueFoot }) {
  const duels = s.duelsAeriens;
  return (
    <div className="grid-3">
      <Panneau titre="Passes" cu={["CU-F01 P1"]}>
        <ListeStats
          lignes={[
            ["Passes tentées", String(s.passesTentees)],
            [
              "Passes réussies",
              s.passesReussies +
                " (" +
                Math.round(s.tauxPassesReussies * 100) +
                " %)",
            ],
            ["Passes clés", String(s.passesCles)],
          ]}
        />
      </Panneau>
      <Panneau titre="Tirs" cu={["CU-F02 P1"]}>
        <ListeStats
          lignes={[
            ["Tirs", String(s.tirs)],
            ["Cadrés", String(s.tirsCadres)],
            ["Buts", String(s.buts)],
          ]}
        />
      </Panneau>
      <Panneau titre="Duels aériens" cu={["CU-F14 P3"]}>
        <ListeStats
          lignes={[
            ["Disputés", String(duels.disputes)],
            [
              "Gagnés",
              duels.gagnes + " (" + pct(duels.gagnes, duels.disputes) + ")",
            ],
          ]}
        />
      </Panneau>
    </div>
  );
}
