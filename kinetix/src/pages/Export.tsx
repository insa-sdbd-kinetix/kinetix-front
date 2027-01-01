/* Exports foot via l’API, simulation séparée avec demo=1. */

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  estErreurApi,
  useAnalyseOuDefaut,
  useAnalyses,
  useCreerExport,
  useExport,
  useExports,
} from "../api/requetes";
import type {
  Analyse,
  DemandeExport,
  DonneeExport,
  Export as ExportApi,
  FormatExport,
} from "../api/types";
import { EtatChargement } from "../components/EtatChargement";
import { EtatErreur } from "../components/EtatErreur";
import {
  cochesPourFormat,
  DONNEES,
  donneeDesactivee,
  donneesRetenues,
  erreurPlage,
  FORMATS,
  indiceVideo,
  LIBELLES_FORMAT,
  palierProgression,
  resumeExport,
  tailleExport,
} from "../lib/export";
import { formatDate, formatDateHeure } from "../lib/format";
import { useModeDemo, useParametreUrl } from "../lib/parametresUrl";
import { SPORTS } from "../lib/sports";
import { formatTimecode, parseTimecode } from "../lib/timecode";
import { useTitrePage } from "../lib/useTitrePage";
import styles from "./Export.module.css";

type Plage = "all" | "custom";

const COCHES_INITIALES: Record<DonneeExport, boolean> = {
  positions: true,
  trajectoires: true,
  "stats-generales": false,
  "stats-joueurs": false,
  video: false,
};

function detailErreur(e: unknown): string {
  return estErreurApi(e) ? e.message : "Une erreur inattendue est survenue.";
}

export function Export() {
  useTitrePage("Exporter les données");

  const [idUrl, ecrireAnalyse] = useParametreUrl("analyse");
  const demo = useModeDemo();
  const analyses = useAnalyses();
  const parDefaut = useAnalyseOuDefaut(idUrl, demo ? "basket" : "foot");
  const idChoisi = idUrl ?? parDefaut.data?.id;
  const analyse =
    analyses.data?.find((a) => a.id === idChoisi) ??
    (parDefaut.data?.id === idChoisi ? parDefaut.data : undefined);

  let formulaire;
  if (analyses.data && analyse) {
    formulaire = (
      <Formulaire
        key={demo ? "demo" : "foot"}
        analyses={analyses.data}
        analyse={analyse}
        onChoisirAnalyse={ecrireAnalyse}
      />
    );
  } else if (!demo && !idUrl && analyses.data?.length === 0) {
    formulaire = (
      <p className="empty card">Aucune analyse de foot à exporter.</p>
    );
  } else if (analyses.isError) {
    formulaire = (
      <EtatErreur
        titre="Impossible de charger les analyses."
        erreur={analyses.error}
        onReessayer={() => void analyses.refetch()}
        enCours={analyses.isFetching}
      />
    );
  } else if (parDefaut.isError) {
    formulaire = (
      <EtatErreur
        titre="Impossible de charger l'analyse."
        erreur={parDefaut.error}
        onReessayer={() => void parDefaut.refetch()}
        enCours={parDefaut.isFetching}
      />
    );
  } else {
    formulaire = <EtatChargement message="Chargement des analyses…" />;
  }

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-header-text">
          <h1>Exporter les données</h1>
          <p className="page-subtitle">
            {demo
              ? "Récupérez les résultats d'une analyse pour vos outils (tableur, logiciel vidéo, scripts)."
              : "Téléchargez les données du match en CSV ou en JSON."}
          </p>
        </div>
      </header>

      {formulaire}

      <ExportsRecents />
    </div>
  );
}

/* ---- Formulaire --------------------------------------------------------- */

interface FormulaireProps {
  analyses: readonly Analyse[];
  analyse: Analyse;
  onChoisirAnalyse: (id: string) => void;
}

function Formulaire({ analyses, analyse, onChoisirAnalyse }: FormulaireProps) {
  const demo = useModeDemo();
  const [coches, setCoches] = useState(COCHES_INITIALES);
  const [format, setFormat] = useState<FormatExport>("csv");
  const [plage, setPlage] = useState<Plage>("all");
  /* Saisie de l'extrait personnalisé ; en « Toute l'analyse », les champs
     affichent 00:00:00 et la durée de l'analyse (syncRange de la maquette). */
  const [saisieDebut, setSaisieDebut] = useState("00:00:00");
  const [saisieFin, setSaisieFin] = useState("");

  const creation = useCreerExport();
  const [suiviId, setSuiviId] = useState<string | null>(null);
  const [derniereDemande, setDerniereDemande] = useState<DemandeExport | null>(
    null,
  );
  const suivi = useExport(suiviId);
  const exp = suiviId ? suivi.data : undefined;

  const complet = formatTimecode(analyse.duree);
  const personnalise = plage === "custom";
  const debut = personnalise ? saisieDebut : "00:00:00";
  const fin = personnalise ? saisieFin : complet;
  const erreur = personnalise ? erreurPlage(debut, fin, analyse.duree) : "";
  const debutS = parseTimecode(debut);
  const finS = personnalise ? parseTimecode(fin) : analyse.duree;
  const partiel = !demo && (debutS !== 0 || finS !== analyse.duree);
  const statBloquee = (d: DonneeExport) => partiel && d.startsWith("stats-");
  const donnees = donneesRetenues(coches, format).filter(
    (d) => !statBloquee(d),
  );
  const choix = demo ? DONNEES : DONNEES.filter((d) => d.valeur !== "video");
  const formats = demo
    ? FORMATS
    : FORMATS.filter((f) => f.valeur === "csv" || f.valeur === "json");

  const echecSuivi = suiviId !== null && suivi.isError;
  const echecExport = !echecSuivi && exp?.etat === "erreur";
  const occupe =
    creation.isPending ||
    (suiviId !== null && !echecSuivi && exp?.etat === "en_cours");
  const pret = !occupe && exp?.etat === "pret";
  const progression = occupe && exp ? Math.round(exp.progression * 100) : 0;

  const lien = useRef<HTMLAnchorElement>(null);
  const telechargementLance = useRef(false);
  useEffect(() => {
    if (!pret) telechargementLance.current = false;
    else if (lien.current && !telechargementLance.current) {
      telechargementLance.current = true;
      lien.current.click();
    }
  }, [pret, exp?.urlTelechargement]);

  /* Fin de la préparation : focus sur le message de fin (corrigé par
     rapport à la maquette, où le focus était perdu). */
  const messageFin = useRef<HTMLParagraphElement>(null);
  const boutonExport = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (pret) messageFin.current?.focus();
  }, [pret]);

  function choisirFormat(f: FormatExport) {
    setFormat(f);
    setCoches((c) => cochesPourFormat(c, f));
  }

  function basculer(d: DonneeExport) {
    // Avec le format MP4, la maquette recoche aussitôt la vidéo annotée.
    if (d === "video" && format === "mp4") return;
    setCoches((c) => ({ ...c, [d]: !c[d] }));
  }

  function choisirPlage(p: Plage) {
    if (p === "custom" && !personnalise) {
      setSaisieDebut("00:00:00");
      setSaisieFin(complet);
    }
    setPlage(p);
  }

  function lancer(demande: DemandeExport) {
    setSuiviId(null);
    setDerniereDemande(demande);
    creation.mutate(demande, { onSuccess: (e) => setSuiviId(e.id) });
  }

  function surEnvoi(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (occupe || !donnees.length || erreur) return;
    if (debutS === null || finS === null) return;
    lancer({
      analyseId: analyse.id,
      donnees,
      format,
      debut: debutS,
      fin: finS,
    });
    // Envoi par Entrée depuis un champ bientôt désactivé : le focus passe au
    // bouton Exporter, qui reste focalisable pendant la préparation.
    boutonExport.current?.focus();
  }

  let messageErreur = "";
  let reessayer: (() => void) | null = null;
  if (creation.isError) {
    messageErreur =
      "Impossible de lancer l'export. " + detailErreur(creation.error);
  } else if (echecSuivi) {
    messageErreur =
      "Impossible de suivre la préparation de l'export. " +
      detailErreur(suivi.error);
    reessayer = () => void suivi.refetch();
  } else if (echecExport) {
    messageErreur = "La préparation de l'export a échoué.";
    const demande = derniereDemande;
    if (demande) reessayer = () => lancer(demande);
  }

  const options = analyses.some((a) => a.id === analyse.id)
    ? analyses
    : [analyse, ...analyses];

  /* Pendant la préparation, le formulaire est figé (fieldset disabled) et
     le bouton Exporter reste focalisable (aria-disabled) pour ne pas perdre
     le focus ; corrigé par rapport à la maquette. */
  const exportImpossible = !donnees.length || Boolean(erreur);

  return (
    <form
      className={`card panel ${styles["export-form"]}`}
      id="export-form"
      noValidate
      onSubmit={surEnvoi}
    >
      <div className={styles["form-section"]}>
        <label className="field-label" htmlFor="analysis">
          Analyse
        </label>
        <div className={`select-wrap ${styles["analysis-picker"]}`}>
          <select
            className="select"
            id="analysis"
            value={analyse.id}
            disabled={occupe}
            onChange={(e) => onChoisirAnalyse(e.target.value)}
          >
            {options.map((a) => (
              <option key={a.id} value={a.id}>
                {a.titre} · {SPORTS[a.sport]} · {formatDate(a.date)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset className={styles["form-section"]} disabled={occupe}>
        <legend>Données à inclure</legend>
        {partiel && (
          <p className="field-hint" role="status">
            Pour inclure les statistiques, choisissez « Toute l’analyse ».
          </p>
        )}
        <div className={styles["check-grid"]} id="data-choices">
          {choix.map((d) => (
            <label key={d.valeur} className="check">
              <input
                type="checkbox"
                name="data"
                value={d.valeur}
                id={d.valeur === "video" ? "data-video" : undefined}
                checked={!statBloquee(d.valeur) && coches[d.valeur]}
                disabled={
                  statBloquee(d.valeur) || donneeDesactivee(d.valeur, format)
                }
                onChange={() => basculer(d.valeur)}
              />
              <span className="check-text">
                {d.libelle}
                <span
                  className="field-hint"
                  id={d.valeur === "video" ? "video-hint" : undefined}
                >
                  {d.valeur === "video" ? indiceVideo(format) : d.indice}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={styles["form-section"]} disabled={occupe}>
        <legend>Format</legend>
        <div className={styles["choice-grid"]}>
          {formats.map((f) => (
            <label key={f.valeur} className={styles.choice}>
              <input
                type="radio"
                name="format"
                value={f.valeur}
                checked={format === f.valeur}
                onChange={() => choisirFormat(f.valeur)}
              />
              <span>
                <strong className={styles["choice-ext"]}>
                  {LIBELLES_FORMAT[f.valeur]}
                </strong>
                <span className="field-hint">{f.indice}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={styles["form-section"]} disabled={occupe}>
        <legend>Plage temporelle</legend>
        <label className="check">
          <input
            type="radio"
            name="range"
            value="all"
            checked={!personnalise}
            onChange={() => choisirPlage("all")}
          />
          <span>
            Toute l'analyse{" "}
            <span className="mono muted" id="range-all-label">
              (00:00:00 → {complet})
            </span>
          </span>
        </label>
        <label className="check">
          <input
            type="radio"
            name="range"
            value="custom"
            checked={personnalise}
            onChange={() => choisirPlage("custom")}
          />
          <span>Extrait personnalisé</span>
        </label>
        <div className={styles["range-row"]} id="range-row">
          <div className="field">
            <label className="field-label text-sm" htmlFor="range-start">
              Début
            </label>
            <input
              className="input input-mono"
              id="range-start"
              type="text"
              inputMode="numeric"
              maxLength={8}
              placeholder="HH:MM:SS"
              value={debut}
              disabled={!personnalise}
              aria-describedby="range-error"
              aria-invalid={erreur ? "true" : "false"}
              onChange={(e) => setSaisieDebut(e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label text-sm" htmlFor="range-end">
              Fin
            </label>
            <input
              className="input input-mono"
              id="range-end"
              type="text"
              inputMode="numeric"
              maxLength={8}
              placeholder="HH:MM:SS"
              value={fin}
              disabled={!personnalise}
              aria-describedby="range-error"
              aria-invalid={erreur ? "true" : "false"}
              onChange={(e) => setSaisieFin(e.target.value)}
            />
          </div>
        </div>
        <p
          className="field-error"
          id="range-error"
          role="alert"
          hidden={!erreur}
        >
          {erreur}
        </p>
      </fieldset>

      <div className={styles["submit-bar"]}>
        {/* Seuls la progression, par paliers, et le résultat sont annoncés
            (corrigé par rapport à la maquette : tout le bloc en aria-live,
            résumé relu à chaque frappe). */}
        <div className={styles["export-feedback"]}>
          <p className="text-sm muted" id="summary">
            {resumeExport(donnees.length, format, debut, fin)}
          </p>
          <div
            className="progress progress-sm"
            id="export-progress"
            hidden={!occupe}
            role="progressbar"
            aria-label="Préparation de l'export"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progression}
          >
            <div
              className="progress-bar"
              id="export-bar"
              style={{ width: `${progression}%` }}
            />
          </div>
          <p className="visually-hidden" aria-live="polite">
            {occupe
              ? `Préparation de l'export : ${palierProgression(progression)} %`
              : ""}
          </p>
          <p
            ref={messageFin}
            className="message message-success"
            id="export-done"
            hidden={!pret}
            tabIndex={-1}
          >
            {pret && exp && (
              <>
                {`Export prêt : ${exp.nomFichier} (${tailleExport(exp)}). `}
                {demo
                  ? "Le téléchargement démarrerait ici dans l'application finale."
                  : exp.urlTelechargement && (
                      <a
                        ref={lien}
                        href={exp.urlTelechargement}
                        download={exp.nomFichier}
                      >
                        Télécharger
                      </a>
                    )}
              </>
            )}
          </p>
          <p
            className="message message-error"
            id="export-error"
            role="alert"
            hidden={!messageErreur}
          >
            {messageErreur}
          </p>
          {reessayer && (
            <p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={reessayer}
                disabled={suivi.isFetching || creation.isPending}
              >
                Réessayer
              </button>
            </p>
          )}
        </div>
        <button
          ref={boutonExport}
          className="btn btn-primary"
          id="export-btn"
          type="submit"
          disabled={!occupe && exportImpossible}
          aria-disabled={occupe || undefined}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14" />
          </svg>
          <span id="export-label">{occupe ? "Préparation…" : "Exporter"}</span>
        </button>
      </div>
    </form>
  );
}

/* ---- Exports récents ------------------------------------------------------ */

/**
 * En démo, seuls les exports terminés sont visibles. L'état le plus
 * récent d'un export suivi (cache de useExport) remplace celui de la liste.
 */
function ExportsRecents() {
  const exports = useExports();
  return (
    <section className="card panel" aria-labelledby="recent-title">
      <div className="panel-header">
        <h2 id="recent-title">Exports récents</h2>
        <span className="text-sm muted">Conservés jusqu’à 30 jours</span>
      </div>
      {exports.isError ? (
        <EtatErreur
          titre="Impossible de charger les exports récents."
          erreur={exports.error}
          onReessayer={() => void exports.refetch()}
          enCours={exports.isFetching}
        />
      ) : exports.data?.length === 0 ? (
        <p className="muted">Aucun export récent.</p>
      ) : exports.data ? (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Fichier</th>
                <th scope="col">Analyse</th>
                <th scope="col">Format</th>
                <th scope="col" className="num">
                  Taille
                </th>
                <th scope="col">Date</th>
                <th scope="col">État</th>
              </tr>
            </thead>
            <tbody id="recent">
              {exports.data.map((e) => (
                <LigneExport key={e.id} exportListe={e} />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EtatChargement message="Chargement des exports récents…" />
      )}
    </section>
  );
}

function LigneExport({ exportListe }: { exportListe: ExportApi }) {
  // État le plus récent si l'export est suivi par le formulaire.
  const suivi = useExport(
    exportListe.etat === "en_cours" ? exportListe.id : null,
  );
  const e = suivi.data ?? exportListe;
  const demo = useModeDemo();
  if (demo && e.etat === "en_cours") return null;
  return (
    <tr>
      <td className={styles["file-cell"]}>
        {e.etat === "pret" && e.urlTelechargement ? (
          <a href={e.urlTelechargement} download={e.nomFichier}>
            {e.nomFichier}
          </a>
        ) : (
          e.nomFichier
        )}
      </td>
      <td>{e.titreAnalyse}</td>
      <td>{LIBELLES_FORMAT[e.format]}</td>
      <td className="num">{tailleExport(e)}</td>
      <td>{formatDateHeure(e.creeLe)}</td>
      <td>
        {e.etat === "en_cours" ? (
          suivi.isError ? (
            detailErreur(suivi.error)
          ) : (
            `En préparation · ${Math.round(e.progression * 100)} %`
          )
        ) : e.etat === "erreur" ? (
          <span className="chip chip-sm chip-danger">Échec</span>
        ) : e.expireBientot ? (
          <span className="chip chip-sm chip-warning">Expire bientôt</span>
        ) : (
          <span className="chip chip-sm chip-success">Prêt</span>
        )}
      </td>
    </tr>
  );
}
