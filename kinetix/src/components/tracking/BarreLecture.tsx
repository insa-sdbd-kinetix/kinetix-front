/* Barre de lecture du tracking (tracking.html) : reculer / lecture / avancer,
   temps courant, barre de temps avec repères d'événements, vitesse.

   Le temps courant, la barre, le curseur et la valeur du champ changent à
   chaque image : `majTemps()` (poignée exposée au lecteur) les écrit
   directement dans le DOM, sans rendu React. */

import { memo, useImperativeHandle, useRef, type Ref } from "react";
import type { Evenement } from "../../api/types";
import { formatTimecode } from "../../lib/timecode";
import styles from "./Tracking.module.css";

export interface Repere {
  t: number;
  equipe: Evenement["equipe"];
  majeur: boolean;
  /** Infobulle : « 00:12:34 · Panier à 3 points de… ». */
  titre: string;
}

export interface BarreLecturePoignee {
  majTemps(t: number): void;
}

interface BarreLectureProps {
  /** Début de l'extrait dans la vidéo source (s) : base des timecodes affichés. */
  debutExtrait: number;
  duree: number;
  enLecture: boolean;
  /** « ×1 », « ×2 », « ×0,5 ». */
  libelleVitesse: string;
  reperes: readonly Repere[];
  onLecture: () => void;
  onReculer: () => void;
  onAvancer: () => void;
  onVitesse: () => void;
  onDeplacer: (t: number) => void;
  ref?: Ref<BarreLecturePoignee>;
}

export const BarreLecture = memo(function BarreLecture({
  debutExtrait,
  duree,
  enLecture,
  libelleVitesse,
  reperes,
  onLecture,
  onReculer,
  onAvancer,
  onVitesse,
  onDeplacer,
  ref,
}: BarreLectureProps) {
  const courant = useRef<HTMLElement>(null);
  const barre = useRef<HTMLDivElement>(null);
  const curseur = useRef<HTMLSpanElement>(null);
  const champ = useRef<HTMLInputElement>(null);

  /* updateTimeUI de la maquette (hors événement actif, géré par le lecteur). */
  useImperativeHandle(
    ref,
    () => ({
      majTemps(t) {
        const pct = duree ? (t / duree) * 100 : 0;
        const tc = formatTimecode(debutExtrait + t);
        if (courant.current) courant.current.textContent = tc;
        if (barre.current) barre.current.style.width = pct + "%";
        if (curseur.current) curseur.current.style.left = pct + "%";
        if (champ.current) {
          champ.current.value = String(Math.floor(t));
          champ.current.setAttribute("aria-valuetext", tc);
        }
      },
    }),
    [debutExtrait, duree],
  );

  return (
    <div className={styles.controls}>
      <button
        className="btn btn-ghost btn-icon btn-sm"
        id="back10"
        type="button"
        aria-label="Reculer de 10 secondes"
        onClick={onReculer}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M11 7 6 12l5 5M18 7l-5 5 5 5" />
        </svg>
      </button>
      <button
        className="btn btn-secondary btn-icon btn-sm"
        id="play"
        type="button"
        aria-label={enLecture ? "Pause" : "Lecture"}
        onClick={onLecture}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {enLecture ? (
            <path
              className={styles["pause-icon"]}
              d="M7 5h4v14H7zM13 5h4v14h-4z"
            />
          ) : (
            <path className={styles["play-icon"]} d="M8 5v14l11-7z" />
          )}
        </svg>
      </button>
      <button
        className="btn btn-ghost btn-icon btn-sm"
        id="fwd10"
        type="button"
        aria-label="Avancer de 10 secondes"
        onClick={onAvancer}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m13 7 5 5-5 5M6 7l5 5-5 5" />
        </svg>
      </button>
      <span className={`${styles.timecode} mono`}>
        {/* Texte écrit par majTemps(). */}
        <strong id="time-current" ref={courant} />
        {" / "}
        <span id="time-total">{formatTimecode(debutExtrait + duree)}</span>
      </span>
      <div className={styles.timeline}>
        <div className="progress progress-sm">
          <div className="progress-bar" id="timeline-bar" ref={barre} />
        </div>
        <span
          className={styles["timeline-thumb"]}
          id="timeline-thumb"
          ref={curseur}
        />
        <input
          ref={champ}
          type="range"
          id="seek"
          min="0"
          max={duree}
          step="1"
          defaultValue="0"
          aria-label="Position de lecture"
          onChange={(e) => onDeplacer(Number(e.target.value))}
        />
        {/* Repères réservés à la souris (hors tabulation, masqués aux
            technologies d'assistance) : chacun reprend un événement du fil
            rouge, dont les boutons offrent le même déplacement au clavier
            (même filtre, même instant). Garanti par Tracking.test.tsx. */}
        <div className={styles["timeline-markers"]} id="timeline-markers">
          {reperes.map((r, i) => (
            <button
              key={i}
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              className={[
                styles["timeline-marker"],
                r.equipe && styles[`is-${r.equipe}`],
                r.majeur && styles["is-major"],
              ]
                .filter(Boolean)
                .join(" ")}
              style={{
                left: (duree ? (r.t / duree) * 100 : 0).toFixed(3) + "%",
              }}
              data-t={r.t.toFixed(2)}
              title={r.titre}
              onClick={() => onDeplacer(Number(r.t.toFixed(2)))}
            />
          ))}
        </div>
      </div>
      <button
        className="btn btn-ghost btn-sm mono"
        id="speed"
        type="button"
        aria-label={`Vitesse de lecture : ${libelleVitesse}`}
        onClick={onVitesse}
      >
        {libelleVitesse}
      </button>
    </div>
  );
});
