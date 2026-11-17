/* Bloc basket de donnees-generales.html (basket()). */

import { useState, type ReactNode } from "react";
import type {
  Equipe,
  InfosEquipe,
  StatistiquesBasket,
  TentativesReussies,
} from "../../../api/types";
import { pct, quiEstAffiche } from "../../../lib/donnees";
import { fr } from "../../../lib/format";
import { BarresHorizontales } from "../BarresHorizontales";
import { CarteTerrain } from "../CarteTerrain";
import { ListeStats } from "../ListeStats";
import { Panneau } from "../Panneau";
import { Tableau } from "../Tableau";
import { FiltreEquipe, NomEquipe, type FiltreEquipeValeur } from "./Equipes";
import styles from "./DonneesGenerales.module.css";

const EQUIPES: readonly Equipe[] = ["a", "b"];

interface BasketProps {
  stats: StatistiquesBasket;
  equipes: Record<Equipe, InfosEquipe>;
}

export function Basket({ stats, equipes }: BasketProps) {
  const S = stats.equipes;
  const [filtreTirs, setFiltreTirs] = useState<FiltreEquipeValeur>("all");

  const lignes: ReactNode[][] = [];
  EQUIPES.forEach((tm) => {
    const s = S[tm];
    const types: Array<[string, TentativesReussies]> = [
      ["2 pts", s.tirs2],
      ["3 pts", s.tirs3],
      [
        "Total tirs en jeu",
        {
          tentes: s.tirs2.tentes + s.tirs3.tentes,
          reussis: s.tirs2.reussis + s.tirs3.reussis,
        },
      ],
      ["Lancers francs", s.lancersFrancs],
    ];
    types.forEach(([libelle, { tentes, reussis }]) => {
      lignes.push([
        <>
          <NomEquipe equipe={tm} equipes={equipes} />
          {" · " + libelle}
        </>,
        tentes,
        reussis,
        tentes - reussis,
        pct(reussis, tentes),
        pct(tentes - reussis, tentes),
      ]);
    });
  });

  const legendeTirs =
    EQUIPES.map((tm) => {
      const s = S[tm];
      return (
        equipes[tm].court +
        " : " +
        s.points +
        " pts = " +
        s.tirs2.reussis * 2 +
        " (2 pts) + " +
        s.tirs3.reussis * 3 +
        " (3 pts) + " +
        s.lancersFrancs.reussis +
        " (lancers francs)"
      );
    }).join(" · ") +
    ". Le total des tirs en jeu n’inclut pas les lancers francs.";

  const a = equipes.a.court;
  const b = equipes.b.court;

  /** Nom accessible de la carte des tirs : son contenu, selon le filtre. */
  const decrireTirs = (v: FiltreEquipeValeur) => {
    const tirs = stats.tirs.filter((e) => v === "all" || e.equipe === v);
    const reussis = tirs.filter((e) => e.reussi).length;
    return `Carte des tirs sur demi-terrain, ${quiEstAffiche(v, equipes)} : ${tirs.length} tirs en jeu, ${reussis} réussis, ${tirs.length - reussis} manqués`;
  };
  /* Corrigé par rapport à la maquette (barres rapportées au plus grand
     total d'équipe) : rapportées à la plus grande valeur affichée. */
  const maxRebonds = Math.max(
    S.a.rebondsDefensifs,
    S.a.rebondsOffensifs,
    S.b.rebondsDefensifs,
    S.b.rebondsOffensifs,
  );

  return (
    <>
      <Panneau titre="Statistiques de tirs" cu={["CU-B02 P1", "CU-B08 P1"]}>
        <Tableau
          entetes={[
            "Équipe · type",
            "Tentés",
            "Réussis",
            "Manqués",
            "Réussite",
            "Échec",
          ]}
          lignes={lignes}
        />
        <p className={`chart-caption ${styles["espace-3"]}`}>{legendeTirs}</p>
      </Panneau>

      <div className="grid-2">
        <Panneau titre="Zones de tir" cu={["CU-B06 P1"]}>
          <div className="map-block">
            <FiltreEquipe
              equipes={equipes}
              valeur={filtreTirs}
              onChange={setFiltreTirs}
              annonce={decrireTirs}
            />
            <CarteTerrain
              sport="basket"
              id="map-shots"
              libelle={decrireTirs(filtreTirs)}
              viewBox="0 0 84 90"
            >
              {stats.tirs
                .filter((e) => filtreTirs === "all" || e.equipe === filtreTirs)
                .map((e, i) => (
                  <circle
                    key={i}
                    className={
                      e.reussi ? `map-made-${e.equipe}` : `map-miss-${e.equipe}`
                    }
                    cx={e.x.toFixed(1)}
                    cy={e.y.toFixed(1)}
                    r={e.reussi ? "1.5" : "1.3"}
                  />
                ))}
            </CarteTerrain>
            <ul className="legend">
              <li className="legend-item">
                {/* Pastille aux couleurs des équipes affichées (corrigé par
                    rapport à la maquette : toujours celle de l'équipe a). */}
                {EQUIPES.filter(
                  (tm) => filtreTirs === "all" || filtreTirs === tm,
                ).map((tm) => (
                  <span key={tm} className={`legend-swatch is-${tm}`}></span>
                ))}
                Réussi (point plein)
              </li>
              <li className="legend-item">
                <span className="legend-swatch is-box"></span>Manqué (cercle)
              </li>
            </ul>
            <p className="chart-caption">
              Tirs en jeu uniquement : les lancers francs partent tous de la
              même ligne et ne sont pas représentés sur la carte (voir le
              tableau).
            </p>
          </div>
        </Panneau>
        <div className="stack">
          <Panneau titre="Passes" cu={["CU-B01 P1"]}>
            <ListeStats
              lignes={[
                [
                  "Passes " + a,
                  S.a.passes +
                    " · " +
                    Math.round(S.a.tauxPassesReussies * 100) +
                    " % réussies",
                ],
                [
                  "Passes " + b,
                  S.b.passes +
                    " · " +
                    Math.round(S.b.tauxPassesReussies * 100) +
                    " % réussies",
                ],
                ["Passes décisives " + a, String(S.a.passesDecisives)],
                ["Passes décisives " + b, String(S.b.passesDecisives)],
              ]}
            />
          </Panneau>
          <Panneau titre="Rebonds" cu={["CU-B04 P2"]}>
            <BarresHorizontales
              barres={[
                {
                  libelle: a + " · défensifs",
                  texte: String(S.a.rebondsDefensifs),
                  valeur: S.a.rebondsDefensifs,
                  equipe: "a",
                },
                {
                  libelle: a + " · offensifs",
                  texte: String(S.a.rebondsOffensifs),
                  valeur: S.a.rebondsOffensifs,
                  equipe: "a",
                },
                {
                  libelle: b + " · défensifs",
                  texte: String(S.b.rebondsDefensifs),
                  valeur: S.b.rebondsDefensifs,
                  equipe: "b",
                },
                {
                  libelle: b + " · offensifs",
                  texte: String(S.b.rebondsOffensifs),
                  valeur: S.b.rebondsOffensifs,
                  equipe: "b",
                },
              ]}
              max={maxRebonds}
            />
          </Panneau>
        </div>
      </div>

      <Panneau titre="Possessions" cu={["CU-B05 P2"]}>
        <ListeStats
          lignes={[
            ["Possessions " + a, String(S.a.possessions)],
            ["Possessions " + b, String(S.b.possessions)],
            ["Durée moyenne " + a, fr(S.a.dureeMoyennePossession, 0) + " s"],
            ["Durée moyenne " + b, fr(S.b.dureeMoyennePossession, 0) + " s"],
            [
              "Plus longue",
              fr(
                Math.max(
                  S.a.dureePossessionPlusLongue,
                  S.b.dureePossessionPlusLongue,
                ),
                0,
              ) + " s",
            ],
          ]}
        />
      </Panneau>
    </>
  );
}
