/* Bloc volley de donnees-generales.html (volley()). */

import type { CSSProperties } from "react";
import type {
  Equipe,
  InfosEquipe,
  StatistiquesVolley,
  StatsEquipeVolley,
} from "../../../api/types";
import { POSTES_ATTAQUE } from "../../../api/types";
import { largeurBarre } from "../../../lib/donnees";
import { fr } from "../../../lib/format";
import { formatTimecode } from "../../../lib/timecode";
import { LienTracking } from "../LienTracking";
import { ListeStats } from "../ListeStats";
import { Panneau } from "../Panneau";
import { Tableau } from "../Tableau";
import styles from "./DonneesGenerales.module.css";

const TRANCHES = ["0-5 s", "5-10 s", "10-15 s", "15-20 s", "20 s +"] as const;

/** Efficacité d'attaque : (gagnantes - fautes) / attaques. */
function efficacite(s: StatsEquipeVolley): string {
  return s.attaques
    ? Math.round(((s.attaquesGagnantes - s.fautesAttaque) / s.attaques) * 100) +
        " %"
    : "–";
}

interface VolleyProps {
  stats: StatistiquesVolley;
  equipes: Record<Equipe, InfosEquipe>;
  analyseId: string;
}

export function Volley({ stats, equipes, analyseId }: VolleyProps) {
  const { a, b } = stats.equipes;
  const R = stats.echanges;

  const tranches = [0, 0, 0, 0, 0];
  R.durees.forEach((d) => {
    tranches[Math.min(4, Math.floor(d / 5))]++;
  });
  const maxTranche = Math.max(...tranches);

  return (
    <>
      <div className="grid-2">
        <Panneau
          titre="Services, réceptions, passes, attaques"
          cu={["CU-V01 P1", "CU-V02 P1", "CU-V03 P1", "CU-V04 P1"]}
        >
          <Tableau
            entetes={["Action", equipes.a.court, equipes.b.court]}
            lignes={[
              ["Services", a.services, b.services],
              ["· dont aces", a.aces, b.aces],
              ["· dont fautes de service", a.fautesService, b.fautesService],
              ["Réceptions", a.receptions, b.receptions],
              [
                "· positives",
                Math.round(a.tauxReceptionsPositives * 100) + " %",
                Math.round(b.tauxReceptionsPositives * 100) + " %",
              ],
              ["Passes (2e touche)", a.passes, b.passes],
              ["Attaques", a.attaques, b.attaques],
              ["· gagnantes", a.attaquesGagnantes, b.attaquesGagnantes],
              ["· fautes", a.fautesAttaque, b.fautesAttaque],
              ["· efficacité", efficacite(a), efficacite(b)],
            ]}
          />
        </Panneau>
        <div className="stack">
          <Panneau titre="Score par set" cu={["CU-C24 P1"]}>
            <Tableau
              entetes={["Set", equipes.a.court, equipes.b.court]}
              lignes={(stats.score.sets ?? []).map((s, i) => [
                /* Corrigé par rapport à la maquette (4e set toujours
                   « en cours ») : état fourni par les statistiques. */
                "Set " +
                  (i + 1) +
                  (i === stats.score.setEnCours ? " (en cours)" : ""),
                s[0],
                s[1],
              ])}
            />
          </Panneau>
          <Panneau titre="Zones d'attaque par poste" cu={["CU-V07 P3"]}>
            <Tableau
              entetes={[
                "Zone d'attaque",
                equipes.a.court + " (gagnantes)",
                equipes.b.court + " (gagnantes)",
              ]}
              lignes={POSTES_ATTAQUE.map((po) => [
                po,
                a.attaquesParPoste[po].attaques +
                  " (" +
                  a.attaquesParPoste[po].gagnantes +
                  ")",
                b.attaquesParPoste[po].attaques +
                  " (" +
                  b.attaquesParPoste[po].gagnantes +
                  ")",
              ])}
            />
          </Panneau>
        </div>
      </div>

      <Panneau titre="Durée des échanges" cu={["CU-V10 P2"]}>
        <ListeStats
          lignes={[
            ["Échanges", String(R.nombre)],
            ["Durée moyenne", fr(R.dureeMoyenne, 0) + " s"],
            [
              "Plus long",
              <>
                {fr(R.plusLong.duree, 0) + " s · "}
                <LienTracking analyseId={analyseId} t={R.plusLong.t}>
                  {formatTimecode(R.plusLong.t)}
                </LienTracking>
              </>,
            ],
          ]}
        />
        <div
          className={`bar-chart ${styles["is-compact"]} ${styles["espace-4"]}`}
          role="img"
          aria-label={
            "Répartition des échanges par durée : " +
            tranches.map((n, i) => `${TRANCHES[i]} : ${n}`).join(", ")
          }
        >
          {tranches.map((n, i) => (
            <div className="bar-group" key={i}>
              <span
                className="bar"
                style={
                  {
                    "--value": largeurBarre(n, maxTranche).toFixed(1) + "%",
                  } as CSSProperties
                }
              ></span>
              <span className="bar-label">
                {TRANCHES[i]} · {n}
              </span>
            </div>
          ))}
        </div>
      </Panneau>
    </>
  );
}
