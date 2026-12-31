/* Données générales (archive/maquette/pages/donnees-generales.html) : bloc
   commun aux quatre sports, puis bloc propre au sport de l'analyse.
   Écarts volontaires : analyse désignée par ?analyse=<id> (sans lui, analyse
   par défaut du sport ?sport=, basket par défaut) et lue par l'API ; le
   sélecteur « Sport (démo) » retire ?analyse= et pose ?sport= ; extrait réel
   de l'analyse (et non toujours 00:00:00 → durée) ; liens vers
   /tracking?demo=1&analyse=<id>&t=<t> ; états de chargement et d'erreur.
   Les blocs sont dans src/components/donnees/generales/. */

import { Link, useSearchParams } from "react-router";
import {
  estErreurApi,
  useAnalyseOuDefaut,
  useParticipants,
  useStatistiques,
} from "../api/requetes";
import type { Analyse, Participants, Statistiques } from "../api/types";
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
  const sport = estSport(sportUrl) ? sportUrl : "basket";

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
        suivants.set("sport", valeur);
        return suivants;
      },
      { replace: true },
    );
  };

  const idLien = id ?? analyseId;
  const lienTracking = idLien
    ? `/tracking?demo=1&analyse=${encodeURIComponent(idLien)}`
    : `/tracking?demo=1&sport=${sport}`;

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
              Sport (démo)
            </label>
            <div className="select-wrap">
              <select
                className="select"
                id="sport"
                value={analyse.data?.sport ?? sport}
                onChange={(e) => changerSport(e.target.value)}
              >
                {ORDRE_SPORTS.map((s) => (
                  <option key={s} value={s}>
                    {SPORTS[s]}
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
            le cas d'utilisation qu'il couvre et sa priorité. Les valeurs sont
            fictives.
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
    </div>
  );
}
