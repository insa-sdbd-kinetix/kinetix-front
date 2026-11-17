/* ==========================================================================
   Client HTTP de Kinetix.
   Tant que les services d'analyse n'existent pas, chaque fonction d'API
   renvoie des données simulées via simuler(). L'appel réel, requete<T>(),
   est écrit ci-dessous mais laissé en commentaire : rien n'appelle le réseau.
   Marche à suivre pour l'activer : docs/api.md, « Brancher le backend ».
   ========================================================================== */

/** Erreur renvoyée par l'API (ou par la simulation), à afficher par les écrans. */
export class ErreurApi extends Error {
  /** Code HTTP (404, 422, 500…) ; 0 si le service est injoignable. */
  readonly statut: number;
  /** Code applicatif facultatif (« analyse_introuvable », « reseau »…). */
  readonly code: string | null;

  constructor(statut: number, message: string, code: string | null = null) {
    super(message);
    this.name = "ErreurApi";
    this.statut = statut;
    this.code = code;
  }
}

export function estErreurApi(e: unknown): e is ErreurApi {
  return e instanceof ErreurApi;
}

/* ---- Appel réel (à activer à l'intégration du backend) -------------------
   Décommenter les lignes ci-dessous (retirer un seul « // » par ligne),
   voir docs/api.md, « Brancher le backend ». */

// // URL de base des services, sans barre finale (ex. « https://api.kinetix.local/v1 »).
// // Renseigner VITE_API_URL dans kinetix/.env.local ; à défaut, même origine, préfixe /api.
// const URL_BASE: string = import.meta.env.VITE_API_URL ?? "/api";
//
// export type Methode = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
//
// export interface OptionsRequete {
//   methode?: Methode;
//   // Objet sérialisé en JSON, ou FormData pour l'envoi d'un fichier (vidéo).
//   corps?: unknown;
//   // Paramètres de requête, ajoutés à l'URL (valeurs undefined ignorées).
//   parametres?: Record<string, string | number | boolean | undefined>;
//   // Annulation (TanStack Query fournit un signal à chaque requête).
//   signal?: AbortSignal;
// }
//
// export async function requete<T>(chemin: string, options: OptionsRequete = {}): Promise<T> {
//   const { methode = "GET", corps, parametres, signal } = options;
//
//   const url = new URL(URL_BASE + chemin, window.location.origin);
//   for (const [cle, valeur] of Object.entries(parametres ?? {})) {
//     if (valeur !== undefined) url.searchParams.set(cle, String(valeur));
//   }
//
//   const entetes: Record<string, string> = { Accept: "application/json" };
//   let body: BodyInit | undefined;
//   if (corps instanceof FormData) {
//     // Pas de Content-Type : le navigateur pose multipart/form-data avec sa frontière.
//     body = corps;
//   } else if (corps !== undefined) {
//     entetes["Content-Type"] = "application/json";
//     body = JSON.stringify(corps);
//   }
//
//   let reponse: Response;
//   try {
//     reponse = await fetch(url, { method: methode, headers: entetes, body, signal });
//   } catch (e) {
//     if (signal?.aborted) throw e;
//     throw new ErreurApi(0, "Le service d'analyse est injoignable.", "reseau");
//   }
//
//   if (!reponse.ok) {
//     // FastAPI renvoie { "detail": "message" } ou, pour une erreur de validation (422),
//     // { "detail": [{ "loc": [...], "msg": "...", "type": "..." }] }.
//     let message = `Erreur ${reponse.status}`;
//     let code: string | null = null;
//     try {
//       const donnees: unknown = await reponse.json();
//       if (donnees && typeof donnees === "object" && "detail" in donnees) {
//         const detail = (donnees as { detail: unknown }).detail;
//         if (typeof detail === "string") message = detail;
//         else if (Array.isArray(detail) && detail.length) {
//           message = detail.map((d) => (d && typeof d === "object" && "msg" in d ? String(d.msg) : String(d))).join(" ; ");
//         }
//       }
//       if (donnees && typeof donnees === "object" && "code" in donnees) {
//         code = String((donnees as { code: unknown }).code);
//       }
//     } catch {
//       // Corps absent ou non JSON : on garde le message par défaut.
//     }
//     throw new ErreurApi(reponse.status, message, code);
//   }
//
//   if (reponse.status === 204) return undefined as T;
//   return (await reponse.json()) as T;
// }
//

/* ---- Simulation ---------------------------------------------------------- */

/** Délai simulé d'une réponse, en ms (0 pendant les tests). */
const DELAI_MS = import.meta.env.MODE === "test" ? 0 : 250;

/** Clé localStorage pour forcer une erreur (voir docs/api.md, « Simulation »). */
export const CLE_SIMULER_ERREUR = "kinetix.simulerErreur";

/**
 * Valeur de forçage d'erreur : paramètre d'URL `?erreur=…`, sinon clé
 * localStorage `kinetix.simulerErreur`. "1" ou "tout" : toutes les
 * opérations échouent ; sinon liste de noms d'opérations séparés par des
 * virgules (« lireAnalyse,creerExport »).
 */
export function valeurSimulerErreur(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const parametre = new URLSearchParams(window.location.search).get("erreur");
    if (parametre) return parametre;
    return window.localStorage.getItem(CLE_SIMULER_ERREUR);
  } catch {
    return null;
  }
}

/** Vrai si l'utilisateur a demandé à faire échouer cette opération (ou ce cas). */
export function erreurDemandee(operation: string): boolean {
  const valeur = valeurSimulerErreur();
  if (!valeur) return false;
  const liste = valeur.split(",").map((v) => v.trim());
  return (
    liste.includes("1") || liste.includes("tout") || liste.includes(operation)
  );
}

/**
 * Renvoie le résultat de `fabrique` après un court délai, comme le ferait le
 * réseau. Une ErreurApi lancée par `fabrique` devient un rejet. Si une erreur
 * est forcée pour `operation`, rejette avec une ErreurApi 500.
 */
export function simuler<T>(fabrique: () => T, operation: string): Promise<T> {
  return new Promise<T>((resoudre, rejeter) => {
    const executer = () => {
      if (erreurDemandee(operation)) {
        rejeter(
          new ErreurApi(
            500,
            "Erreur simulée : le service d'analyse ne répond pas.",
            "erreur_simulee",
          ),
        );
        return;
      }
      try {
        resoudre(fabrique());
      } catch (e) {
        rejeter(e);
      }
    };
    if (DELAI_MS > 0) setTimeout(executer, DELAI_MS);
    else queueMicrotask(executer);
  });
}
