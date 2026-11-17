/* Bloc tennis de donnees-generales.html (tennis()). */

import { useState } from "react";
import type {
  Equipe,
  InfosEquipe,
  StatistiquesTennis,
} from "../../../api/types";
import { pct, quiEstAffiche } from "../../../lib/donnees";
import { fr } from "../../../lib/format";
import { formatTimecode } from "../../../lib/timecode";
import { BarresHorizontales } from "../BarresHorizontales";
import { CarteTerrain } from "../CarteTerrain";
import { LienTracking } from "../LienTracking";
import { ListeStats } from "../ListeStats";
import { Panneau } from "../Panneau";
import { Tableau } from "../Tableau";
import { FiltreEquipe, NomEquipe, type FiltreEquipeValeur } from "./Equipes";
import styles from "./DonneesGenerales.module.css";

const JOUEURS: readonly Equipe[] = ["a", "b"];
const DIRECTIONS = ["Large", "Au corps", "Dans le T"] as const;

interface TennisProps {
  stats: StatistiquesTennis;
  equipes: Record<Equipe, InfosEquipe>;
  analyseId: string;
}

export function Tennis({ stats, equipes, analyseId }: TennisProps) {
  const S = stats.equipes;
  const R = stats.echanges;
  const [filtreRebonds, setFiltreRebonds] = useState<FiltreEquipeValeur>("all");
  const maxFrappes = Math.max(
    S.a.coupsDroits,
    S.a.revers,
    S.b.coupsDroits,
    S.b.revers,
  );

  /** Nom accessible de la carte des rebonds : son contenu, selon le filtre. */
  const decrireRebonds = (v: FiltreEquipeValeur) => {
    const n = stats.rebonds.filter(
      (bn) => v === "all" || bn.equipe === v,
    ).length;
    return `Zones de rebond de la balle, ${quiEstAffiche(v, equipes)} : ${n} ${n > 1 ? "rebonds" : "rebond"}`;
  };

  return (
    <>
      <div className="grid-2">
        <Panneau titre="Services" cu={["CU-T01 P1"]}>
          <Tableau
            entetes={[
              "Joueur",
              "Services",
              "1re balle",
              "Aces",
              "Doubles fautes",
            ]}
            lignes={JOUEURS.map((tm) => [
              <NomEquipe key="nom" equipe={tm} equipes={equipes} />,
              S[tm].services,
              Math.round(S[tm].tauxPremieresBalles * 100) + " %",
              S[tm].aces,
              S[tm].doublesFautes,
            ])}
          />
        </Panneau>
        <Panneau titre="Frappes : coup droit et revers" cu={["CU-T02 P1"]}>
          <BarresHorizontales
            barres={JOUEURS.flatMap((tm) => [
              {
                libelle: equipes[tm].nom + " · coups droits",
                texte: String(S[tm].coupsDroits),
                valeur: S[tm].coupsDroits,
                equipe: tm,
              },
              {
                libelle: equipes[tm].nom + " · revers",
                texte: String(S[tm].revers),
                valeur: S[tm].revers,
                equipe: tm,
              },
            ])}
            max={maxFrappes}
          />
        </Panneau>
      </div>

      <div className="grid-2">
        <Panneau titre="Zones de rebond" cu={["CU-T04 P2"]}>
          <div className="map-block">
            <FiltreEquipe
              equipes={equipes}
              valeur={filtreRebonds}
              onChange={setFiltreRebonds}
              annonce={decrireRebonds}
            />
            <CarteTerrain
              sport="tennis"
              id="map-bounces"
              className={styles["map-bounces"]}
              libelle={decrireRebonds(filtreRebonds)}
            >
              {stats.rebonds
                .filter(
                  (bn) =>
                    filtreRebonds === "all" || bn.equipe === filtreRebonds,
                )
                .map((bn, i) => (
                  <circle
                    key={i}
                    className={`map-made-${bn.equipe}`}
                    cx={bn.x.toFixed(1)}
                    cy={bn.y.toFixed(1)}
                    r="0.9"
                  />
                ))}
            </CarteTerrain>
            <p className="chart-caption">
              Chaque point est un rebond de balle frappée par le joueur
              (services compris).
            </p>
          </div>
        </Panneau>
        <div className="stack">
          <Panneau titre="Échanges" cu={["CU-T03 P2"]}>
            <ListeStats
              lignes={[
                ["Échanges (points joués)", String(R.nombre)],
                ["Durée moyenne", fr(R.dureeMoyenne, 0) + " s"],
                ["Frappes par échange", fr(R.frappesMoyennes, 1)],
                [
                  "Plus long",
                  <>
                    {fr(R.plusLong.duree, 0) +
                      " s / " +
                      R.plusLong.frappes +
                      " frappes · "}
                    <LienTracking analyseId={analyseId} t={R.plusLong.t}>
                      {formatTimecode(R.plusLong.t)}
                    </LienTracking>
                  </>,
                ],
              ]}
            />
          </Panneau>
          <Panneau
            titre="Coups gagnants et fautes directes"
            cu={["CU-T07 P2", "CU-T08 P2"]}
          >
            <Tableau
              entetes={[
                "Joueur",
                "Coups gagnants",
                "dont aces",
                "Fautes directes",
                "Doubles fautes",
              ]}
              lignes={JOUEURS.map((tm) => [
                <NomEquipe key="nom" equipe={tm} equipes={equipes} />,
                S[tm].coupsGagnants,
                S[tm].aces,
                S[tm].fautesDirectes,
                S[tm].doublesFautes,
              ])}
            />
          </Panneau>
        </div>
      </div>

      <Panneau titre="Directions de service" cu={["CU-T09 P3"]}>
        <BarresHorizontales
          barres={JOUEURS.flatMap((tm) => {
            const d = S[tm].directionsService;
            const total = d[0] + d[1] + d[2];
            return DIRECTIONS.map((libelle, i) => ({
              libelle: equipes[tm].court + " · " + libelle,
              texte: pct(d[i], total),
              valeur: total ? (d[i] / total) * 100 : 0,
              equipe: tm,
            }));
          })}
          max={100}
        />
      </Panneau>
    </>
  );
}
