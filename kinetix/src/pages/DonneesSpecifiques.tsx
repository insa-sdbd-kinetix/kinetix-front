/* Données spécifiques (archive/maquette/pages/donnees-specifiques.html) :
   données d'un joueur. Identité, indicateurs physiques, carte de chaleur,
   trajectoire sur un intervalle, bloc propre au sport, événements.
   Écarts volontaires : analyse désignée par ?analyse=<id> (sans lui, dernière
   analyse de foot, ou démonstration du sport ?sport= avec demo=1) ; le
   sélecteur de sport retire ?analyse= et ?joueur= et pose ?demo=1&sport= ;
   ?joueur= écrit en replace (joueur absent ou inconnu : premier joueur,
   comme dans la maquette) ; extrait réel de l'analyse ; liens vers
   /tracking?analyse=<id>&t=<t> ; trajectoire lue par l'API ; états de
   chargement et d'erreur, en-tête conservé.
   Les blocs sont dans src/components/donnees/specifiques/. */

import { Link, useSearchParams } from "react-router";
import {
  estErreurApi,
  useAnalyseOuDefaut,
  useParticipants,
  useStatistiquesJoueur,
} from "../api/requetes";
import type {
  Analyse,
  Joueur,
  Participants,
  StatistiquesJoueur,
} from "../api/types";
import { CreditSoccerTrack } from "../components/CreditSoccerTrack";
import { CuToggle } from "../components/CuToggle";
import { EtatChargement } from "../components/EtatChargement";
import { EtatErreur } from "../components/EtatErreur";
import { Basket } from "../components/donnees/specifiques/Basket";
import { PanneauCarteChaleur } from "../components/donnees/specifiques/CarteChaleur";
import { EvenementsJoueur } from "../components/donnees/specifiques/EvenementsJoueur";
import { Foot } from "../components/donnees/specifiques/Foot";
import {
  Identite,
  IndicateursJoueur,
} from "../components/donnees/specifiques/Identite";
import { Tennis } from "../components/donnees/specifiques/Tennis";
import { Trajectoire } from "../components/donnees/specifiques/Trajectoire";
import { Volley } from "../components/donnees/specifiques/Volley";
import { formatDate } from "../lib/format";
import { useModeDemo } from "../lib/parametresUrl";
import { estSport, ORDRE_SPORTS, SPORTS } from "../lib/sports";
import { formatTimecode } from "../lib/timecode";
import { useTitrePage } from "../lib/useTitrePage";

/** Bloc propre au sport (SPECIFIC[sport]() de la maquette). */
function BlocSport({
  stats,
  joueur,
}: {
  stats: StatistiquesJoueur;
  joueur: Joueur;
}) {
  const s = stats.specifique;
  switch (s.sport) {
    case "basket":
      return <Basket specifique={s} equipe={joueur.equipe} />;
    case "foot":
      return <Foot specifique={s} />;
    case "volley":
      return <Volley specifique={s} equipe={joueur.equipe} />;
    case "tennis":
      return <Tennis specifique={s} equipe={joueur.equipe} />;
  }
}

function Contenu({
  analyse,
  participants,
  joueur,
  stats,
}: {
  analyse: Analyse;
  participants: Participants;
  joueur: Joueur;
  stats: StatistiquesJoueur;
}) {
  const evenements = stats.evenements;
  /* Intervalle proposé : à partir de 4 s avant le premier événement du joueur. */
  const premier = evenements.length ? evenements[0].t : analyse.duree * 0.3;
  /* Avancé si besoin pour tenir dans l'extrait. */
  const dureeEntiere = Math.floor(analyse.duree);
  const debutInitial = Math.max(
    0,
    Math.min(Math.floor(premier - 4), dureeEntiere - 10),
  );
  const finInitiale = Math.min(debutInitial + 10, dureeEntiere);

  return (
    <>
      <Identite joueur={joueur} equipe={participants.equipes[joueur.equipe]} />
      <IndicateursJoueur analyse={analyse} stats={stats} />
      <div className="grid-2">
        <PanneauCarteChaleur
          sport={analyse.sport}
          joueur={joueur}
          carte={stats.carteChaleur}
        />
        <Trajectoire
          key={analyse.id + "/" + joueur.id}
          analyseId={analyse.id}
          sport={analyse.sport}
          joueurId={joueur.id}
          equipe={joueur.equipe}
          duree={analyse.duree}
          debutInitial={debutInitial}
          finInitiale={finInitiale}
        />
      </div>
      <BlocSport stats={stats} joueur={joueur} />
      <EvenementsJoueur analyseId={analyse.id} evenements={evenements} />
    </>
  );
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

/** Liste des joueurs groupée par équipe (fillPlayers() de la maquette). */
function ChoixJoueur({
  participants,
  valeur,
  onChange,
}: {
  participants: Participants | undefined;
  valeur: string;
  onChange: (joueurId: string) => void;
}) {
  return (
    <div className="field">
      <label className="field-label text-sm" htmlFor="player">
        Joueur
      </label>
      <div className="select-wrap">
        <select
          className="select"
          id="player"
          value={valeur}
          onChange={(e) => onChange(e.target.value)}
        >
          {participants &&
            (["a", "b"] as const).map((tm) => (
              <optgroup key={tm} label={participants.equipes[tm].nom}>
                {participants.joueurs
                  .filter((x) => x.equipe === tm)
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.nom === x.id ? x.id : `${x.id} · ${x.nom}`}
                    </option>
                  ))}
              </optgroup>
            ))}
        </select>
      </div>
    </div>
  );
}

export function DonneesSpecifiques() {
  useTitrePage("Données spécifiques");

  const [parametres, setParametres] = useSearchParams();
  const analyseId = parametres.get("analyse");
  const sportUrl = parametres.get("sport");
  const demo = useModeDemo();
  const sport = estSport(sportUrl) ? sportUrl : demo ? "basket" : "foot";
  const joueurUrl = parametres.get("joueur");

  const analyse = useAnalyseOuDefaut(analyseId, sport);
  const id = analyse.data?.id;
  const participants = useParticipants(id);
  const joueurs = participants.data?.joueurs;
  const joueur =
    joueurs?.find((x) => x.id === joueurUrl) ?? joueurs?.[0] ?? undefined;
  const stats = useStatistiquesJoueur(id, joueur?.id);

  /* Choisir un sport ouvre l'analyse de démonstration de ce sport, premier joueur. */
  const changerSport = (valeur: string) => {
    setParametres(
      (precedents) => {
        const suivants = new URLSearchParams(precedents);
        suivants.delete("analyse");
        suivants.delete("joueur");
        suivants.set("demo", "1");
        suivants.set("sport", valeur);
        return suivants;
      },
      { replace: true },
    );
  };

  const changerJoueur = (valeur: string) => {
    setParametres(
      (precedents) => {
        const suivants = new URLSearchParams(precedents);
        suivants.set("joueur", valeur);
        return suivants;
      },
      { replace: true },
    );
  };

  const sportAffiche = analyse.data?.sport ?? sport;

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
        titre="Impossible de charger les statistiques du joueur."
        erreur={stats.error}
        onReessayer={() => void stats.refetch()}
        enCours={stats.isFetching}
      />
    );
  } else if (participants.data && !joueur) {
    contenu = <p className="muted">Aucun joueur suivi dans cette analyse.</p>;
  } else if (!analyse.data || !participants.data || !joueur || !stats.data) {
    contenu = <EtatChargement message="Chargement des données du joueur…" />;
  } else {
    contenu = (
      <Contenu
        analyse={analyse.data}
        participants={participants.data}
        joueur={joueur}
        stats={stats.data}
      />
    );
  }

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-header-text">
          <h1>Données spécifiques</h1>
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
          <ChoixJoueur
            participants={participants.data}
            valeur={joueur?.id ?? ""}
            onChange={changerJoueur}
          />
          <CuToggle />
          {!demo && analyse.data && (
            <Link
              className="btn btn-secondary"
              to={`/tracking?analyse=${encodeURIComponent(analyse.data.id)}`}
            >
              Voir le tracking
            </Link>
          )}
        </div>
      </header>

      <div className="notice cu-only" role="note">
        <div className="stack-sm">
          <span>
            <strong>Repérage des cas d'utilisation.</strong> Chaque bloc indique
            le cas d'utilisation qu'il couvre et sa priorité.
            {demo && " Les valeurs sont fictives."}
          </span>
          <span className="row text-sm">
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

      {/* Seul le joueur affiché est annoncé (corrigé par rapport à la
          maquette : aria-live sur tout le contenu, relu à chaque changement). */}
      <p className="visually-hidden" aria-live="polite" aria-atomic="true">
        {joueur && stats.data ? `Données de ${joueur.id} · ${joueur.nom}` : ""}
      </p>
      <div className="stack" id="content">
        {contenu}
      </div>
      {!demo && analyse.data?.sport === "foot" && <CreditSoccerTrack />}
    </div>
  );
}
