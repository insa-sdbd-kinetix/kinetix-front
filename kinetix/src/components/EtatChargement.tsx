interface EtatChargementProps {
  /** Texte annoncé et affiché (« Chargement des analyses… »). */
  message?: string;
  className?: string;
}

/**
 * Bloc d'attente à la place d'un contenu en cours de chargement.
 * Région `status` (annonce polie) ; style `.empty` de base.css.
 */
export function EtatChargement({
  message = "Chargement…",
  className,
}: EtatChargementProps) {
  return (
    <p
      className={className ? `empty card ${className}` : "empty card"}
      role="status"
      aria-live="polite"
    >
      {message}
    </p>
  );
}
