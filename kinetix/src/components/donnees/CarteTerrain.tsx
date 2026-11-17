import type { ReactNode } from "react";
import { LignesTerrain } from "../Terrain";

interface CarteTerrainProps {
  sport: string;
  /** Nom accessible de la carte (role="img"). */
  libelle: string;
  /** Cadre de la vue de dessus (défaut : terrain entier, « 0 0 160 90 »). */
  viewBox?: string;
  id?: string;
  /** Classe ajoutée à `.court-map`. */
  className?: string;
  /** Éléments SVG dessinés par-dessus les lignes du terrain. */
  children?: ReactNode;
  /** Éléments HTML posés sur la carte, après le SVG (`.map-overlay`). */
  superposition?: ReactNode;
}

/**
 * Carte sur terrain vu de dessus, sans joueurs, entière dans son cadre
 * (courtSvg() de la maquette : courtSVG(sport, { players: false }) en
 * « xMidYMid meet », viewBox facultatif).
 */
export function CarteTerrain({
  sport,
  libelle,
  viewBox = "0 0 160 90",
  id,
  className,
  children,
  superposition,
}: CarteTerrainProps) {
  return (
    <div
      className={className ? `court-map ${className}` : "court-map"}
      id={id}
      role="img"
      aria-label={libelle}
    >
      <svg
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        focusable="false"
      >
        <rect className="court-bg" x="0" y="0" width="160" height="90" />
        <LignesTerrain sport={sport} />
        {children}
      </svg>
      {superposition}
    </div>
  );
}
