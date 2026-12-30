/* Fil rouge des événements (CU-C18) de tracking.html : filtres par type,
   nombre d'événements, liste cliquable avec l'événement en cours. */

import { memo, useLayoutEffect, useRef } from "react";
import type { Evenement, TypeEvenement } from "../../api/types";
import { formatTimecode } from "../../lib/timecode";
import { CuTags } from "../CuTags";
import styles from "./Tracking.module.css";

interface FilEvenementsProps {
  types: readonly TypeEvenement[];
  /** Clés des types affichés. */
  typesActifs: ReadonlySet<string>;
  onBasculerType: (cle: string) => void;
  /** Événements retenus par les filtres, triés par temps. */
  evenements: readonly Evenement[];
  /** Indice, dans `evenements`, de l'événement en cours (-1 : aucun). */
  actif: number;
  /** Panneau affiché : l'événement en cours est alors gardé visible. */
  visible: boolean;
  debutExtrait: number;
  onChoisir: (t: number) => void;
}

export const FilEvenements = memo(function FilEvenements({
  types,
  typesActifs,
  onBasculerType,
  evenements,
  actif,
  visible,
  debutExtrait,
  onChoisir,
}: FilEvenementsProps) {
  const fil = useRef<HTMLOListElement>(null);

  /* Garde l'événement en cours visible, sans faire défiler la page. */
  useLayoutEffect(() => {
    const feed = fil.current;
    if (!visible || actif < 0 || !feed) return;
    const item = feed.children[actif] as HTMLElement | undefined;
    if (!item) return;
    if (
      item.offsetTop < feed.scrollTop ||
      item.offsetTop + item.offsetHeight > feed.scrollTop + feed.clientHeight
    ) {
      feed.scrollTop = Math.max(0, item.offsetTop - feed.clientHeight / 3);
    }
  }, [actif, visible, evenements]);

  const n = evenements.length;

  return (
    <>
      <div className="row-between">
        <h2 className="section-title" id="feed-title">
          Événements clés
        </h2>
        <span id="feed-tags">
          <CuTags ids={["CU-C18 P1"]} />
        </span>
      </div>
      <div
        className={styles.filters}
        id="filters"
        role="group"
        aria-label="Filtrer par type d'événement"
      >
        {types.map((ty) => (
          <button
            key={ty.cle}
            type="button"
            className="chip-toggle"
            aria-pressed={typesActifs.has(ty.cle)}
            data-type={ty.cle}
            onClick={() => onBasculerType(ty.cle)}
          >
            {ty.libelle} <span className="count">{ty.nombre}</span>
          </button>
        ))}
      </div>
      <p className="field-hint" id="feed-count">
        {n + (n > 1 ? " événements" : " événement")} · cliquez pour vous
        positionner
      </p>
      <ol
        className={styles.feed}
        id="feed"
        aria-labelledby="feed-title"
        ref={fil}
      >
        {n === 0 ? (
          <li className={styles["feed-empty"]}>
            Aucun événement pour ces filtres.
          </li>
        ) : (
          evenements.map((e, k) => (
            <li key={e.indice}>
              <button
                type="button"
                className={styles["feed-item"]}
                data-k={k}
                aria-current={k === actif ? "time" : undefined}
                onClick={() => onChoisir(e.t)}
              >
                <span className={styles["feed-time"]}>
                  {formatTimecode(debutExtrait + e.t)}
                </span>
                <span
                  className={e.majeur ? "event-code is-major" : "event-code"}
                >
                  {e.code}
                </span>
                <span className={styles["feed-body"]}>
                  <span className={styles["feed-label"]}>
                    {e.equipe && <span className={`team-dot is-${e.equipe}`} />}
                    {e.libelle}
                  </span>
                  {e.score && (
                    <span className={styles["feed-score"]}>
                      Score : {e.score}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))
        )}
      </ol>
    </>
  );
});
