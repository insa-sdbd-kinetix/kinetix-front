/* Joueurs suivis (CU-C04) de tracking.html : un bouton par joueur, groupés
   par équipe ; un clic met le joueur en évidence, un second l'annule. */

import { Fragment, memo } from "react";
import type { Equipe, InfosEquipe, Joueur } from "../../api/types";
import { CuTags } from "../CuTags";
import styles from "./Tracking.module.css";

interface ListeJoueursProps {
  equipes: Record<Equipe, InfosEquipe>;
  joueurs: readonly Joueur[];
  selection: string | null;
  onChoisir: (id: string) => void;
  onToutAfficher: () => void;
}

export const ListeJoueurs = memo(function ListeJoueurs({
  equipes,
  joueurs,
  selection,
  onChoisir,
  onToutAfficher,
}: ListeJoueursProps) {
  return (
    <>
      <div className="row-between">
        <h2 className="section-title">Joueurs suivis</h2>
        <span id="players-tags">
          <CuTags ids={["CU-C04 P1"]} />
        </span>
      </div>
      <p className="field-hint">
        Sélectionnez un joueur pour le mettre en évidence. Pourcentage : part du
        temps où il est suivi.
      </p>
      <button
        className="btn btn-ghost btn-sm"
        id="clear-selection"
        type="button"
        hidden={selection === null}
        onClick={onToutAfficher}
      >
        Tout afficher
      </button>
      <div id="player-list">
        {(["a", "b"] as const).map((equipe) => (
          <Fragment key={equipe}>
            <h3 className={styles["team-title"]}>{equipes[equipe].nom}</h3>
            <ul className={styles["player-list"]}>
              {joueurs
                .filter((p) => p.equipe === equipe)
                .map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className={styles["player-item"]}
                      aria-pressed={selection === p.id}
                      data-id={p.id}
                      // Nom accessible séparé (corrigé par rapport à la
                      // maquette : nom et poste collés, « Antoine RouxMeneur »).
                      aria-label={`${p.nom === p.id ? p.id : `${p.id}, ${p.nom}`}, ${p.poste} · n°${p.numero ?? "–"}, suivi ${p.confiance} %`}
                      onClick={() => onChoisir(p.id)}
                    >
                      <span className={`legend-swatch is-${equipe}`} />
                      <span className={styles.num}>
                        {p.nom === p.id ? "" : p.id}
                      </span>
                      <span className={styles.who}>
                        {p.nom}
                        <span>
                          {p.poste} · n°{p.numero ?? "–"}
                        </span>
                      </span>
                      <span className={styles.conf}>{p.confiance} %</span>
                    </button>
                  </li>
                ))}
            </ul>
          </Fragment>
        ))}
      </div>
    </>
  );
});
