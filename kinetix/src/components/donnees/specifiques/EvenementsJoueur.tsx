/* Événements du joueur (fin de render() dans donnees-specifiques.html). */

import type { Evenement } from "../../../api/types";
import { formatTimecode } from "../../../lib/timecode";
import { LienTracking } from "../LienTracking";
import { Panneau } from "../Panneau";
import styles from "./DonneesSpecifiques.module.css";

export function EvenementsJoueur({
  analyseId,
  evenements,
}: {
  analyseId: string;
  evenements: readonly Evenement[];
}) {
  return (
    <Panneau
      titre={"Événements du joueur · " + evenements.length}
      cu={["CU-C18 P1"]}
    >
      {evenements.length ? (
        <div className={`${styles["events-wrap"]} table-wrap`}>
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Timecode</th>
                <th scope="col">Type</th>
                <th scope="col">Événement</th>
                <th scope="col">Score</th>
              </tr>
            </thead>
            <tbody>
              {evenements.map((e, i) => (
                <tr key={i}>
                  <td>
                    <LienTracking
                      analyseId={analyseId}
                      t={e.t}
                      className="link mono"
                      title="Ouvrir le tracking à ce moment"
                    >
                      {formatTimecode(e.t)}
                    </LienTracking>
                  </td>
                  <td>
                    <span
                      className={
                        e.majeur ? "event-code is-major" : "event-code"
                      }
                    >
                      {e.code}
                    </span>
                  </td>
                  <td>{e.libelle}</td>
                  <td className="mono muted">{e.score ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">Aucun événement clé attribué à ce joueur.</p>
      )}
    </Panneau>
  );
}
