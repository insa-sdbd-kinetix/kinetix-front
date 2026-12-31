/* Bloc football de donnees-generales.html (foot()). */

import { useState } from "react";
import type {
  Equipe,
  InfosEquipe,
  StatistiquesFoot,
  StatsEquipeFoot,
} from "../../../api/types";
import { quiEstAffiche } from "../../../lib/donnees";
import { mesure, pourcentage } from "../../../lib/format";
import { BarresHorizontales } from "../BarresHorizontales";
import { CarteTerrain } from "../CarteTerrain";
import { ListeStats } from "../ListeStats";
import { Panneau } from "../Panneau";
import { Tableau } from "../Tableau";
import { FiltreEquipe, NomEquipe, type FiltreEquipeValeur } from "./Equipes";

const EQUIPES: readonly Equipe[] = ["a", "b"];
const TIERS = ["tiers défensif", "milieu", "tiers offensif"] as const;

interface FootProps {
  stats: StatistiquesFoot;
  equipes: Record<Equipe, InfosEquipe>;
}

/** Possession en % : entière dans la démo, au dixième dans une vraie analyse. */
const possession = (v: number | null | undefined) =>
  mesure(v, Number.isInteger(v) ? 0 : 1, "%");

export function Foot({ stats, equipes }: FootProps) {
  /* Camp sans bilan : toutes ses valeurs sont absentes. */
  const S: Record<Equipe, Partial<StatsEquipeFoot>> = {
    a: stats.equipes.a ?? {},
    b: stats.equipes.b ?? {},
  };
  const [filtreZones, setFiltreZones] = useState<FiltreEquipeValeur>("a");

  /* maps.zones : tiers dans le sens de la vue, de gauche à droite ; l'équipe b attaque vers la gauche */
  const tiersVue = (e: Equipe) => {
    const z = S[e].zonesPossession;
    return e === "a" ? z : z?.slice().reverse();
  };
  const tm: Equipe = filtreZones === "b" ? "b" : "a";
  const tiers = tiersVue(tm);

  /** Nom accessible de la carte des zones : son contenu, selon le filtre. */
  const decrireZones = (v: FiltreEquipeValeur) => {
    const e: Equipe = v === "b" ? "b" : "a";
    const t = tiersVue(e);
    if (!t) return `Zones de possession inconnues, ${quiEstAffiche(e, equipes)}`;
    return `Répartition de la possession par tiers du terrain, ${quiEstAffiche(e, equipes)}, de gauche à droite : ${t.join(" %, ")} %. ${equipes[e].court} attaque vers la ${e === "a" ? "droite" : "gauche"}`;
  };

  const zonesConnues = EQUIPES.some((e) => S[e].zonesPossession);
  const barresTiers = EQUIPES.flatMap((e) =>
    (S[e].recuperationsParTiers ?? []).map((valeur, i) => ({
      libelle: equipes[e].court + " · " + TIERS[i],
      texte: String(valeur),
      valeur,
      equipe: e,
    })),
  );
  /* Sans détail par tiers, le total reste affiché. */
  const sansTiers = EQUIPES.filter((e) => !S[e].recuperationsParTiers);

  const recuperationsEtEntrees = (
    <>
      <Panneau titre="Récupérations de balle" cu={["CU-F09 P2"]}>
        {barresTiers.length > 0 && (
          <BarresHorizontales
            barres={barresTiers}
            max={Math.max(...barresTiers.map((b) => b.valeur))}
          />
        )}
        {sansTiers.length > 0 && (
          <ListeStats
            lignes={sansTiers.map((e) => [
              "Récupérations " + equipes[e].court,
              mesure(S[e].recuperations),
            ])}
          />
        )}
      </Panneau>
      <Panneau titre="Entrées dans la surface" cu={["CU-F10 P3"]}>
        <ListeStats
          lignes={EQUIPES.map((e) => [
            "Entrées dans la surface " + equipes[e].court,
            mesure(S[e].entreesSurface),
          ])}
        />
      </Panneau>
    </>
  );

  return (
    <>
      <div className="grid-3">
        <Panneau titre="Passes" cu={["CU-F01 P1"]}>
          <Tableau
            entetes={["Équipe", "Passes", "Réussies", "Passes clés"]}
            lignes={EQUIPES.map((e) => [
              <NomEquipe key="nom" equipe={e} equipes={equipes} />,
              mesure(S[e].passes),
              pourcentage(S[e].tauxPassesReussies),
              mesure(S[e].passesCles),
            ])}
          />
        </Panneau>
        <Panneau titre="Tirs" cu={["CU-F02 P1"]}>
          <Tableau
            entetes={["Équipe", "Tirs", "Cadrés", "Contrés", "Buts"]}
            lignes={EQUIPES.map((e) => [
              <NomEquipe key="nom" equipe={e} equipes={equipes} />,
              mesure(S[e].tirs),
              mesure(S[e].tirsCadres),
              mesure(S[e].tirsContres),
              mesure(S[e].buts),
            ])}
          />
        </Panneau>
        <Panneau titre="Possession" cu={["CU-F03 P2"]}>
          <div className="stack-sm">
            <div className="row-between">
              <strong className="text-a mono">{possession(S.a.possession)}</strong>
              <strong className="text-b mono">{possession(S.b.possession)}</strong>
            </div>
            {S.a.possession != null && S.b.possession != null && (
              <div
                className="split-bar"
                role="img"
                aria-label={`Possession ${possession(S.a.possession)} contre ${possession(S.b.possession)}`}
              >
                <span style={{ width: `${S.a.possession}%` }}></span>
                <span style={{ width: `${S.b.possession}%` }}></span>
              </div>
            )}
            <div className="row-between text-sm muted">
              <span>{equipes.a.nom}</span>
              <span>{equipes.b.nom}</span>
            </div>
          </div>
        </Panneau>
      </div>

      <div className="grid-2">
        {zonesConnues ? (
          <>
            <Panneau titre="Zones de possession" cu={["CU-F04 P2"]}>
              <div className="map-block">
                <FiltreEquipe
                  equipes={equipes}
                  valeur={filtreZones}
                  onChange={setFiltreZones}
                  avecLesDeux={false}
                  annonce={decrireZones}
                />
                {tiers ? (
                  <>
                    <CarteTerrain
                      sport="foot"
                      id="map-zones"
                      libelle={decrireZones(filtreZones)}
                      superposition={
                        <div
                          className="map-overlay"
                          style={{ gridTemplateColumns: "repeat(3, 1fr)" }}
                        >
                          {tiers.map((v, i) => (
                            <span key={i}>{v} %</span>
                          ))}
                        </div>
                      }
                    >
                      {tiers.map((v, i) => (
                        <rect
                          key={i}
                          className={`map-cell-${tm}`}
                          x={8 + i * 48}
                          y="6"
                          width="48"
                          height="78"
                          fillOpacity={((v / 100) * 1.4).toFixed(2)}
                        />
                      ))}
                    </CarteTerrain>
                    <p className="chart-caption">
                      Part du temps de possession passée dans chaque tiers.{" "}
                      {/* Corrigé par rapport à la maquette : sens de l'équipe affichée. */}
                      {equipes[tm].court} attaque vers la{" "}
                      {tm === "a" ? "droite" : "gauche"}.
                    </p>
                  </>
                ) : (
                  <p className="muted">–</p>
                )}
              </div>
            </Panneau>
            <div className="stack">{recuperationsEtEntrees}</div>
          </>
        ) : (
          recuperationsEtEntrees
        )}
      </div>
    </>
  );
}
