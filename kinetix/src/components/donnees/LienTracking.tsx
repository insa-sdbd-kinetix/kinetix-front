import type { ReactNode } from "react";
import { Link } from "react-router";
import { urlTracking } from "../../lib/donnees";

interface LienTrackingProps {
  analyseId: string;
  /** Instant visé, en secondes dans l'extrait. */
  t: number;
  /** Défaut : « link » ; « link mono » pour un timecode. */
  className?: string;
  title?: string;
  id?: string;
  children: ReactNode;
}

/** Lien vers le tracking de l'analyse à l'instant `t` (link() et trackingUrl() de la maquette). */
export function LienTracking({
  analyseId,
  t,
  className = "link",
  title,
  id,
  children,
}: LienTrackingProps) {
  return (
    <Link
      className={className}
      to={urlTracking(analyseId, t)}
      title={title}
      id={id}
    >
      {children}
    </Link>
  );
}
