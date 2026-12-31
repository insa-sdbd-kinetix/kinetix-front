/* Tracking (archive/maquette/pages/tracking.html) : lecture de la
   représentation 2D d'une analyse.
   Écarts volontaires : analyse désignée par ?analyse=<id> (sans lui,
   analyse par défaut du sport ?sport=, foot par défaut, basket en démo) et lue par l'API ;
   paramètres titre, debut, fin, date, nouveau supprimés ; positions lues
   par segments (useSegmentTracking) et interpolées ; états de chargement et
   d'erreur ; liens vers les autres écrans avec ?analyse=<id>.
   Le lecteur lui-même est dans src/components/tracking/. */

import { useState } from "react";
import { NavigationType, useLocation, useNavigationType } from "react-router";
import {
  estErreurApi,
  useAnalyseOuDefaut,
  useEvenements,
  useParticipants,
} from "../api/requetes";
import { EtatChargement } from "../components/EtatChargement";
import { EtatErreur } from "../components/EtatErreur";
import { LecteurTracking } from "../components/tracking/LecteurTracking";
import { useModeDemo, useParametreUrl } from "../lib/parametresUrl";
import { estSport } from "../lib/sports";
import { useTitrePage } from "../lib/useTitrePage";

export function Tracking() {
  const [analyseId] = useParametreUrl("analyse");
  const [sportUrl] = useParametreUrl("sport");
  const demo = useModeDemo();
  const sport = estSport(sportUrl) ? sportUrl : demo ? "basket" : "foot";

  const analyse = useAnalyseOuDefaut(analyseId, sport);
  const id = analyse.data?.id;
  const participants = useParticipants(id);
  const journal = useEvenements(id);

  useTitrePage(analyse.data ? `${analyse.data.titre} · Tracking` : "Tracking");

  /* Une navigation (lien, précédent / suivant) recharge la page dans la
     maquette : le lecteur repart du paramètre `t`. Les écritures de `t` par
     le lecteur lui-même (replace) ne le remontent pas. */
  const location = useLocation();
  const typeNavigation = useNavigationType();
  const [cleLue, setCleLue] = useState(location.key);
  const [cleLecteur, setCleLecteur] = useState(location.key);
  if (location.key !== cleLue) {
    setCleLue(location.key);
    if (typeNavigation !== NavigationType.Replace) setCleLecteur(location.key);
  }

  if (analyse.isError) {
    const introuvable =
      estErreurApi(analyse.error) && analyse.error.statut === 404;
    return (
      <div className="page">
        <EtatErreur
          titre="Impossible de charger l'analyse."
          erreur={analyse.error}
          onReessayer={introuvable ? undefined : () => void analyse.refetch()}
          enCours={analyse.isFetching}
        />
      </div>
    );
  }
  if (participants.isError) {
    return (
      <div className="page">
        <EtatErreur
          titre="Impossible de charger les joueurs suivis."
          erreur={participants.error}
          onReessayer={() => void participants.refetch()}
          enCours={participants.isFetching}
        />
      </div>
    );
  }
  if (journal.isError) {
    return (
      <div className="page">
        <EtatErreur
          titre="Impossible de charger les événements de l'analyse."
          erreur={journal.error}
          onReessayer={() => void journal.refetch()}
          enCours={journal.isFetching}
        />
      </div>
    );
  }
  if (!analyse.data || !participants.data || !journal.data) {
    return (
      <div className="page">
        <EtatChargement message="Chargement de l'analyse…" />
      </div>
    );
  }

  return (
    <LecteurTracking
      demo={demo}
      key={`${demo}-${analyse.data.id}-${cleLecteur}`}
      analyse={analyse.data}
      participants={participants.data}
      journal={journal.data}
    />
  );
}
