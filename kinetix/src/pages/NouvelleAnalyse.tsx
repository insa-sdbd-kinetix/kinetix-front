/* Nouvelle analyse (archive/maquette/pages/nouvelle-analyse.html) : import de
   la vidéo, configuration, progression animée de l'analyse.
   Écarts volontaires : l'analyse est créée par useCreerAnalyse() et sa
   progression suivie par useProgression() (l'animation de tir tourne en boucle
   tant que l'analyse est en cours, la barre suit l'API) ; « Voir le tracking »
   mène à /tracking?demo=1&analyse=<id> ; erreurs de création et de suivi affichées. */

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  type Ref,
  type SyntheticEvent,
} from "react";
import { Link, useLocation } from "react-router";
import {
  ErreurApi,
  estErreurApi,
  useCreerAnalyse,
  useProgression,
} from "../api/requetes";
import type { Analyse, DemandeAnalyse } from "../api/types";
import { EtatErreur } from "../components/EtatErreur";
import { IllustrationTir } from "../components/IllustrationTir";
import { Terrain } from "../components/Terrain";
import { INSTANT_PANIER } from "../lib/illustrationTir";
import {
  detecterSport,
  estVideo,
  formatTailleVideo,
  messageFichierRefuse,
  titreDepuisNom,
  validerExtrait,
} from "../lib/importVideo";
import { cssDurationMs, usePrefersReducedMotion } from "../lib/motion";
import { estSport, SPORTS, type Sport } from "../lib/sports";
import { formatTimecode } from "../lib/timecode";
import { usePhaseCycle } from "../lib/usePhaseCycle";
import { useTitrePage } from "../lib/useTitrePage";
import styles from "./NouvelleAnalyse.module.css";

/** Vidéo de démonstration proposée sous la zone de dépôt (contenu de la page). */
const DEMO = {
  nom: "match_u17_vs_lyon.mp4",
  duree: 42 * 60 + 18,
  meta: "MP4 · 1920 × 1080 · 25 i/s · 1,8 Go",
};

/** Durée d'un cycle de tir si la variable CSS est absente (valeur de tokens.css). */
const CYCLE_TIR_PAR_DEFAUT_MS = 2200;

type Etape = "import" | "config" | "progress";

const ETAPES: readonly { id: Etape; libelle: string }[] = [
  { id: "import", libelle: "Import" },
  { id: "config", libelle: "Configuration" },
  { id: "progress", libelle: "Analyse" },
];

const ORDRE: readonly Etape[] = ETAPES.map((e) => e.id);

const TIMECODE_VIDE = "--:--:--";

type Apercu =
  | { type: "aucun" }
  | { type: "demo" }
  | {
      type: "video";
      url: string;
      nom: string;
      /** « MP4 · 512 Mo » : début des métadonnées affichées. */
      metaBase: string;
      /** Durée lue, affichée en badge ; null tant qu'elle est inconnue. */
      badge: number | null;
    }
  | { type: "indisponible"; sport: Sport };

/** Résultat de la dernière validation (validate() de la maquette). */
interface EtatValidation {
  erreur: string;
  /** undefined : pas encore validé (pas d'attribut aria-invalid). */
  debutInvalide?: boolean;
  finInvalide?: boolean;
  dureeExtrait: string;
  peutLancer: boolean;
}

const VALIDATION_INITIALE: EtatValidation = {
  erreur: "",
  dureeExtrait: TIMECODE_VIDE,
  peutLancer: false,
};

interface Lancement {
  analyse: Analyse;
  demande: DemandeAnalyse;
  /** « match.mp4 · extrait 00:00:00 → 00:42:18 · Basket » */
  resume: string;
}

function detailErreur(e: unknown): string {
  return estErreurApi(e) ? e.message : "Une erreur inattendue est survenue.";
}

export function NouvelleAnalyse() {
  useTitrePage("Nouvelle analyse");
  // Le lien « Nouvelle analyse » recharge la page dans la maquette : une
  // nouvelle entrée d'historique remonte le parcours, donc repart de l'import.
  const { key } = useLocation();
  return <Parcours key={key} />;
}

function Parcours() {
  const [etape, setEtape] = useState<Etape>("import");

  /* Fichier et aperçu */
  const [fichier, setFichier] = useState<File | null>(null);
  const [nom, setNom] = useState("");
  const [duree, setDuree] = useState<number | null>(null);
  const [apercu, setApercu] = useState<Apercu>({ type: "aucun" });
  const [meta, setMeta] = useState("");
  const [erreurImport, setErreurImport] = useState("");
  const [survol, setSurvol] = useState(false);
  const urlRef = useRef<string | null>(null);

  /* Configuration */
  const [titre, setTitre] = useState("");
  const [titreModifie, setTitreModifie] = useState(false);
  const [erreurTitre, setErreurTitre] = useState(false);
  const [titreInvalide, setTitreInvalide] = useState<boolean | undefined>();
  const [sport, setSport] = useState<Sport>("basket");
  const [sportModifie, setSportModifie] = useState(false);
  const [sportManuel, setSportManuel] = useState(false);
  const [texteDuree, setTexteDuree] = useState(TIMECODE_VIDE);
  const [debut, setDebut] = useState("00:00:00");
  const [fin, setFin] = useState("");
  const [validation, setValidation] =
    useState<EtatValidation>(VALIDATION_INITIALE);

  /* Analyse */
  const creation = useCreerAnalyse();
  const [lancement, setLancement] = useState<Lancement | null>(null);

  const champFichier = useRef<HTMLInputElement>(null);
  const titreImport = useRef<HTMLHeadingElement>(null);
  const titreConfig = useRef<HTMLHeadingElement>(null);
  const titreProgression = useRef<HTMLHeadingElement>(null);

  /* ---- Navigation entre étapes : focus sur le titre de l'étape ---------- */
  const etapeAffichee = useRef(etape);
  useEffect(() => {
    if (etapeAffichee.current === etape) return;
    etapeAffichee.current = etape;
    const titre =
      etape === "import"
        ? titreImport
        : etape === "config"
          ? titreConfig
          : titreProgression;
    titre.current?.focus({ preventScroll: false });
  }, [etape]);

  /* Libère l'URL de l'aperçu au démontage. */
  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  /* Évite que le navigateur ouvre le fichier s'il est lâché hors de la zone. */
  useEffect(() => {
    const empecher = (e: Event) => e.preventDefault();
    window.addEventListener("dragover", empecher);
    window.addEventListener("drop", empecher);
    return () => {
      window.removeEventListener("dragover", empecher);
      window.removeEventListener("drop", empecher);
    };
  }, []);

  /* ---- Étape 1 : import ------------------------------------------------- */
  function ouvrirSelecteur() {
    const champ = champFichier.current;
    if (!champ) return;
    champ.value = "";
    champ.click();
  }

  function libererUrl() {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
  }

  function chargerFichier(f: File) {
    if (!estVideo(f)) {
      setErreurImport(messageFichierRefuse(f.name));
      return;
    }
    setErreurImport("");
    libererUrl();
    const url = URL.createObjectURL(f);
    urlRef.current = url;
    setFichier(f);
    setNom(f.name);
    setDuree(null);

    const ext = (f.name.split(".").pop() || "").toUpperCase();
    const metaBase = `${ext} · ${formatTailleVideo(f.size)}`;
    setMeta(metaBase + " · lecture des métadonnées…");
    setApercu({ type: "video", url, nom: f.name, metaBase, badge: null });

    entrerConfig(f.name);
    setTexteDuree("Lecture…");
    setValidation((v) => ({ ...v, peutLancer: false }));
  }

  function utiliserDemo() {
    setErreurImport("");
    libererUrl();
    setFichier(null);
    setNom(DEMO.nom);
    setDuree(DEMO.duree);
    setApercu({ type: "demo" });
    setMeta(DEMO.meta + " · vidéo de démonstration");
    const t = entrerConfig(DEMO.nom);
    appliquerDuree(DEMO.duree, t);
  }

  function surChangementFichier(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) chargerFichier(f);
  }

  function surDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setSurvol(true);
  }

  function surDragLeave(e: DragEvent<HTMLDivElement>) {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null))
      setSurvol(false);
  }

  function surDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setSurvol(false);
    const f = e.dataTransfer?.files[0];
    if (f) chargerFichier(f);
  }

  /* Métadonnées de la vidéo lues par le navigateur. */
  function surMetadonnees(e: SyntheticEvent<HTMLVideoElement>) {
    if (apercu.type !== "video") return;
    const video = e.currentTarget;
    const d = Number.isFinite(video.duration)
      ? Math.floor(video.duration)
      : null;
    setDuree(d);
    const dims = video.videoWidth
      ? ` · ${video.videoWidth} × ${video.videoHeight}`
      : "";
    setMeta(apercu.metaBase + dims);
    try {
      video.currentTime = Math.min(1, video.duration / 10);
    } catch {
      /* aperçu sur la 1re image */
    }
    if (d !== null) setApercu({ ...apercu, badge: d });
    appliquerDuree(d, titre);
  }

  function surErreurVideo() {
    if (apercu.type !== "video") return;
    setApercu({ type: "indisponible", sport });
    setMeta(
      apercu.metaBase +
        " · aperçu indisponible (codec non lu par le navigateur)",
    );
    setDuree(null);
    appliquerDuree(null, titre);
  }

  /* ---- Étape 2 : configuration ----------------------------------------- */

  /** Prépare la configuration pour `nomFichier` ; renvoie le titre en vigueur. */
  function entrerConfig(nomFichier: string): string {
    let t = titre;
    if (!titreModifie) {
      t = titreDepuisNom(nomFichier);
      setTitre(t);
    }
    if (!sportModifie) {
      setSport(detecterSport(nomFichier));
      setSportManuel(false);
    }
    setErreurTitre(false);
    setTitreInvalide(undefined);
    if (etape !== "config") setEtape("config");
    return t;
  }

  function appliquerDuree(d: number | null, titreCourant: string) {
    setTexteDuree(d === null ? "Durée inconnue" : formatTimecode(d));
    const nouvelleFin = d === null ? "" : formatTimecode(d);
    setDebut("00:00:00");
    setFin(nouvelleFin);
    valider(titreCourant, "00:00:00", nouvelleFin, d);
  }

  /** Valide la saisie, met à jour l'affichage ; renvoie l'extrait si tout est valide. */
  function valider(
    t: string,
    debutSaisi: string,
    finSaisie: string,
    d: number | null,
  ): { debut: number; fin: number } | null {
    const titreOk = t.trim() !== "";
    const r = validerExtrait(debutSaisi, finSaisie, d);
    const extraitOk = !r.erreur && r.debut !== null && r.fin !== null;
    setValidation({
      erreur: r.erreur,
      debutInvalide: r.debutInvalide,
      finInvalide: r.finInvalide,
      dureeExtrait:
        extraitOk && r.debut !== null && r.fin !== null
          ? formatTimecode(r.fin - r.debut)
          : TIMECODE_VIDE,
      peutLancer: titreOk && extraitOk,
    });
    return titreOk && extraitOk && r.debut !== null && r.fin !== null
      ? { debut: r.debut, fin: r.fin }
      : null;
  }

  function surTitre(e: ChangeEvent<HTMLInputElement>) {
    const t = e.target.value;
    setTitreModifie(true);
    setTitre(t);
    const vide = t.trim() === "";
    setErreurTitre(vide);
    setTitreInvalide(vide);
    valider(t, debut, fin, duree);
  }

  function surSport(e: ChangeEvent<HTMLSelectElement>) {
    if (estSport(e.target.value)) setSport(e.target.value);
    setSportModifie(true);
    setSportManuel(true);
  }

  function surDebut(e: ChangeEvent<HTMLInputElement>) {
    setDebut(e.target.value);
    valider(titre, e.target.value, fin, duree);
  }

  function surFin(e: ChangeEvent<HTMLInputElement>) {
    setFin(e.target.value);
    valider(titre, debut, e.target.value, duree);
  }

  function lancer(demande: DemandeAnalyse, resume: string) {
    creation.mutate(demande, {
      onSuccess: (analyse) => {
        setLancement({ analyse, demande, resume });
        setEtape("progress");
      },
      // Échec d'une relance depuis l'étape de progression : retour à la
      // configuration, où l'erreur est affichée et la saisie conservée.
      onError: () => setEtape("config"),
    });
  }

  function surEnvoi(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const extrait = valider(titre, debut, fin, duree);
    if (!extrait || creation.isPending) return;
    lancer(
      {
        fichier,
        nomFichier: nom,
        titre: titre.trim(),
        sport,
        debut: extrait.debut,
        fin: extrait.fin,
      },
      `${nom} · extrait ${formatTimecode(extrait.debut)} → ${formatTimecode(extrait.fin)} · ${SPORTS[sport]}`,
    );
  }

  const rangEtape = ORDRE.indexOf(etape);

  return (
    <div className={styles.stage}>
      <ol className={styles.steps} aria-label="Étapes de l'analyse">
        {ETAPES.map((e, i) => (
          <li
            key={e.id}
            data-step={e.id}
            aria-current={e.id === etape ? "step" : undefined}
            className={i < rangEtape ? styles["is-done"] : undefined}
          >
            <span className={styles["step-num"]}>{i + 1}</span>
            {e.libelle}
          </li>
        ))}
      </ol>

      {/* État 1 : import */}
      <section
        className={styles["stage-step"]}
        id="step-import"
        aria-labelledby="import-title"
        hidden={etape !== "import"}
      >
        {/* Zone de dépôt pour le glisser-déposer ; le bouton « Choisir une
            vidéo » est le seul contrôle qui ouvre le sélecteur (corrigé par
            rapport à la maquette : zone cliquable à la souris seulement, et
            clic du bouton propagé en un second click()). */}
        <div
          className={
            survol
              ? `${styles.dropzone} ${styles["is-dragover"]}`
              : styles.dropzone
          }
          id="dropzone"
          onDragEnter={surDragOver}
          onDragOver={surDragOver}
          onDragLeave={surDragLeave}
          onDrop={surDrop}
        >
          <svg
            className={styles["dropzone-icon"]}
            viewBox="0 0 48 48"
            aria-hidden="true"
          >
            <rect x="6" y="10" width="36" height="26" rx="4" />
            <path d="M21 18v10l8-5z" />
            <path d="M16 42h16" />
          </svg>
          <h1 id="import-title" ref={titreImport} tabIndex={-1}>
            Importer une vidéo de match
          </h1>
          <p className="muted">
            Glissez-déposez votre fichier ici, ou sélectionnez-le depuis votre
            ordinateur.
          </p>
          <button
            className="btn btn-primary"
            id="choose-video"
            type="button"
            onClick={ouvrirSelecteur}
          >
            Choisir une vidéo
          </button>
          <input
            ref={champFichier}
            className="visually-hidden"
            id="file-input"
            type="file"
            accept="video/*"
            tabIndex={-1}
            aria-hidden="true"
            onChange={surChangementFichier}
          />
          <div className={styles.formats} aria-label="Formats acceptés">
            <span className="chip chip-sm">MP4</span>
            <span className="chip chip-sm">MOV</span>
            <span className="chip chip-sm">MKV</span>
            <span className="chip chip-sm">AVI</span>
            <span className="chip chip-sm">WEBM</span>
          </div>
          <p className="field-hint">
            Formats acceptés : MP4, MOV, MKV, AVI, WebM · 4 Go maximum · 720p
            minimum recommandé
          </p>
        </div>
        <p
          className="message message-error"
          id="import-error"
          role="alert"
          hidden={!erreurImport || etape !== "import"}
        >
          {etape === "import" ? erreurImport : ""}
        </p>
        <button
          className="link"
          id="demo-link"
          type="button"
          onClick={utiliserDemo}
        >
          Utiliser une vidéo de démonstration
        </button>
      </section>

      {/* État 2 : configuration */}
      <section
        className={styles["stage-step"]}
        id="step-config"
        aria-labelledby="config-title"
        hidden={etape !== "config"}
      >
        <div className={`card panel ${styles.config}`}>
          <div className="panel-header">
            <h1 id="config-title" ref={titreConfig} tabIndex={-1}>
              Configurer l'analyse
            </h1>
          </div>

          <div className={styles["config-grid"]}>
            <div className="stack-sm">
              <div className="thumb" id="config-thumb">
                <ApercuVideo
                  apercu={apercu}
                  onMetadonnees={surMetadonnees}
                  onErreur={surErreurVideo}
                />
              </div>
              <p className={`${styles["file-name"]} mono`} id="file-name">
                {nom}
              </p>
              <p className="text-sm muted" id="file-meta">
                {meta}
              </p>
              <div>
                <button
                  className="btn btn-secondary"
                  id="change-video"
                  type="button"
                  onClick={ouvrirSelecteur}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4" />
                  </svg>
                  Changer de vidéo
                </button>
              </div>
              {/* Fichier refusé choisi par « Changer de vidéo » : l'erreur
                  s'affiche ici, et non dans l'étape d'import masquée. */}
              {etape === "config" && erreurImport && (
                <p
                  className="message message-error"
                  id="change-error"
                  role="alert"
                >
                  {erreurImport}
                </p>
              )}
            </div>

            <form
              className="stack"
              id="config-form"
              noValidate
              onSubmit={surEnvoi}
            >
              <div className="field">
                <label className="field-label" htmlFor="title">
                  Titre de l'analyse{" "}
                  <span className="required" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  className="input"
                  id="title"
                  name="title"
                  type="text"
                  required
                  autoComplete="off"
                  aria-describedby="title-error"
                  aria-invalid={titreInvalide}
                  value={titre}
                  onChange={surTitre}
                />
                <p
                  className="field-error"
                  id="title-error"
                  hidden={!erreurTitre}
                >
                  Le titre de l'analyse est obligatoire.
                </p>
              </div>

              <div className="field">
                <div className={styles["label-row"]}>
                  <label className="field-label" htmlFor="sport">
                    Sport détecté
                  </label>
                  <span
                    className={
                      sportManuel
                        ? `${styles["auto-hint"]} ${styles["is-manual"]}`
                        : styles["auto-hint"]
                    }
                    id="sport-hint"
                  >
                    {sportManuel
                      ? "Modifié manuellement"
                      : "Détecté automatiquement"}
                  </span>
                </div>
                <div className="select-wrap">
                  <select
                    className="select"
                    id="sport"
                    name="sport"
                    aria-describedby="sport-hint"
                    value={sport}
                    onChange={surSport}
                  >
                    {(Object.keys(SPORTS) as Sport[]).map((s) => (
                      <option key={s} value={s}>
                        {SPORTS[s]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <dl className={styles["duration-box"]}>
                <dt className="muted">Durée totale de la vidéo</dt>
                <dd id="total-duration">{texteDuree}</dd>
              </dl>

              <fieldset className={styles.extract}>
                <legend>Extrait à analyser</legend>
                <div className={styles["timecode-row"]}>
                  <div className="field">
                    <label className="field-label text-sm" htmlFor="start">
                      Début
                    </label>
                    <input
                      className="input input-mono"
                      id="start"
                      name="start"
                      type="text"
                      inputMode="numeric"
                      placeholder="HH:MM:SS"
                      maxLength={8}
                      aria-describedby="extract-error"
                      aria-invalid={validation.debutInvalide}
                      value={debut}
                      onChange={surDebut}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label text-sm" htmlFor="end">
                      Fin
                    </label>
                    <input
                      className="input input-mono"
                      id="end"
                      name="end"
                      type="text"
                      inputMode="numeric"
                      placeholder="HH:MM:SS"
                      maxLength={8}
                      aria-describedby="extract-error"
                      aria-invalid={validation.finInvalide}
                      value={fin}
                      onChange={surFin}
                    />
                  </div>
                </div>
                <p
                  className="field-error"
                  id="extract-error"
                  role="alert"
                  hidden={!validation.erreur}
                >
                  {validation.erreur}
                </p>
                <p className={`${styles["extract-summary"]} text-sm`}>
                  <span>Durée de l'extrait sélectionné</span>
                  <strong className="mono" id="extract-duration">
                    {validation.dureeExtrait}
                  </strong>
                </p>
              </fieldset>
            </form>
          </div>

          {creation.isError && (
            <p
              className={`message message-error ${styles["launch-error"]}`}
              id="launch-error"
              role="alert"
            >
              Impossible de lancer l'analyse. {detailErreur(creation.error)}
            </p>
          )}

          <div className={`${styles["config-footer"]} row-between`}>
            <p className="field-hint">
              <span aria-hidden="true">*</span> Champ obligatoire
            </p>
            <button
              className="btn btn-primary"
              id="launch"
              type="submit"
              form="config-form"
              disabled={!validation.peutLancer || creation.isPending}
              aria-busy={creation.isPending || undefined}
            >
              {creation.isPending ? "Envoi en cours…" : "Lancer l'analyse"}
            </button>
          </div>
        </div>
      </section>

      {/* État 3 : progression */}
      <section
        className={styles["stage-step"]}
        id="step-progress"
        aria-labelledby="progress-title"
        hidden={etape !== "progress"}
      >
        {lancement ? (
          <EtapeProgression
            key={lancement.analyse.id}
            lancement={lancement}
            titreRef={titreProgression}
            onRelancer={() => lancer(lancement.demande, lancement.resume)}
            relanceEnCours={creation.isPending}
          />
        ) : (
          <EtapeProgression titreRef={titreProgression} />
        )}
      </section>
    </div>
  );
}

/* ---- Aperçu de la vidéo ---------------------------------------------------- */

function ApercuVideo({
  apercu,
  onMetadonnees,
  onErreur,
}: {
  apercu: Apercu;
  onMetadonnees: (e: SyntheticEvent<HTMLVideoElement>) => void;
  onErreur: () => void;
}) {
  switch (apercu.type) {
    case "demo":
      return (
        <>
          <Terrain sport="basket" />
          <span className="thumb-badge">{formatTimecode(DEMO.duree)}</span>
        </>
      );
    case "video":
      return (
        <>
          <video
            key={apercu.url}
            preload="metadata"
            muted
            playsInline
            aria-label={`Aperçu de ${apercu.nom}`}
            src={apercu.url}
            onLoadedMetadata={onMetadonnees}
            onError={onErreur}
          />
          {apercu.badge !== null && (
            <span className="thumb-badge">{formatTimecode(apercu.badge)}</span>
          )}
        </>
      );
    case "indisponible":
      return <Terrain sport={apercu.sport} players={false} />;
    default:
      return null;
  }
}

/* ---- Étape 3 : progression ---------------------------------------------- */

interface EtapeProgressionProps {
  /** Absent tant qu'aucune analyse n'est lancée (étape masquée). */
  lancement?: Lancement;
  titreRef: Ref<HTMLHeadingElement>;
  onRelancer?: () => void;
  relanceEnCours?: boolean;
}

function EtapeProgression({
  lancement,
  titreRef,
  onRelancer,
  relanceEnCours = false,
}: EtapeProgressionProps) {
  const analyse = lancement?.analyse;
  const progression = useProgression(analyse?.id);
  const p = progression.data;
  const terminee = p?.etat === "terminee";
  const echec = p?.etat === "erreur";
  const enCours =
    Boolean(analyse) && !terminee && !echec && !progression.isError;

  const reduit = usePrefersReducedMotion();
  const [cycle] = useState(() =>
    cssDurationMs("--duration-shot-loop", CYCLE_TIR_PAR_DEFAUT_MS),
  );
  // Le premier tir part après une courte attente pour que le panier tombe
  // à peu près quand la première étape se termine (une étape par cycle).
  const phase = usePhaseCycle(
    enCours && !reduit,
    cycle,
    cycle * (1 - INSTANT_PANIER),
  );
  // Mouvement réduit : joueur figé en position de tir ; à l'arrêt : pose de départ.
  const instant = !enCours ? 0 : reduit ? 0.3 : phase;

  const total = p?.totalEtapes ?? 0;
  const faites = p?.etapesTerminees ?? 0;
  const pct = total ? Math.round((faites / total) * 100) : 0;
  let libelle = "";
  if (terminee) libelle = "Analyse terminée";
  else if (p && total) libelle = p.etapes[Math.min(faites, total - 1)] ?? "";
  const compte = p ? `Étape ${Math.min(faites + 1, total)} / ${total}` : "";

  const lienTracking = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (terminee) lienTracking.current?.focus();
  }, [terminee]);

  return (
    <div className={styles["progress-stage"]}>
      <IllustrationTir phase={instant} />

      <div className="stack-sm">
        <h1 id="progress-title" ref={titreRef} tabIndex={-1}>
          {terminee ? "Analyse terminée" : "Analyse en cours"}
        </h1>
        <p className="muted" id="progress-video">
          {lancement?.resume}
        </p>
      </div>

      <div className={styles["progress-block"]} id="progress-block">
        <div className="row-between">
          <span id="progress-step" aria-live="polite">
            {libelle}
          </span>
          <span className="mono" id="progress-pct">
            {pct} %
          </span>
        </div>
        <div
          className="progress"
          id="progress"
          role="progressbar"
          aria-label="Progression de l'analyse"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
        >
          <div className="progress-bar" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-sm muted mono" id="progress-count">
          {compte}
        </p>
      </div>

      {progression.isError && (
        <EtatErreur
          className={styles["progress-error"]}
          titre="Impossible de suivre la progression de l'analyse."
          erreur={progression.error}
          onReessayer={() => void progression.refetch()}
          enCours={progression.isFetching}
        />
      )}
      {echec && (
        <EtatErreur
          className={styles["progress-error"]}
          titre="L'analyse a échoué."
          erreur={
            new ErreurApi(
              500,
              p?.messageErreur ?? "Le traitement de la vidéo n'a pas abouti.",
              "analyse_en_erreur",
            )
          }
          onReessayer={onRelancer}
          enCours={relanceEnCours}
        />
      )}

      <div
        className={styles["progress-done"]}
        id="progress-done"
        hidden={!terminee}
      >
        <p className="message message-success" id="done-message" role="status">
          {terminee && analyse
            ? `« ${analyse.titre} » est prête : joueurs et ballon suivis sur ${formatTimecode(analyse.duree)} de vidéo.`
            : ""}
        </p>
        <div className="row">
          <Link
            ref={lienTracking}
            className="btn btn-primary"
            id="see-tracking"
            to={
              analyse
                ? `/tracking?demo=1&analyse=${encodeURIComponent(analyse.id)}`
                : "/tracking?demo=1"
            }
          >
            Voir le tracking
          </Link>
        </div>
        <Link className="link" to="/nouvelle-analyse">
          Nouvelle analyse
        </Link>
      </div>
    </div>
  );
}
