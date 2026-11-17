import type { ReactNode } from "react";

interface TableauProps {
  /** En-têtes de colonnes ; toutes sauf la première sont numériques. */
  entetes: readonly ReactNode[];
  /** Lignes : la première cellule est l'en-tête de ligne, les autres des nombres. */
  lignes: readonly (readonly ReactNode[])[];
}

/**
 * Tableau de statistiques (table() de donnees-generales.html ; même forme
 * que le tableau de tirs de donnees-specifiques.html).
 */
export function Tableau({ entetes, lignes }: TableauProps) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            {entetes.map((h, i) => (
              <th key={i} scope="col" className={i ? "num" : undefined}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lignes.map((ligne, r) => (
            <tr key={r}>
              {ligne.map((c, i) =>
                i ? (
                  <td key={i} className="num">
                    {c}
                  </td>
                ) : (
                  <th key={i} scope="row">
                    {c}
                  </th>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
