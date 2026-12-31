/* Trajectoire sur un intervalle (CU-C11 ; trajectory() et
   updateTrajectory() de donnees-specifiques.html).
   Écart volontaire : la trajectoire est lue par l'API (useTrajectoire). Un
   intervalle invalide n'est pas demandé : comme dans la maquette, le
   message s'affiche et le dernier tracé valide reste en place. Pendant le
   chargement d'un nouvel intervalle, le tracé précédent reste affiché.
   Monter ce composant avec une clé par analyse et par joueur : la saisie
   repart de l'intervalle par défaut à chaque changement de joueur. */

import { useState } from "react";
import { useTrajectoire } from "../../../api/requetes";
import type {
  Equipe,
  Point2D,
  Trajectoire as DonneesTrajectoire,
} from "../../../api/types";
import { EtatChargement } from "../../EtatChargement";
import { EtatErreur } from "../../EtatErreur";
import { mesure } from "../../../lib/format";
import { formatTimecode, parseTimecode } from "../../../lib/timecode";
import { CarteTerrain } from "../CarteTerrain";
import { LienTracking } from "../LienTracking";
import { Panneau } from "../Panneau";
import styles from "./DonneesSpecifiques.module.css";

/** Durée maximale d'un intervalle, en secondes (limite de la maquette, voir docs/api.md). */
const DUREE_MAX = 120;

interface Intervalle {
  debut: number;
  fin: number;
}

/** Message d'erreur de la maquette, ou "" si l'intervalle est valide. */
function verifier(
  debut: number | null,
  fin: number | null,
  duree: number,
): string {
  if (debut === null || fin === null) return "Format attendu : HH:MM:SS.";
  if (debut >= fin) return "Le début doit être antérieur à la fin.";
  if (fin > duree)
    return "La fin dépasse la durée analysée (" + formatTimecode(duree) + ").";
  if (fin - debut > DUREE_MAX)
    return "Intervalle limité à 2 minutes pour rester lisible.";
  return "";
}

/**
 * Champs en cause dans l'erreur de `verifier()` (corrigé par rapport à la
 * maquette, qui marquait les deux champs quel que soit le fautif) : format
 * invalide du champ concerné, fin au-delà de la durée sur la fin, ordre ou
 * longueur de l'intervalle sur les deux.
 */
function champsInvalides(
  debut: number | null,
  fin: number | null,
  duree: number,
): { debut: boolean; fin: boolean } {
  if (debut === null || fin === null)
    return { debut: debut === null, fin: fin === null };
  if (debut >= fin) return { debut: true, fin: true };
  if (fin > duree) return { debut: false, fin: true };
  if (fin - debut > DUREE_MAX) return { debut: true, fin: true };
  return { debut: false, fin: false };
}

/** Suites de positions connues : une absence (null) coupe le tracé. */
function troncons(points: DonneesTrajectoire["points"]): Point2D[][] {
  const suites: Point2D[][] = [];
  let suite: Point2D[] | null = null;
  for (const p of points) {
    if (p === null) suite = null;
    else if (suite) suite.push(p);
    else suites.push((suite = [p]));
  }
  return suites;
}

function Trace({
  trajectoire,
  equipe,
}: {
  trajectoire: DonneesTrajectoire;
  equipe: Equipe;
}) {
  const suites = troncons(trajectoire.points);
  if (!suites.length) return null;
  const a = suites[0][0];
  const b = suites[suites.length - 1].slice(-1)[0];
  return (
    <>
      {suites.map((suite, i) => (
        <polyline
          key={i}
          className={equipe === "b" ? "map-path is-b" : "map-path"}
          /* Position isolée : doublée, pour que le tracé montre un point. */
          points={(suite.length === 1 ? [suite[0], suite[0]] : suite)
            .map((q) => q[0].toFixed(2) + "," + q[1].toFixed(2))
            .join(" ")}
        />
      ))}
      <circle
        className="map-start"
        cx={a[0].toFixed(2)}
        cy={a[1].toFixed(2)}
        r="1.4"
      />
      <circle
        className="map-end"
        cx={b[0].toFixed(2)}
        cy={b[1].toFixed(2)}
        r="1.6"
      />
    </>
  );
}

interface TrajectoireProps {
  analyseId: string;
  sport: string;
  joueurId: string;
  equipe: Equipe;
  /** Durée de l'extrait, en secondes. */
  duree: number;
  /** Intervalle proposé : à partir de 4 s avant le premier événement du joueur. */
  debutInitial: number;
  finInitiale: number;
}

export function Trajectoire({
  analyseId,
  sport,
  joueurId,
  equipe,
  duree,
  debutInitial,
  finInitiale,
}: TrajectoireProps) {
  const [saisieDebut, setSaisieDebut] = useState(() =>
    formatTimecode(debutInitial),
  );
  const [saisieFin, setSaisieFin] = useState(() =>
    formatTimecode(finInitiale),
  );
  /* Dernier intervalle valide saisi : c'est lui qui est demandé et tracé. */
  const [intervalle, setIntervalle] = useState<Intervalle | null>(() =>
    verifier(debutInitial, finInitiale, duree)
      ? null
      : { debut: debutInitial, fin: finInitiale },
  );

  const debutSaisi = parseTimecode(saisieDebut);
  const finSaisie = parseTimecode(saisieFin);
  const erreur = verifier(debutSaisi, finSaisie, duree);
  const invalides = champsInvalides(debutSaisi, finSaisie, duree);

  const modifier = (debut: string, fin: string) => {
    setSaisieDebut(debut);
    setSaisieFin(fin);
    const s = parseTimecode(debut);
    const e = parseTimecode(fin);
    if (s !== null && e !== null && !verifier(s, e, duree))
      setIntervalle({ debut: s, fin: e });
  };

  const requete = useTrajectoire(
    analyseId,
    joueurId,
    intervalle?.debut ?? 0,
    intervalle?.fin ?? 0,
    intervalle !== null,
  );
  /* Tracé précédent gardé pendant le chargement, s'il est du même joueur. */
  const trajectoire =
    requete.data?.joueurId === joueurId && requete.data.analyseId === analyseId
      ? requete.data
      : undefined;

  const visible = trajectoire?.points.some((p) => p !== null);
  /* Absent à une borne : les repères marquent les positions connues. */
  const auxBornes =
    trajectoire?.points[0] != null && trajectoire.points.at(-1) != null;

  let carte;
  if (requete.isError) {
    carte = (
      <EtatErreur
        titre="Impossible de charger la trajectoire."
        erreur={requete.error}
        onReessayer={() => void requete.refetch()}
        enCours={requete.isFetching}
      />
    );
  } else if (!trajectoire && intervalle) {
    carte = <EtatChargement message="Chargement de la trajectoire…" />;
  } else if (trajectoire && !visible) {
    carte = <p className="muted">Aucune position sur cet intervalle.</p>;
  } else if (trajectoire) {
    carte = (
      <CarteTerrain
        sport={sport}
        id="traj-map"
        libelle="Trajectoire du joueur sur l'intervalle"
      >
        <Trace trajectoire={trajectoire} equipe={equipe} />
      </CarteTerrain>
    );
  } else {
    /* Intervalle par défaut invalide : carte vide, comme dans la maquette. */
    carte = (
      <div
        className="court-map"
        id="traj-map"
        role="img"
        aria-label="Trajectoire du joueur sur l'intervalle"
      ></div>
    );
  }

  return (
    <Panneau titre="Trajectoire sur un intervalle" cu={["CU-C11 P3"]}>
      <div className="map-block">
        <div className={styles.interval}>
          <div className="field">
            <label className="field-label text-sm" htmlFor="traj-start">
              Début
            </label>
            <input
              className="input input-mono"
              id="traj-start"
              type="text"
              inputMode="numeric"
              maxLength={8}
              value={saisieDebut}
              onChange={(e) => modifier(e.target.value, saisieFin)}
              aria-describedby="traj-error"
              aria-invalid={invalides.debut ? "true" : "false"}
            />
          </div>
          <div className="field">
            <label className="field-label text-sm" htmlFor="traj-end">
              Fin
            </label>
            <input
              className="input input-mono"
              id="traj-end"
              type="text"
              inputMode="numeric"
              maxLength={8}
              value={saisieFin}
              onChange={(e) => modifier(saisieDebut, e.target.value)}
              aria-describedby="traj-error"
              aria-invalid={invalides.fin ? "true" : "false"}
            />
          </div>
          {trajectoire ? (
            <LienTracking
              analyseId={analyseId}
              t={trajectoire.debut}
              className="btn btn-ghost btn-sm"
              id="traj-link"
            >
              Voir dans le tracking
            </LienTracking>
          ) : (
            <a className="btn btn-ghost btn-sm" id="traj-link" href="#">
              Voir dans le tracking
            </a>
          )}
        </div>
        <p
          className="field-error"
          id="traj-error"
          role="alert"
          hidden={!erreur}
        >
          {erreur}
        </p>
        {carte}
        <p className="chart-caption" id="traj-info">
          {trajectoire &&
            "Intervalle de " +
              (trajectoire.fin - trajectoire.debut) +
              " s · " +
              (trajectoire.distanceM === null
                ? "distance –"
                : mesure(trajectoire.distanceM, 0, "m") + " parcourus") +
              (!visible
                ? "."
                : auxBornes
                  ? " · point plein = début, cercle = fin."
                  : " · point plein = première position connue, cercle = dernière.")}
        </p>
      </div>
    </Panneau>
  );
}
