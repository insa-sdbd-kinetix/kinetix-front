/* Image du lecteur de tracking (tracking.html) : vidéo factice en
   perspective (modes « Vidéo » et « Tracking réel ») et vue de dessus
   (« Tracking simplifié »).

   La structure SVG est rendue par React ; les positions changent à chaque
   image et sont écrites directement dans les attributs par `dessiner()`
   (poignée exposée au lecteur), sans rendu React. React ne gère que ce qui
   change rarement : mode, joueur sélectionné, tableau d'affichage. */

import {
  memo,
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type Ref,
} from "react";
import type { Joueur, SegmentTracking, Sport } from "../../api/types";
import {
  ballonVideo,
  ECART_ANNEAU_SELECTION,
  FILETS_PERSPECTIVE,
  FOND_ETIQUETTE,
  largeurFondEtiquette,
  FORMES_PERSPECTIVE,
  geometrieJoueurVideo,
  HAUTEUR_VIDEO,
  instantsTrainee,
  LARGEUR_VIDEO,
  pointsProjetes,
  RANGEES_TRIBUNE,
  RAYON_ANNEAU_BALLON,
  rayonBallonDessus,
  rayonJoueurDessus,
  SOL_PERSPECTIVE,
  TRAINEE_BALLON,
  TRAINEE_JOUEUR,
} from "../../lib/perspective";
import { INFOS_MODE, type ModeAffichage } from "../../lib/lectureTracking";
import { interpolerTracking } from "../../lib/tracking";
import { useTheme } from "../../theme/theme";
import { EtatChargement } from "../EtatChargement";
import { LignesTerrain } from "../Terrain";
import styles from "./Tracking.module.css";

/** Tableau d'affichage incrusté : position et marge autour du texte (repère 960 × 540). */
const TABLEAU = {
  x: 20,
  y: 20,
  largeurVide: 10,
  hauteur: 40,
  texteX: 34,
  texteY: 47,
  marge: 28,
};

export type SegmentsCharges = ReadonlyArray<SegmentTracking | undefined>;

export interface SceneTrackingPoignee {
  /**
   * Place joueurs, ballon et traînées à l'instant `t` (secondes, extrait).
   * Renvoie faux si les segments chargés ne couvrent pas `t` : l'image
   * précédente reste affichée.
   */
  dessiner(segments: SegmentsCharges, t: number): boolean;
}

interface SceneTrackingProps {
  sport: Sport;
  /** Laisser visibles les détections au-delà des lignes sans déplacer les points. */
  margeTerrain?: boolean;
  joueurs: readonly Joueur[];
  mode: ModeAffichage;
  selection: string | null;
  tableau: string;
  /** Message posé sur l'image tant qu'aucune position n'est affichée. */
  message: string | null;
  ref?: Ref<SceneTrackingPoignee>;
}

const classes = (...noms: Array<string | false | undefined>) =>
  noms.filter(Boolean).join(" ");

function poser(
  el: Element | undefined,
  nom: string,
  valeur: number,
  decimales: number,
) {
  el?.setAttribute(nom, valeur.toFixed(decimales));
}

export const SceneTracking = memo(function SceneTracking({
  sport,
  margeTerrain = false,
  joueurs,
  mode,
  selection,
  tableau,
  message,
  ref,
}: SceneTrackingProps) {
  /* Éléments animés, indexés par leur attribut data-cle (« tete-J4 »…). */
  const registre = useRef(new Map<string, Element>());
  const lier = useCallback((el: Element | null) => {
    const cle = el?.getAttribute("data-cle");
    if (el && cle) registre.current.set(cle, el);
  }, []);

  const texteTableau = useRef<SVGTextElement>(null);

  /* Vues affichées selon le mode (applyMode) : attribut hidden, comme la
     maquette ; les types de React ne le prévoient pas sur les éléments SVG. */
  const vueVideo = useRef<SVGSVGElement>(null);
  const vueDessus = useRef<SVGSVGElement>(null);
  const superposition = useRef<SVGGElement>(null);
  useLayoutEffect(() => {
    vueVideo.current?.toggleAttribute("hidden", mode === "simple");
    vueDessus.current?.toggleAttribute("hidden", mode !== "simple");
    superposition.current?.toggleAttribute("hidden", mode !== "reel");
  }, [mode]);
  const fondTableau = useRef<SVGRectElement>(null);

  useImperativeHandle(
    ref,
    () => ({
      dessiner(segments, t) {
        const maintenant = interpolerTracking(segments, t);
        if (!maintenant) return false;
        const el = (cle: string) => registre.current.get(cle);
        const afficher = (cle: string, visible: boolean) => {
          const element = el(cle);
          if (visible) element?.removeAttribute("display");
          else element?.setAttribute("display", "none");
        };

        const passeJoueurs = instantsTrainee(t, TRAINEE_JOUEUR).map((ti) =>
          interpolerTracking(segments, ti),
        );
        const ordre: Array<{ sil: Element; profondeur: number }> = [];

        for (const j of joueurs) {
          const p = maintenant.joueurs[j.id];
          for (const prefixe of ["sil", "cadre", "repere", "trainee"]) {
            afficher(`${prefixe}-${j.id}`, !!p);
          }
          if (!p) continue;
          const [x, y, z] = p;
          const g = geometrieJoueurVideo(x, y, z);

          poser(el(`tete-${j.id}`), "cx", g.tete.cx, 1);
          poser(el(`tete-${j.id}`), "cy", g.tete.cy, 1);
          poser(el(`tete-${j.id}`), "r", g.tete.r, 1);
          const corps = el(`corps-${j.id}`);
          poser(corps, "x", g.corps.x, 1);
          poser(corps, "y", g.corps.y, 1);
          poser(corps, "width", g.corps.width, 1);
          poser(corps, "height", g.corps.height, 1);
          poser(corps, "rx", g.corps.rx, 1);

          const boite = el(`boite-${j.id}`);
          poser(boite, "x", g.boite.x, 1);
          poser(boite, "y", g.boite.y, 1);
          poser(boite, "width", g.boite.width, 1);
          poser(boite, "height", g.boite.height, 1);
          poser(el(`fond-${j.id}`), "x", g.fondEtiquette.x, 1);
          poser(el(`fond-${j.id}`), "y", g.fondEtiquette.y, 1);
          poser(el(`etiquette-${j.id}`), "x", g.etiquette.x, 1);
          poser(el(`etiquette-${j.id}`), "y", g.etiquette.y, 1);

          /* Vue de dessus : la taille du point traduit la hauteur (CU-C21) */
          const r = rayonJoueurDessus(z);
          const point = el(`point-${j.id}`);
          poser(point, "cx", x, 2);
          poser(point, "cy", y, 2);
          poser(point, "r", r, 2);
          const anneau = el(`anneau-${j.id}`);
          poser(anneau, "cx", x, 2);
          poser(anneau, "cy", y, 2);
          poser(anneau, "r", r + ECART_ANNEAU_SELECTION, 2);

          const trainee: string[] = [];
          for (const passe of passeJoueurs) {
            const tp = passe?.joueurs[j.id];
            if (!tp) trainee.length = 0;
            else trainee.push(tp[0].toFixed(2) + "," + tp[1].toFixed(2));
          }
          el(`trainee-${j.id}`)?.setAttribute("points", trainee.join(" "));

          const sil = el(`sil-${j.id}`);
          if (sil) ordre.push({ sil, profondeur: g.profondeur });
        }

        /* Du fond vers l'avant, le ballon toujours au-dessus. */
        const ballon = el("ballon-video");
        const groupe = ballon?.parentNode;
        if (groupe) {
          ordre
            .sort((a, b) => a.profondeur - b.profondeur)
            .forEach((o) => groupe.insertBefore(o.sil, ballon));
        }

        for (const cle of [
          "ballon-video",
          "anneau-ballon",
          "ballon-dessus",
          "trainee-ballon-video",
          "trainee-ballon-dessus",
        ]) {
          afficher(cle, !!maintenant.ballon);
        }
        if (!maintenant.ballon) return true;
        const [bx, by, bz] = maintenant.ballon;
        const bv = ballonVideo(bx, by, bz);
        poser(ballon, "cx", bv.cx, 1);
        poser(ballon, "cy", bv.cy, 1);
        poser(ballon, "r", bv.r, 1);
        poser(el("anneau-ballon"), "cx", bv.cx, 1);
        poser(el("anneau-ballon"), "cy", bv.cy, 1);
        const ballonDessus = el("ballon-dessus");
        poser(ballonDessus, "cx", bx, 2);
        poser(ballonDessus, "cy", by, 2);
        poser(ballonDessus, "r", rayonBallonDessus(bz), 2);

        const traineeVideo: string[] = [];
        const traineeDessus: string[] = [];
        for (const ti of instantsTrainee(t, TRAINEE_BALLON)) {
          const passe = interpolerTracking(segments, ti);
          if (!passe?.ballon) {
            traineeVideo.length = 0;
            traineeDessus.length = 0;
            continue;
          }
          const [px, py, pz] = passe.ballon;
          const v = ballonVideo(px, py, pz);
          traineeVideo.push(v.cx.toFixed(1) + "," + v.cy.toFixed(1));
          traineeDessus.push(px.toFixed(2) + "," + py.toFixed(2));
        }
        el("trainee-ballon-video")?.setAttribute(
          "points",
          traineeVideo.join(" "),
        );
        el("trainee-ballon-dessus")?.setAttribute(
          "points",
          traineeDessus.join(" "),
        );
        return true;
      },
    }),
    [joueurs],
  );

  /* Largeur du fond du tableau d'affichage, mesurée sur le texte (updateBoard).
     La vue caméra est masquée en mode simplifié : mesure au retour. */
  useLayoutEffect(() => {
    if (mode === "simple") return;
    const texte = texteTableau.current;
    if (!texte || typeof texte.getComputedTextLength !== "function") return;
    const w = texte.getComputedTextLength();
    fondTableau.current?.setAttribute(
      "width",
      String(Math.ceil(w) + TABLEAU.marge),
    );
  }, [tableau, mode]);

  /* Fond de chaque étiquette d'identifiant adapté à la longueur du texte
     (corrigé par rapport à la maquette : largeur fixe). Mesure possible
     seulement quand la superposition est affichée (mode « Tracking réel »),
     et refaite au changement de DA (la police mono change). */
  const { da } = useTheme();
  useLayoutEffect(() => {
    if (mode !== "reel") return;
    for (const j of joueurs) {
      const texte = registre.current.get(`etiquette-${j.id}`);
      const fond = registre.current.get(`fond-${j.id}`);
      if (!(texte instanceof SVGTextElement) || !fond) continue;
      if (typeof texte.getComputedTextLength !== "function") continue;
      const w = texte.getComputedTextLength();
      if (w > 0) fond.setAttribute("width", largeurFondEtiquette(w).toFixed(1));
    }
  }, [joueurs, mode, da]);

  const filet = FILETS_PERSPECTIVE[sport];

  return (
    <div className={styles.viewport}>
      <svg
        id="view-video"
        viewBox={`0 0 ${LARGEUR_VIDEO} ${HAUTEUR_VIDEO}`}
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Vidéo du match (aperçu factice)"
        ref={vueVideo}
      >
        <g id="video-court">
          <rect
            className="court-stands"
            x="0"
            y="0"
            width={LARGEUR_VIDEO}
            height={HAUTEUR_VIDEO}
          />
          {RANGEES_TRIBUNE.map((y) => (
            <line
              key={y}
              className={styles["stand-row"]}
              x1="0"
              y1={y}
              x2={LARGEUR_VIDEO}
              y2={y}
            />
          ))}
          <polygon
            className="court-bg"
            points={pointsProjetes(SOL_PERSPECTIVE)}
          />
          {FORMES_PERSPECTIVE[sport].map((forme, i) => (
            <polyline
              key={i}
              className="court-line"
              points={pointsProjetes(forme)}
            />
          ))}
          {filet && (
            <polyline className="court-net" points={pointsProjetes(filet)} />
          )}
        </g>
        {/* Ordre des silhouettes modifié à chaque image (profondeur) : la
            liste des joueurs est fixe, React ne déplace jamais ces nœuds. */}
        <g id="video-players">
          {joueurs.map((j) => (
            <g
              key={j.id}
              ref={lier}
              data-cle={`sil-${j.id}`}
              className={classes(
                styles[`sil-${j.equipe}`],
                selection !== null && selection !== j.id && styles["is-dimmed"],
              )}
            >
              <circle ref={lier} data-cle={`tete-${j.id}`} />
              <rect ref={lier} data-cle={`corps-${j.id}`} />
            </g>
          ))}
          <circle
            ref={lier}
            data-cle="ballon-video"
            className={styles["video-ball"]}
          />
        </g>
        <g id="video-overlay" ref={superposition}>
          <polyline
            ref={lier}
            data-cle="trainee-ballon-video"
            className={styles["ball-trail"]}
            id="ov-ball-trail"
            points=""
          />
          <circle
            ref={lier}
            data-cle="anneau-ballon"
            className={styles["ball-ring"]}
            id="ov-ball-ring"
            r={RAYON_ANNEAU_BALLON}
          />
          <g id="ov-boxes">
            {joueurs.map((j) => (
              <g
                key={j.id}
                ref={lier}
                data-cle={`cadre-${j.id}`}
                className={classes(
                  selection !== null &&
                    selection !== j.id &&
                    styles["is-dimmed"],
                  selection === j.id && styles["is-selected"],
                )}
              >
                <rect
                  ref={lier}
                  data-cle={`boite-${j.id}`}
                  className={styles[`box-${j.equipe}`]}
                />
                <rect
                  ref={lier}
                  data-cle={`fond-${j.id}`}
                  className={styles["label-bg"]}
                  width={FOND_ETIQUETTE.largeur}
                  height={FOND_ETIQUETTE.hauteur}
                />
                <text
                  ref={lier}
                  data-cle={`etiquette-${j.id}`}
                  className={styles[`label-${j.equipe}`]}
                >
                  {j.id}
                </text>
              </g>
            ))}
          </g>
        </g>
        <g id="scoreboard">
          <rect
            ref={fondTableau}
            className={styles["scoreboard-bg"]}
            id="scoreboard-bg"
            x={TABLEAU.x}
            y={TABLEAU.y}
            width={TABLEAU.largeurVide}
            height={TABLEAU.hauteur}
          />
          <text
            ref={texteTableau}
            className={styles["scoreboard-text"]}
            id="scoreboard-text"
            x={TABLEAU.texteX}
            y={TABLEAU.texteY}
          >
            {tableau}
          </text>
        </g>
      </svg>

      <svg
        id="view-top"
        viewBox={margeTerrain ? "-8 -4.5 176 99" : "0 0 160 90"}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Vue de dessus schématique : joueurs et ballon en points, taille selon la hauteur"
        ref={vueDessus}
      >
        <g id="top-court">
          <rect className="court-bg" x="-8" y="-4.5" width="176" height="99" />
          <LignesTerrain sport={sport} />
        </g>
        <g id="top-trails">
          {joueurs.map((j) => (
            <polyline
              key={j.id}
              ref={lier}
              data-cle={`trainee-${j.id}`}
              className={classes(
                styles[`trail-${j.equipe}`],
                selection !== null && selection !== j.id && styles["is-dimmed"],
              )}
            />
          ))}
        </g>
        <g id="top-players">
          {joueurs.map((j) => (
            <g
              key={j.id}
              ref={lier}
              data-cle={`repere-${j.id}`}
              className={classes(
                selection !== null && selection !== j.id && styles["is-dimmed"],
                selection === j.id && styles["is-selected"],
              )}
            >
              <circle
                ref={lier}
                data-cle={`anneau-${j.id}`}
                className={styles["select-ring"]}
              />
              <circle
                ref={lier}
                data-cle={`point-${j.id}`}
                className={`dot-${j.equipe}`}
              />
            </g>
          ))}
        </g>
        <polyline
          ref={lier}
          data-cle="trainee-ballon-dessus"
          className={styles["trail-ball"]}
          id="top-ball-trail"
          points=""
        />
        <circle
          ref={lier}
          data-cle="ballon-dessus"
          className={styles["top-ball"]}
          id="top-ball"
          r="1.5"
        />
      </svg>
      <span className={styles["mode-badge"]} id="mode-badge">
        {INFOS_MODE[mode].badge}
      </span>
      {message && (
        <EtatChargement
          className={styles["viewport-status"]}
          message={message}
        />
      )}
    </div>
  );
});
