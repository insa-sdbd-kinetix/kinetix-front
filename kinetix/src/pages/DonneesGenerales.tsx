/* Données générales (archive/maquette/pages/donnees-generales.html) : bloc
   commun aux quatre sports, puis bloc propre au sport de l'analyse.
   Écarts volontaires : analyse désignée par ?analyse=<id> (sans lui, dernière
   analyse de foot, ou démonstration du sport ?sport= avec demo=1) ; le
   sélecteur de sport retire ?analyse= et pose ?demo=1&sport= ; extrait réel
   de l'analyse (et non toujours 00:00:00 → durée) ; liens vers
   /tracking?analyse=<id>&t=<t> (demo=1 en démonstration) ; états de chargement et d'erreur.
   Les blocs sont dans src/components/donnees/generales/. */

import { Link, useSearchParams } from "react-router";
import {
  estErreurApi,
  useAnalyseOuDefaut,
  useParticipants,
  useStatistiques,
} from "../api/requetes";
import type { Analyse, Participants, Statistiques } from "../api/types";
import { CreditSoccerTrack } from "../components/CreditSoccerTrack";
import { CuToggle } from "../components/CuToggle";
import { EtatChargement } from "../components/EtatChargement";
import { EtatErreur } from "../components/EtatErreur";
import { Basket } from "../components/donnees/generales/Basket";
import { BlocCommun } from "../components/donnees/generales/BlocCommun";
import { Foot } from "../components/donnees/generales/Foot";
import { Tennis } from "../components/donnees/generales/Tennis";
import { Volley } from "../components/donnees/generales/Volley";
import styles from "../components/donnees/generales/DonneesGenerales.module.css";
import { formatDate } from "../lib/format";
import { useModeDemo } from "../lib/parametresUrl";
import { estSport, ORDRE_SPORTS, SPORTS } from "../lib/sports";
import { formatTimecode } from "../lib/timecode";
import { useTitrePage } from "../lib/useTitrePage";

/** Bloc propre au sport (SPECIFIC[sport]() de la maquette). */
function BlocSport({
  stats,
  participants,
}: {
  stats: Statistiques;
  participants: Participants;
}) {
  const { equipes } = participants;
  switch (stats.sport) {
    case "basket":
      return <Basket stats={stats} equipes={equipes} />;
    case "foot":
      return <Foot stats={stats} equipes={equipes} />;
    case "volley":
      return (
        <Volley
          stats={stats}
          equipes={equipes}
          analyseId={participants.analyseId}
        />
      );
    case "tennis":
      return (
        <Tennis
          stats={stats}
          equipes={equipes}
          analyseId={participants.analyseId}
        />
      );
  }
}

function SousTitre({ analyse }: { analyse: Analyse }) {
  return (
    <>
      {analyse.titre} · {formatDate(analyse.date)} ·{" "}
      <span className="mono">
        {formatTimecode(analyse.debut)} → {formatTimecode(analyse.fin)}
      </span>
    </>
  );
}

export function DonneesGenerales() {
  useTitrePage("Données générales");

  const [parametres, setParametres] = useSearchParams();
  const analyseId = parametres.get("analyse");
  const sportUrl = parametres.get("sport");
  const demo = useModeDemo();
  const sport = estSport(sportUrl) ? sportUrl : demo ? "basket" : "foot";

  const analyse = useAnalyseOuDefaut(analyseId, sport);
  const id = analyse.data?.id;
  const participants = useParticipants(id);
  const stats = useStatistiques(id);

  /* Choisir un sport ouvre l'analyse de démonstration de ce sport. */
  const changerSport = (valeur: string) => {
    setParametres(
      (precedents) => {
        const suivants = new URLSearchParams(precedents);
        suivants.delete("analyse");
        suivants.set("demo", "1");
        suivants.set("sport", valeur);
        return suivants;
      },
      { replace: true },
    );
  };

  const sportAffiche = analyse.data?.sport ?? sport;
  const prefixeDemo = demo ? "demo=1&" : "";
  const idLien = id ?? analyseId;
  const lienTracking = idLien
    ? `/tracking?${prefixeDemo}analyse=${encodeURIComponent(idLien)}`
    : `/tracking?${prefixeDemo}sport=${sport}`;

  let contenu;
  if (analyse.isError) {
    const introuvable =
      estErreurApi(analyse.error) && analyse.error.statut === 404;
    contenu = (
      <EtatErreur
        titre="Impossible de charger l'analyse."
        erreur={analyse.error}
        onReessayer={introuvable ? undefined : () => void analyse.refetch()}
        enCours={analyse.isFetching}
      />
    );
  } else if (participants.isError) {
    contenu = (
      <EtatErreur
        titre="Impossible de charger les joueurs suivis."
        erreur={participants.error}
        onReessayer={() => void participants.refetch()}
        enCours={participants.isFetching}
      />
    );
  } else if (stats.isError) {
    contenu = (
      <EtatErreur
        titre="Impossible de charger les statistiques de l'analyse."
        erreur={stats.error}
        onReessayer={() => void stats.refetch()}
        enCours={stats.isFetching}
      />
    );
  } else if (!analyse.data || !participants.data || !stats.data) {
    contenu = <EtatChargement message="Chargement des statistiques…" />;
  } else {
    contenu = (
      <>
        <BlocCommun
          analyse={analyse.data}
          participants={participants.data}
          stats={stats.data}
        />
        <BlocSport stats={stats.data} participants={participants.data} />
      </>
    );
  }

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-header-text">
          <h1>Données générales</h1>
          <p className="page-subtitle" id="subtitle">
            {analyse.data && <SousTitre analyse={analyse.data} />}
          </p>
        </div>
        <div className="page-tools">
          <div className="field">
            <label className="field-label text-sm" htmlFor="sport">
              {demo ? "Sport (démo)" : "Sport"}
            </label>
            <div className="select-wrap">
              <select
                className="select"
                id="sport"
                value={sportAffiche}
                onChange={(e) => changerSport(e.target.value)}
              >
                {ORDRE_SPORTS.map((s) => (
                  <option key={s} value={s}>
                    {/* Un autre choix ouvre la démonstration de ce sport. */}
                    {SPORTS[s] + (demo || s === sportAffiche ? "" : " (démo)")}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <CuToggle />
          <Link
            className="btn btn-secondary"
            id="link-tracking"
            to={lienTracking}
          >
            Voir le tracking
          </Link>
        </div>
      </header>

      <div className="notice cu-only" role="note">
        <div className="stack-sm">
          <span>
            <strong>Repérage des cas d'utilisation.</strong> Chaque bloc indique
            le cas d'utilisation qu'il couvre et sa priorité.
            {demo && " Les valeurs sont fictives."}
          </span>
          <span className={`${styles["cu-legend"]} text-sm`}>
            <span className="cu-tag" data-prio="P1">
              P1
            </span>{" "}
            MVP obligatoire
            <span className="cu-tag" data-prio="P2">
              P2
            </span>{" "}
            MVP amélioré
            <span className="cu-tag" data-prio="P3">
              P3
            </span>{" "}
            évolution future
          </span>
        </div>
      </div>

      <div className="stack" id="content">
        {contenu}
      </div>
      {!demo && analyse.data?.sport === "foot" && <CreditSoccerTrack />}
    </div>
  );
}
