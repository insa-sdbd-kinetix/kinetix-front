/* Bloc volley de donnees-specifiques.html (volley()). */

import type { CSSProperties } from "react";
import type { Equipe, SpecifiqueVolley } from "../../../api/types";
import { ListeStats } from "../ListeStats";
import { Panneau } from "../Panneau";
import styles from "./DonneesSpecifiques.module.css";

/** Haut de l'échelle de l'histogramme des sauts, en cm (maquette). */
const ECHELLE_CM = 80;
/** Nombre de sauts de l'histogramme (les derniers). */
const DERNIERS = 8;

export function Volley({
  specifique: s,
  equipe,
}: {
  specifique: SpecifiqueVolley;
  equipe: Equipe;
}) {
  const derniers = s.sauts.slice(-DERNIERS);
  const auMoinsUn = s.sauts.length > 0;
  const efficacite = s.attaques
    ? Math.round(((s.attaquesGagnantes - s.fautesAttaque) / s.attaques) * 100) +
      " %"
    : "–";

  return (
    <div className="grid-2">
      <Panneau titre="Sauts" cu={["CU-V12 P2"]}>
        <ListeStats
          lignes={[
            ["Sauts détectés", String(s.sauts.length)],
            [
              "Hauteur moyenne estimée",
              auMoinsUn && s.hauteurMoyenneCm !== null
                ? Math.round(s.hauteurMoyenneCm) + " cm"
                : "–",
            ],
            [
              "Hauteur maximale estimée",
              auMoinsUn && s.hauteurMaxCm !== null
                ? Math.round(s.hauteurMaxCm) + " cm"
                : "–",
            ],
          ]}
        />
        {derniers.length ? (
          <>
            <div
              className={`bar-chart ${styles["espace-4"]}`}
              role="img"
              aria-label="Hauteur des 8 derniers sauts"
            >
              {derniers.map((j, i) => (
                <div className="bar-group" key={i}>
                  <span
                    className={equipe === "b" ? "bar is-b" : "bar"}
                    style={
                      {
                        "--value":
                          ((j.hauteurCm / ECHELLE_CM) * 100).toFixed(1) + "%",
                      } as CSSProperties
                    }
                  ></span>
                  <span className="bar-label mono">
                    {Math.round(j.hauteurCm) + " cm"}
                  </span>
                </div>
              ))}
            </div>
            <p className={`chart-caption ${styles["espace-2"]}`}>
              8 derniers sauts détectés (échelle 0 à 80 cm).
            </p>
          </>
        ) : (
          <p className="muted">Aucun saut détecté pour ce joueur.</p>
        )}
      </Panneau>
      <Panneau titre="Attaques" cu={["CU-V04 P1"]}>
        <ListeStats
          lignes={[
            ["Attaques", String(s.attaques)],
            ["Gagnantes", String(s.attaquesGagnantes)],
            ["Fautes", String(s.fautesAttaque)],
            ["Efficacité", efficacite],
            ...s.attaquesParPoste.map(
              (l) => ["· " + l.poste, String(l.attaques)] as const,
            ),
          ]}
        />
      </Panneau>
    </div>
  );
}
