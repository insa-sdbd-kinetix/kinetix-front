/* Bloc commun aux quatre sports (common() de donnees-generales.html) :
   score, indicateurs clés, événements par type, distance et vitesses. */

import type {
  Analyse,
  Equipe,
  Participants,
  Statistiques,
} from "../../../api/types";
import { resumeParticipants } from "../../../lib/donnees";
import { mesure } from "../../../lib/format";
import { useModeDemo } from "../../../lib/parametresUrl";
import { formatTimecode } from "../../../lib/timecode";
import { BarresHorizontales } from "../BarresHorizontales";
import { Kpi } from "../Kpi";
import { LienTracking } from "../LienTracking";
import { Mesure } from "../Mesure";
import { Panneau } from "../Panneau";
import { Tableau } from "../Tableau";
import { NomEquipe } from "./Equipes";
import styles from "./DonneesGenerales.module.css";

const EQUIPES: readonly Equipe[] = ["a", "b"];

interface BlocCommunProps {
  analyse: Analyse;
  participants: Participants;
  stats: Statistiques;
}

export function BlocCommun({ analyse, participants, stats }: BlocCommunProps) {
  const demo = useModeDemo();
  /* Un extrait réel est court : 42 m doit donner 0,04 km, pas 0,0 km. */
  const decimalesKm = demo ? 1 : 2;
  const { equipes, joueurs } = participants;
  const { score, physique } = stats;
  const maj = score.derniereMiseAJour;
  const rapide = physique.plusRapide;
  const nomRapide = joueurs.find((p) => p.id === rapide?.joueurId)?.nom ?? "";
  const maxTypes = Math.max(...stats.typesEvenements.map((t) => t.nombre));
  const tennis = stats.sport === "tennis";

  return (
    <>
      <Panneau titre={demo ? "Score" : "Score de l’extrait"} cu={["CU-C24 P1", "CU-C25 P1"]}>
        <div className={styles["match-score"]}>
          <div className={styles["match-team"]}>
            <span className="team-dot is-a"></span>
            {equipes.a.nom}
          </div>
          <div className={styles["score-big"]}>{score.texte ?? "–"}</div>
          <div className={`${styles["match-team"]} ${styles["is-right"]}`}>
            {equipes.b.nom}
            <span className="team-dot is-b"></span>
          </div>
        </div>
        {score.detail !== null && (
          <p className={styles["score-detail"]}>{score.detail}</p>
        )}
        {maj && (
          <p className={styles["live-note"]}>
            {
              "Mis à jour automatiquement à partir des événements détectés · dernière mise à jour à "
            }
            <span className="mono">{formatTimecode(maj.t)}</span>
            {` (${maj.libelle})`}
          </p>
        )}
      </Panneau>

      <ul className="kpi-grid">
        <Kpi
          libelle="Durée analysée"
          valeur={formatTimecode(stats.duree)}
          sousTitre={`Extrait ${formatTimecode(analyse.debut)} → ${formatTimecode(analyse.fin)}`}
        />
        <Kpi
          libelle="Joueurs détectés"
          valeur={String(joueurs.length)}
          sousTitre={
            resumeParticipants(joueurs) +
            (demo ? " + ballon, identifiés J1, J2…" : "")
          }
          cu={["CU-C04 P1"]}
        />
        <Kpi
          libelle="Événements détectés"
          valeur={String(stats.nombreEvenements)}
          sousTitre={stats.typesEvenements.length + " types"}
          cu={["CU-C18 P1"]}
        />
        <Kpi
          libelle="Distance totale"
          valeur={
            <Mesure
              valeur={physique.distanceTotaleKm}
              unite="km"
              decimales={decimalesKm}
            />
          }
          sousTitre="Tous les joueurs suivis"
          cu={["CU-C14 P2"]}
        />
        <Kpi
          libelle="Vitesse maximale"
          valeur={<Mesure valeur={rapide?.kmh} unite="km/h" />}
          sousTitre={
            rapide &&
            (nomRapide === rapide.joueurId
              ? nomRapide
              : `${rapide.joueurId} ${nomRapide}`)
          }
          cu={["CU-C15 P2"]}
        />
      </ul>

      <div className="grid-2">
        <Panneau titre="Événements détectés par type" cu={["CU-C18 P1"]}>
          {stats.typesEvenements.length > 0 ? (
            <BarresHorizontales
              barres={stats.typesEvenements.map((t) => ({
                libelle: t.libelle,
                texte: String(t.nombre),
                valeur: t.nombre,
              }))}
              max={maxTypes}
            />
          ) : (
            <p className="muted">Aucun événement détecté.</p>
          )}
          <p className={`chart-caption ${styles["espace-3"]}`}>
            <LienTracking analyseId={analyse.id} t={0}>
              Parcourir les événements dans le fil rouge du tracking
            </LienTracking>
          </p>
        </Panneau>
        <Panneau
          titre={"Distance et vitesses par " + (tennis ? "joueur" : "équipe")}
          cu={["CU-C14 P2", "CU-C15 P2"]}
        >
          <Tableau
            entetes={[
              /* Corrigé par rapport à la maquette (« Équipe » au tennis). */
              tennis ? "Joueur" : "Équipe",
              "Distance totale",
              "Vitesse moyenne",
              "Vitesse max",
            ]}
            lignes={EQUIPES.map((tm) => {
              const ph = physique.equipes[tm];
              return [
                <NomEquipe key="nom" equipe={tm} equipes={equipes} />,
                mesure(ph.distanceKm, decimalesKm, "km"),
                mesure(ph.vitesseMoyenneKmh, 1, "km/h"),
                mesure(ph.vitesseMax?.kmh, 1, "km/h") +
                  (ph.vitesseMax ? ` (${ph.vitesseMax.joueurId})` : ""),
              ];
            })}
          />
        </Panneau>
      </div>
    </>
  );
}
