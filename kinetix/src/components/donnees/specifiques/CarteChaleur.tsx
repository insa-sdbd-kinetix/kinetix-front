/* Carte de chaleur du joueur (heatmap() de donnees-specifiques.html). Les
   cellules et la position moyenne viennent de l'API ; seuls le dessin et
   la phrase de description sont faits ici, comme dans la maquette. */

import type { CarteChaleur, Equipe, Joueur } from "../../../api/types";
import { CarteTerrain } from "../CarteTerrain";
import { Panneau } from "../Panneau";

/** Côté d'une cellule, en unités de la vue de dessus (voir CarteChaleur). */
const CELLULE = 10;

/** Phrase de la maquette : zone où le joueur évolue, d'après sa position moyenne. */
function description(joueurId: string, carte: CarteChaleur): string {
  const { x: mx, y: my } = carte.positionMoyenne;
  const lateral =
    my < 38
      ? "couloir haut de la vue"
      : my > 52
        ? "couloir bas de la vue"
        : "axe central";
  const depth =
    mx < 64
      ? "moitié gauche du terrain"
      : mx > 96
        ? "moitié droite du terrain"
        : "zone centrale";
  return joueurId + " évolue surtout dans la " + depth + ", " + lateral + ".";
}

function Cellules({ carte, equipe }: { carte: CarteChaleur; equipe: Equipe }) {
  const max = Math.max(...carte.cellules);
  return carte.cellules.map((v, k) =>
    v ? (
      <rect
        key={k}
        className={`map-cell-${equipe}`}
        x={(k % carte.colonnes) * CELLULE}
        y={Math.floor(k / carte.colonnes) * CELLULE}
        width={CELLULE}
        height={CELLULE}
        fillOpacity={(0.1 + (0.75 * v) / max).toFixed(2)}
      />
    ) : null,
  );
}

export function PanneauCarteChaleur({
  sport,
  joueur,
  carte,
}: {
  sport: string;
  joueur: Joueur;
  carte: CarteChaleur | null;
}) {
  /* Aucune position comptée : pas de carte à montrer. */
  if (!carte?.cellules.some((v) => v > 0)) return null;
  return (
    <Panneau titre="Carte de chaleur" cu={["CU-C13 P2"]}>
      <div className="map-block">
        <CarteTerrain sport={sport} libelle="Carte de chaleur du joueur">
          <Cellules carte={carte} equipe={joueur.equipe} />
        </CarteTerrain>
        <p className="chart-caption">
          {description(joueur.id, carte)} Plus la case est marquée, plus le
          joueur y a passé de temps.
        </p>
      </div>
    </Panneau>
  );
}
