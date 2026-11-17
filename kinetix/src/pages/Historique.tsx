/* Historique des analyses (archive/maquette/pages/historique.html).
   Écarts volontaires : cartes tirées de useAnalyses() ; liens vers
   /tracking?analyse=<id> ; recherche et filtre gardés dans l'URL (?q=…&sport=…). */

import { useMemo } from "react";
import { Link } from "react-router";
import { useAnalyses } from "../api/requetes";
import type { Analyse } from "../api/types";
import { EtatChargement } from "../components/EtatChargement";
import { EtatErreur } from "../components/EtatErreur";
import { Segmented, type SegmentedOption } from "../components/Segmented";
import { Terrain } from "../components/Terrain";
import { formatDate, formatDureeLisible } from "../lib/format";
import { useParametreUrl, useSaisieUrl } from "../lib/parametresUrl";
import { estSport, SPORTS, type Sport } from "../lib/sports";
import { champsRecherche, correspondRecherche } from "../lib/rechercheAnalyses";
import { formatTimecode } from "../lib/timecode";
import { useTitrePage } from "../lib/useTitrePage";
import styles from "./Historique.module.css";

type FiltreSport = "tous" | Sport;

/** Boutons du filtre, dans l'ordre de la maquette (Tous, Basket, Football, Tennis, Volley). */
const OPTIONS_SPORT: readonly SegmentedOption<FiltreSport>[] = [
  { value: "tous", label: "Tous" },
  ...(Object.keys(SPORTS) as Sport[]).map((s) => ({
    value: s,
    label: SPORTS[s],
  })),
];

/** Nom accessible de la carte : titre, puis sport, date et durée lisibles. */
function nomCarte(a: Analyse): string {
  return `${a.titre}, ${SPORTS[a.sport]}, ${formatDate(a.date)}, durée ${formatDureeLisible(a.duree)}`;
}

/** « 8 analyses », « 3 analyses sur 8 », « 0 analyse sur 8 » (logique de la maquette). */
function compteur(visibles: number, total: number): string {
  return (
    visibles +
    (visibles > 1 ? " analyses" : " analyse") +
    (visibles === total ? "" : " sur " + total)
  );
}

function CarteAnalyse({ analyse }: { analyse: Analyse }) {
  return (
    <li>
      <Link
        className={`card ${styles["analysis-card"]}`}
        to={`/tracking?analyse=${encodeURIComponent(analyse.id)}`}
        aria-label={nomCarte(analyse)}
      >
        <div className="thumb">
          <Terrain
            sport={analyse.sport}
            seed={analyse.graineMiniature}
            className="court-placeholder"
          />
          <span className="thumb-badge">{formatTimecode(analyse.duree)}</span>
        </div>
        <h2>{analyse.titre}</h2>
        <div className={styles.meta}>
          <span className="chip chip-sm">{SPORTS[analyse.sport]}</span>
          <time dateTime={analyse.date}>{formatDate(analyse.date)}</time>
        </div>
      </Link>
    </li>
  );
}

export function Historique() {
  useTitrePage("Historique des analyses");

  const analyses = useAnalyses();
  const [recherche, setRecherche] = useSaisieUrl("q");
  const [sportUrl, ecrireSport] = useParametreUrl("sport");
  const sport: FiltreSport = estSport(sportUrl) ? sportUrl : "tous";

  const indexees = useMemo(
    () =>
      (analyses.data ?? []).map((a) => ({
        analyse: a,
        champs: champsRecherche(a),
      })),
    [analyses.data],
  );

  const visibles = indexees.filter(
    ({ analyse, champs }) =>
      (sport === "tous" || analyse.sport === sport) &&
      correspondRecherche(champs, recherche),
  );

  let contenu;
  if (analyses.data) {
    contenu = (
      <>
        {visibles.length > 0 ? (
          <ul className={styles.cards} id="cards">
            {visibles.map(({ analyse }) => (
              <CarteAnalyse key={analyse.id} analyse={analyse} />
            ))}
          </ul>
        ) : (
          <p className="empty card" id="empty">
            Aucune analyse ne correspond à votre recherche.
          </p>
        )}
      </>
    );
  } else if (analyses.isError) {
    contenu = (
      <EtatErreur
        titre="Impossible de charger les analyses."
        erreur={analyses.error}
        onReessayer={() => void analyses.refetch()}
        enCours={analyses.isFetching}
      />
    );
  } else {
    contenu = <EtatChargement message="Chargement des analyses…" />;
  }

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-header-text">
          <h1>Historique des analyses</h1>
          <p className="page-subtitle" id="result-count" aria-live="polite">
            {analyses.data ? compteur(visibles.length, indexees.length) : ""}
          </p>
        </div>
        <Link className="btn btn-primary" to="/nouvelle-analyse">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Nouvelle analyse
        </Link>
      </header>

      <div className={styles.toolbar}>
        <div className="search">
          <label className="visually-hidden" htmlFor="search">
            Rechercher une analyse
          </label>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="6" />
            <path d="m20 20-4.5-4.5" />
          </svg>
          <input
            className="input"
            id="search"
            type="search"
            placeholder="Rechercher par titre, équipe…"
            autoComplete="off"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
          />
        </div>
        <Segmented
          id="sport-filter"
          aria-label="Filtrer par sport"
          options={OPTIONS_SPORT}
          value={sport}
          onChange={(v) => ecrireSport(v === "tous" ? null : v)}
        />
      </div>

      {contenu}
    </div>
  );
}
