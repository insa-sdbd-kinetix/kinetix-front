import { poseTir } from "../lib/illustrationTir";
import styles from "./IllustrationTir.module.css";

interface IllustrationTirProps {
  /** Instant du cycle de tir, de 0 à 1 (voir usePhaseCycle). */
  phase: number;
}

/** Basketteur qui tire et marque (illustration de progression de nouvelle-analyse.html). */
export function IllustrationTir({ phase }: IllustrationTirProps) {
  const pose = poseTir(phase);
  return (
    <svg
      className={styles.shot}
      id="shot"
      viewBox="0 0 320 200"
      role="img"
      aria-label="Illustration : un basketteur tire et marque en boucle pendant l'analyse"
    >
      <line className={styles.floor} x1="10" y1="182" x2="310" y2="182" />
      <path className={styles.arc} d="M86 46 Q175 -40 264 58" />
      {/* Panier */}
      <path className={styles.hoop} d="M292 182 V50 H280" />
      <line className={styles.hoop} x1="280" y1="34" x2="280" y2="80" />
      <path
        className={styles.hoop}
        d="M252 66 L257 86 H271 L276 66 M258 66 L262 86 M270 66 L266 86"
      />
      <line
        className={
          pose.marque ? `${styles.rim} ${styles["is-scored"]}` : styles.rim
        }
        x1="250"
        y1="66"
        x2="278"
        y2="66"
      />
      {/* Joueur */}
      <g className={styles.figure}>
        <circle cx="70" cy={pose.teteCy} r="10" />
        <line x1="70" y1={pose.torseY1} x2="70" y2={pose.torseY2} />
        <polyline points={pose.jambeGauche} />
        <polyline points={pose.jambeDroite} />
        <polyline points={pose.brasArriere} />
        <polyline points={pose.brasAvant} />
      </g>
      {/* Ballon */}
      <g transform={pose.ballon}>
        <circle className={styles.ball} r="7" />
        <path className={styles["ball-seam"]} d="M-7 0 H7 M0 -7 Q4 0 0 7" />
      </g>
    </svg>
  );
}
