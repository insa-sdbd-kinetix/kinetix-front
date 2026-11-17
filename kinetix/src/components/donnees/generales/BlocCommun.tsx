/* Bloc commun aux quatre sports (common() de donnees-generales.html) :
   score, indicateurs clés, événements par type, distance et vitesses. */

import type {
  Analyse,
  Equipe,
  Participants,
  Statistiques,
} from "../../../api/types";
import { resumeParticipants } from "../../../lib/donnees";
import { fr } from "../../../lib/format";
import { formatTimecode } from "../../../lib/timecode";
import { BarresHorizontales } from "../BarresHorizontales";
import { Kpi } from "../Kpi";
import { LienTracking } from "../LienTracking";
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
  const { equipes, joueurs } = participants;
  const { score, physique } = stats;
  const maj = score.derniereMiseAJour;
  const plusRapide = joueurs.find((p) => p.id === physique.plusRapide.joueurId);
  const maxTypes = Math.max(...stats.typesEvenements.map((t) => t.nombre));
  const tennis = stats.sport === "tennis";

  return (
    <>
      <Panneau titre="Score" cu={["CU-C24 P1", "CU-C25 P1"]}>
        <div className={styles["match-score"]}>
          <div className={styles["match-team"]}>
            <span className="team-dot is-a"></span>
            {equipes.a.nom}
          </div>
          <div className={styles["score-big"]}>{score.texte}</div>
          <div className={`${styles["match-team"]} ${styles["is-right"]}`}>
            {equipes.b.nom}
            <span className="team-dot is-b"></span>
          </div>
        </div>
        <p className={styles["score-detail"]}>{score.detail}</p>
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
            resumeParticipants(joueurs) + " + ballon, identifiés J1, J2…"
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
            <>
              {fr(physique.distanceTotaleKm, 1)} <small>km</small>
            </>
          }
          sousTitre="Tous les joueurs suivis"
          cu={["CU-C14 P2"]}
        />
        <Kpi
          libelle="Vitesse maximale"
          valeur={
            <>
              {fr(physique.plusRapide.kmh, 1)} <small>km/h</small>
            </>
          }
          sousTitre={`${physique.plusRapide.joueurId} ${plusRapide?.nom ?? ""}`}
          cu={["CU-C15 P2"]}
        />
      </ul>

      <div className="grid-2">
        <Panneau titre="Événements détectés par type" cu={["CU-C18 P1"]}>
          <BarresHorizontales
            barres={stats.typesEvenements.map((t) => ({
              libelle: t.libelle,
              texte: String(t.nombre),
              valeur: t.nombre,
            }))}
            max={maxTypes}
          />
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
                fr(ph.distanceKm, 1) + " km",
                fr(ph.vitesseMoyenneKmh, 1) + " km/h",
                fr(ph.vitesseMax.kmh, 1) +
                  " km/h (" +
                  ph.vitesseMax.joueurId +
                  ")",
              ];
            })}
          />
        </Panneau>
      </div>
    </>
  );
}
