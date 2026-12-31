/* Identité du joueur et indicateurs physiques (début de render() dans
   donnees-specifiques.html). */

import type {
  Analyse,
  InfosEquipe,
  Joueur,
  StatistiquesJoueur,
} from "../../../api/types";
import { CuTags } from "../../CuTags";
import { auDixieme, mesure } from "../../../lib/format";
import { useModeDemo } from "../../../lib/parametresUrl";
import { formatTimecode } from "../../../lib/timecode";
import { Kpi } from "../Kpi";
import { LienTracking } from "../LienTracking";
import { Mesure } from "../Mesure";
import styles from "./DonneesSpecifiques.module.css";

export function Identite({
  joueur,
  equipe,
}: {
  joueur: Joueur;
  equipe: InfosEquipe;
}) {
  return (
    <section className={`card ${styles.identity}`}>
      {/* Joueur non identifié : son nom est déjà son identifiant. */}
      {joueur.nom !== joueur.id && (
        <span
          className={
            joueur.equipe === "b"
              ? `${styles["identity-num"]} ${styles["is-b"]}`
              : styles["identity-num"]
          }
        >
          {joueur.id}
        </span>
      )}
      <div className="stack-sm">
        <h2>{joueur.nom}</h2>
        <p className="row text-sm muted">
          <span className="chip chip-sm">{equipe.nom}</span>
          <span>
            {joueur.poste} · n°{joueur.numero ?? "–"}
          </span>
          <span>Suivi {auDixieme(joueur.confiance)} % du temps</span>
        </p>
      </div>
      <CuTags ids={["CU-C04 P1"]} />
    </section>
  );
}

export function IndicateursJoueur({
  analyse,
  stats,
}: {
  analyse: Analyse;
  stats: StatistiquesJoueur;
}) {
  const demo = useModeDemo();
  /* Un extrait réel est court : 42 m doit donner 0,04 km, pas 0,0 km. */
  const decimalesKm = demo ? 1 : 2;
  const ph = stats.physique;
  return (
    <ul className="kpi-grid">
      <Kpi
        libelle="Distance parcourue"
        valeur={
          <Mesure
            valeur={ph.distanceKm}
            unite="km"
            decimales={decimalesKm}
          />
        }
        sousTitre={"sur " + formatTimecode(analyse.duree)}
        cu={["CU-C14 P2"]}
      />
      <Kpi
        libelle="Vitesse moyenne"
        valeur={<Mesure valeur={ph.vitesseMoyenneKmh} unite="km/h" />}
        sousTitre={demo ? "en mouvement" : "sur le temps suivi"}
        cu={["CU-C15 P2"]}
      />
      <Kpi
        libelle="Vitesse maximale"
        valeur={<Mesure valeur={ph.vitesseMaxKmh} unite="km/h" />}
        sousTitre={
          <>
            {"atteinte à "}
            {ph.vitesseMaxT === null ? (
              "–"
            ) : (
              <LienTracking
                analyseId={analyse.id}
                t={ph.vitesseMaxT}
                className="link mono"
              >
                {formatTimecode(ph.vitesseMaxT)}
              </LienTracking>
            )}
          </>
        }
        cu={["CU-C15 P2"]}
      />
      <Kpi
        libelle={
          analyse.sport === "tennis" ? "Frappes de balle" : "Touches de balle"
        }
        valeur={mesure(stats.touches)}
        sousTitre={
          /* Corrigé par rapport à la maquette (« ballon » au tennis). */
          analyse.sport === "tennis"
            ? "interactions avec la balle"
            : "interactions avec le ballon"
        }
        cu={["CU-C17 P1"]}
      />
      <Kpi
        libelle="Changements de direction brusques"
        valeur={mesure(ph.changementsDirection)}
        sousTitre={mesure(ph.changementsDirectionRapides) + " à plus de 15 km/h"}
        cu={["CU-C16 P3"]}
      />
    </ul>
  );
}
