import { estErreurApi } from "../api/requetes";

/** Message affiché quand l'erreur ne vient pas de l'API. */
const MESSAGE_PAR_DEFAUT = "Une erreur inattendue est survenue.";

interface EtatErreurProps {
  /** Ce qui a échoué, du point de vue de l'utilisateur (« Impossible de charger les analyses. »). */
  titre: string;
  /** Erreur de la requête : le message d'une ErreurApi est affiché tel quel. */
  erreur: unknown;
  /** Relance la requête (par exemple `refetch` de TanStack Query). Sans elle, pas de bouton. */
  onReessayer?: () => void;
  /** Requête relancée en cours : bouton désactivé. */
  enCours?: boolean;
  className?: string;
}

/**
 * Bloc d'erreur à la place d'un contenu qui n'a pas pu être chargé, avec un
 * bouton « Réessayer ». Le texte est dans une région `alert`, le bouton en
 * dehors pour ne pas être lu dans l'annonce.
 */
export function EtatErreur({
  titre,
  erreur,
  onReessayer,
  enCours = false,
  className,
}: EtatErreurProps) {
  const detail = estErreurApi(erreur) ? erreur.message : MESSAGE_PAR_DEFAUT;
  return (
    <div
      className={
        className ? `empty card stack-sm ${className}` : "empty card stack-sm"
      }
    >
      <div role="alert" className="stack-sm">
        <p>
          <strong>{titre}</strong>
        </p>
        <p>{detail}</p>
      </div>
      {onReessayer && (
        <p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onReessayer}
            disabled={enCours}
          >
            Réessayer
          </button>
        </p>
      )}
    </div>
  );
}
