/* Lecteur de tracking (tracking.html) une fois l'analyse, les participants et
   les événements chargés : en-tête, image, barre de lecture, fil rouge,
   joueurs suivis, légende.

   Boucle de rendu : le temps courant vit dans une référence ; à chaque image,
   la scène SVG et la barre de lecture sont mises à jour directement dans le
   DOM (poignées `dessiner` et `majTemps`), sans rendu React. Un état React
   ne change que pour ce qui varie rarement : événement en cours, tableau
   d'affichage, fenêtre de tracking à charger, lecture, mode, sélection.

   Segments : fenêtres alignées de 30 s (fenetreTracking). Sont demandés la
   fenêtre courante, la précédente (traînées au début d'une fenêtre) et,
   pendant la lecture, la suivante (préchargement, l'animation ne se fige pas
   au changement de fenêtre). Tant qu'aucun segment chargé ne couvre
   l'instant (saut dans la barre de temps), l'image précédente reste affichée. */

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Link } from "react-router";
import { useSegmentTracking } from "../../api/requetes";
import type { Analyse, JournalEvenements, Participants } from "../../api/types";
import { formatDate } from "../../lib/format";
import { useParametreUrl } from "../../lib/parametresUrl";
import { SPORTS } from "../../lib/sports";
import { formatTimecode } from "../../lib/timecode";
import {
  debutFenetre,
  INFOS_MODE,
  libelleVitesse,
  tempsDepart,
  VITESSES,
  type ModeAffichage,
} from "../../lib/lectureTracking";
import {
  dernierIndiceAvant,
  DUREE_SEGMENT_TRACKING,
  evenementsDeScore,
  fenetreTracking,
  tableauA,
} from "../../lib/tracking";
import { indiceOngletApresTouche } from "../../lib/onglets";
import { useBoucleLecture } from "../../lib/useBoucleLecture";
import { CuTags } from "../CuTags";
import { CuToggle } from "../CuToggle";
import { EtatErreur } from "../EtatErreur";
import { Segmented, type SegmentedOption } from "../Segmented";
import {
  BarreLecture,
  type BarreLecturePoignee,
  type Repere,
} from "./BarreLecture";
import { FilEvenements } from "./FilEvenements";
import { ListeJoueurs } from "./ListeJoueurs";
import {
  SceneTracking,
  type SceneTrackingPoignee,
  type SegmentsCharges,
} from "./SceneTracking";
import styles from "./Tracking.module.css";

/** Pas des boutons « Reculer » et « Avancer », en secondes. */
const PAS_SAUT = 10;

/** Avance de l'événement en cours sur le temps de lecture (updateActive). */
const AVANCE_EVENEMENT = 0.05;

/** Au-delà, seuls les repères qui changent le score sont posés sur la barre. */
const REPERES_MAX = 150;

/** Délai avant d'écrire `t` dans l'URL après un déplacement (ms). */
const DELAI_URL_MS = 300;

const OPTIONS_MODE: readonly SegmentedOption<ModeAffichage>[] = [
  { value: "video", label: "Vidéo" },
  { value: "simple", label: "Tracking simplifié" },
  { value: "reel", label: "Tracking réel" },
];

type Onglet = "feed" | "players";
const ONGLETS: readonly Onglet[] = ["feed", "players"];

interface LecteurTrackingProps {
  demo: boolean;
  analyse: Analyse;
  participants: Participants;
  journal: JournalEvenements;
}

export function LecteurTracking({
  demo,
  analyse,
  participants,
  journal,
}: LecteurTrackingProps) {
  const duree = analyse.duree;
  const debutExtrait = analyse.debut;
  const evenements = journal.evenements;
  const evenementsScore = useMemo(
    () => evenementsDeScore(evenements),
    [evenements],
  );

  const [parametreT, ecrireT] = useParametreUrl("t");
  /* Le paramètre `t` n'est lu qu'au montage, comme au chargement de la page. */
  const [tempsInitial] = useState(() =>
    tempsDepart(parametreT ?? (demo ? null : "0"), duree),
  );
  const tempsRef = useRef(tempsInitial);

  /* ---- État rare ---------------------------------------------------------- */
  const [mode, setMode] = useState<ModeAffichage>(demo ? "video" : "simple");
  const [selection, setSelection] = useState<string | null>(null);
  const [onglet, setOnglet] = useState<Onglet>("feed");
  const [typesActifs, setTypesActifs] = useState<ReadonlySet<string>>(
    () => new Set(journal.types.map((ty) => ty.cle)),
  );
  const [indiceVitesse, setIndiceVitesse] = useState(0);
  const [enLecture, setEnLecture] = useState(false);
  const [dernierEvenement, setDernierEvenement] = useState(() =>
    dernierIndiceAvant(evenements, tempsInitial + AVANCE_EVENEMENT),
  );
  const [tableau, setTableau] = useState(() =>
    tableauA(evenementsScore, journal.tableauInitial, tempsInitial),
  );
  const [fenetre, setFenetre] = useState(() =>
    debutFenetre(tempsInitial, duree),
  );
  const [imagePrete, setImagePrete] = useState(false);

  /* Copies des états lus pendant la boucle, pour ne rien redemander à React. */
  const rare = useRef({
    dernierEvenement,
    tableau,
    fenetre,
    imagePrete,
    enLecture,
  });

  /* ---- Segments de tracking ---------------------------------------------- */
  const courante = fenetreTracking(fenetre, duree);
  const precedente = fenetreTracking(
    Math.max(0, fenetre - DUREE_SEGMENT_TRACKING),
    duree,
  );
  const suivante = fenetreTracking(courante.fin, duree);
  const segCourant = useSegmentTracking(
    analyse.id,
    courante.debut,
    courante.fin,
  );
  const segPrecedent = useSegmentTracking(
    analyse.id,
    precedente.debut,
    precedente.fin,
    fenetre > 0,
  );
  const segSuivant = useSegmentTracking(
    analyse.id,
    suivante.debut,
    suivante.fin,
    enLecture && courante.fin < duree,
  );
  const segments = useRef<SegmentsCharges>([]);

  const scene = useRef<SceneTrackingPoignee>(null);
  const barre = useRef<BarreLecturePoignee>(null);

  /** Met l'affichage à l'instant `t` : DOM direct, état React seulement s'il change. */
  const synchroniser = useCallback(
    (t: number) => {
      const r = rare.current;
      const dessine = scene.current?.dessiner(segments.current, t) ?? false;
      if (dessine && !r.imagePrete) {
        r.imagePrete = true;
        setImagePrete(true);
      }
      barre.current?.majTemps(t);

      const ev = dernierIndiceAvant(evenements, t + AVANCE_EVENEMENT);
      if (ev !== r.dernierEvenement) {
        r.dernierEvenement = ev;
        setDernierEvenement(ev);
      }
      const tab = tableauA(evenementsScore, journal.tableauInitial, t);
      if (tab !== r.tableau) {
        r.tableau = tab;
        setTableau(tab);
      }
      const f = debutFenetre(t, duree);
      if (f !== r.fenetre) {
        r.fenetre = f;
        setFenetre(f);
      }
    },
    [evenements, evenementsScore, journal.tableauInitial, duree],
  );

  /* Premier affichage, puis à chaque segment reçu : l'image courante peut
     enfin être dessinée (temps et barre sont posés dès le montage). */
  useLayoutEffect(() => {
    segments.current = [segCourant.data, segPrecedent.data, segSuivant.data];
    synchroniser(tempsRef.current);
  }, [segCourant.data, segPrecedent.data, segSuivant.data, synchroniser]);

  /* ---- Paramètre `t` dans l'URL (pause, déplacement) --------------------- */
  const ecrireTRef = useRef(ecrireT);
  useLayoutEffect(() => {
    ecrireTRef.current = ecrireT;
  });
  const minuteurUrl = useRef<number | undefined>(undefined);
  const ecrireTempsUrl = useCallback(() => {
    window.clearTimeout(minuteurUrl.current);
    const valeur = String(Math.round(tempsRef.current * 100) / 100);
    ecrireTRef.current(valeur);
  }, []);
  const planifierEcritureUrl = useCallback(() => {
    window.clearTimeout(minuteurUrl.current);
    minuteurUrl.current = window.setTimeout(() => {
      if (!rare.current.enLecture) ecrireTempsUrl();
    }, DELAI_URL_MS);
  }, [ecrireTempsUrl]);
  useEffect(() => () => window.clearTimeout(minuteurUrl.current), []);

  /* ---- Lecture ------------------------------------------------------------ */
  const changerLecture = useCallback(
    (on: boolean) => {
      rare.current.enLecture = on;
      setEnLecture(on);
      if (!on) ecrireTempsUrl();
    },
    [ecrireTempsUrl],
  );

  useBoucleLecture(enLecture, (dt) => {
    if (!rare.current.enLecture) return;
    let t = tempsRef.current + dt * VITESSES[indiceVitesse];
    const fin = t >= duree;
    if (fin) t = duree;
    tempsRef.current = t;
    if (fin) changerLecture(false);
    synchroniser(t);
  });

  const allerA = useCallback(
    (t: number) => {
      tempsRef.current = Math.max(0, Math.min(duree, t));
      synchroniser(tempsRef.current);
      planifierEcritureUrl();
    },
    [duree, synchroniser, planifierEcritureUrl],
  );

  const basculerLecture = useCallback(() => {
    if (!rare.current.enLecture && tempsRef.current >= duree)
      tempsRef.current = 0;
    changerLecture(!rare.current.enLecture);
  }, [duree, changerLecture]);
  const reculer = useCallback(
    () => allerA(tempsRef.current - PAS_SAUT),
    [allerA],
  );
  const avancer = useCallback(
    () => allerA(tempsRef.current + PAS_SAUT),
    [allerA],
  );
  const vitesseSuivante = useCallback(
    () => setIndiceVitesse((i) => (i + 1) % VITESSES.length),
    [],
  );

  /* ---- Fil rouge ------------------------------------------------------------ */
  const filtres = useMemo(
    () => evenements.filter((e) => typesActifs.has(e.type)),
    [evenements, typesActifs],
  );
  // Les événements sont triés : ceux de t ≤ temps + 0,05 sont ceux d'indice
  // ≤ dernierEvenement, donc le dernier filtré au plus à son instant.
  const actif =
    dernierEvenement < 0
      ? -1
      : dernierIndiceAvant(filtres, evenements[dernierEvenement].t);

  const basculerType = useCallback((cle: string) => {
    setTypesActifs((avant) => {
      const apres = new Set(avant);
      if (apres.has(cle)) apres.delete(cle);
      else apres.add(cle);
      return apres;
    });
  }, []);

  const reperes = useMemo<Repere[]>(() => {
    const liste =
      filtres.length > REPERES_MAX ? filtres.filter((e) => e.majeur) : filtres;
    return liste.map((e) => ({
      t: e.t,
      equipe: e.equipe,
      majeur: e.majeur,
      titre: formatTimecode(debutExtrait + e.t) + " · " + e.libelle,
    }));
  }, [filtres, debutExtrait]);

  /* ---- Onglets ------------------------------------------------------------- */
  const refsOnglets = useRef<Record<Onglet, HTMLButtonElement | null>>({
    feed: null,
    players: null,
  });
  function surToucheOnglet(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const j = indiceOngletApresTouche(e.key, i, ONGLETS.length);
    if (j === null) return;
    e.preventDefault();
    const suivant = ONGLETS[j];
    setOnglet(suivant);
    refsOnglets.current[suivant]?.focus();
  }

  /* ---- Joueurs ------------------------------------------------------------- */
  const choisirJoueur = useCallback(
    (id: string) => setSelection((s) => (s === id ? null : id)),
    [],
  );
  const toutAfficher = useCallback(() => setSelection(null), []);

  const { equipes, joueurs } = participants;
  const infosMode = INFOS_MODE[mode];
  const masqueEnMode = (modes: readonly ModeAffichage[]) =>
    !modes.includes(mode);

  let messageScene: string | null = null;
  if (!imagePrete && !segCourant.isError)
    messageScene = "Chargement du tracking…";

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-header-text">
          <h1 id="analysis-title">{analyse.titre}</h1>
          <p className={styles["info-row"]}>
            <span className="chip chip-sm" id="analysis-sport">
              {SPORTS[analyse.sport]}
            </span>
            <span>
              Analysée le{" "}
              <time id="analysis-date" dateTime={analyse.date}>
                {formatDate(analyse.date)}
              </time>
            </span>
            <span>
              Extrait{" "}
              <span className="mono" id="analysis-range">
                {formatTimecode(analyse.debut)} → {formatTimecode(analyse.fin)}
              </span>
            </span>
            <span id="analysis-count">
              {demo
                ? `${joueurs.length} joueurs suivis + ballon`
                : `${joueurs.length} pistes de joueurs`}
            </span>
            <span className={styles["live-score"]}>
              {/* Région annoncée : `tableau` ne change qu'avec le score
                  (corrigé par rapport à la maquette : score non annoncé). */}
              <span
                className={styles["live-score-annonce"]}
                aria-live="polite"
                aria-atomic="true"
              >
                {demo ? "Score à cet instant" : "Score de l’extrait"}{" "}
                <strong id="live-score">{tableau}</strong>
              </span>
              <span id="score-tags">
                <CuTags ids={["CU-C24 P1", "CU-C25 P1"]} />
              </span>
            </span>
          </p>
        </div>
        <div className="page-tools">
          <CuToggle />
          {demo && (
            <>
              <Link
                className="btn btn-secondary"
                id="link-general"
                to={`/donnees-generales?analyse=${encodeURIComponent(analyse.id)}`}
              >
                Données générales
              </Link>
              <Link
                className="btn btn-secondary"
                to={`/export?analyse=${encodeURIComponent(analyse.id)}`}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14" />
                </svg>
                Exporter
              </Link>
            </>
          )}
        </div>
      </header>

      <div className={styles["tracking-layout"]}>
        <section
          className={`card ${styles.player}`}
          aria-label="Lecteur de tracking"
        >
          <div className="row-between">
            {demo ? (
              <>
                <Segmented
                  id="mode"
                  aria-label="Mode d'affichage"
                  options={OPTIONS_MODE}
                  value={mode}
                  onChange={setMode}
                />
                <span className={`${styles["mode-hint"]} text-sm muted`}>
                  <span id="mode-hint">{infosMode.indication}</span>
                  <span id="mode-tags">
                    {infosMode.cu.length > 0 && <CuTags ids={infosMode.cu} />}
                  </span>
                </span>
              </>
            ) : (
              <>
                <strong>Suivi 2D</strong>
                <span className="text-sm muted">
                  Les points disparaissent en l’absence de détection.
                </span>
              </>
            )}
          </div>

          <SceneTracking
            ref={scene}
            margeTerrain={!demo}
            sport={analyse.sport}
            joueurs={joueurs}
            mode={mode}
            selection={selection}
            tableau={tableau}
            message={messageScene}
          />

          <BarreLecture
            ref={barre}
            debutExtrait={debutExtrait}
            duree={duree}
            enLecture={enLecture}
            libelleVitesse={libelleVitesse(VITESSES[indiceVitesse])}
            reperes={reperes}
            onLecture={basculerLecture}
            onReculer={reculer}
            onAvancer={avancer}
            onVitesse={vitesseSuivante}
            onDeplacer={allerA}
          />

          {segCourant.isError && (
            <EtatErreur
              titre="Impossible de charger les positions du tracking."
              erreur={segCourant.error}
              onReessayer={() => void segCourant.refetch()}
              enCours={segCourant.isFetching}
            />
          )}
        </section>

        <div className={styles.side}>
          <section className="card panel" aria-label="Événements et joueurs">
            <div
              className={`segmented ${styles["side-tabs"]}`}
              role="tablist"
              aria-label="Contenu de la colonne"
            >
              <button
                ref={(el) => {
                  refsOnglets.current.feed = el;
                }}
                type="button"
                role="tab"
                id="tab-feed"
                aria-selected={onglet === "feed"}
                aria-controls="panel-feed"
                tabIndex={onglet === "feed" ? 0 : -1}
                onClick={() => setOnglet("feed")}
                onKeyDown={(e) => surToucheOnglet(e, 0)}
              >
                Fil rouge
              </button>
              <button
                ref={(el) => {
                  refsOnglets.current.players = el;
                }}
                type="button"
                role="tab"
                id="tab-players"
                aria-selected={onglet === "players"}
                aria-controls="panel-players"
                tabIndex={onglet === "players" ? 0 : -1}
                onClick={() => setOnglet("players")}
                onKeyDown={(e) => surToucheOnglet(e, 1)}
              >
                Joueurs suivis
              </button>
            </div>

            <div
              className={styles["tab-panel"]}
              id="panel-feed"
              role="tabpanel"
              aria-labelledby="tab-feed"
              hidden={onglet !== "feed"}
            >
              <FilEvenements
                types={journal.types}
                typesActifs={typesActifs}
                onBasculerType={basculerType}
                evenements={filtres}
                actif={actif}
                visible={onglet === "feed"}
                debutExtrait={debutExtrait}
                onChoisir={allerA}
              />
            </div>

            <div
              className={styles["tab-panel"]}
              id="panel-players"
              role="tabpanel"
              aria-labelledby="tab-players"
              hidden={onglet !== "players"}
            >
              <ListeJoueurs
                equipes={equipes}
                joueurs={joueurs}
                selection={selection}
                onChoisir={choisirJoueur}
                onToutAfficher={toutAfficher}
              />
            </div>
          </section>

          <section className="card panel" aria-labelledby="legend-title">
            <h2 className="section-title" id="legend-title">
              Légende
            </h2>
            <ul className={`legend ${styles["legend-list"]}`}>
              <li className="legend-item">
                <span className="legend-swatch is-a" />
                <span id="legend-team-a">{equipes.a.nom}</span>
              </li>
              <li className="legend-item">
                <span className="legend-swatch is-b" />
                <span id="legend-team-b">{equipes.b.nom}</span>
              </li>
              <li
                className="legend-item"
                data-modes="simple"
                hidden={masqueEnMode(["simple"])}
              >
                <span className="legend-swatch is-ball" />
                Ballon
              </li>
              <li
                className="legend-item"
                data-modes="simple"
                hidden={masqueEnMode(["simple"])}
              >
                <span className={`legend-swatch ${styles["is-size"]}`} />
                Point plus gros = plus haut (saut, ballon en l'air){" "}
                <span id="legend-tags">
                  <CuTags ids={["CU-C21 P2"]} />
                </span>
              </li>
              <li
                className="legend-item"
                data-modes="simple reel"
                hidden={masqueEnMode(["simple", "reel"])}
              >
                <span className="legend-swatch is-line" />
                Trajectoire récente
              </li>
              <li
                className="legend-item"
                data-modes="reel"
                hidden={masqueEnMode(["reel"])}
              >
                <span className="legend-swatch is-box" />
                Boîte de détection + identifiant
              </li>
              <li className="legend-item">
                <span className={`legend-swatch ${styles["is-marker"]}`} />
                Repère d'événement sur la timeline
              </li>
            </ul>
          </section>
        </div>
      </div>
      {/* Tous les résultats foot réels viennent de SoccerTrack v2 : à lier à
          l'analyse dès que l'API servira des matchs d'une autre source. */}
      {!demo && analyse.sport === "foot" && (
        <p className="muted text-sm">
          Données issues de{" "}
          <a href="https://atomscott.github.io/SoccerTrack-v2/">
            SoccerTrack v2
          </a>{" "}
          (Scott et al., 2025), sous licence{" "}
          <a href="https://creativecommons.org/licenses/by/4.0/deed.fr">
            CC BY 4.0
          </a>
          , transformées par Kinetix : positions et événements calculés à
          partir de la vidéo.
        </p>
      )}
    </div>
  );
}
