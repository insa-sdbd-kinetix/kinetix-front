/* ==========================================================================
   Contrat d'API de Kinetix (frontend ↔ services d'analyse).
   Décrit dans docs/api.md. Les écrans n'importent que ce fichier,
   api/requetes.ts et src/lib/.

   Repères communs :
   - terrain en vue de dessus de 160 × 90 unités (origine en haut à gauche) ;
     `metresParUnite` convertit en mètres sur chaque axe ;
   - temps en secondes, relatifs au début de l'extrait analysé (0 = début) ;
   - hauteur z de 0 (au sol) à 1 (hauteur maximale relative).
   ========================================================================== */

import type { Sport } from "../lib/sports";

export type { Sport };

/** Les deux camps d'une analyse (au tennis : les deux joueurs). */
export type Equipe = "a" | "b";

/** [x, y, z] : position sur le terrain (vue de dessus) et hauteur relative. */
export type Point3D = readonly [x: number, y: number, z: number];

/** [x, y] : position sur le terrain (vue de dessus). */
export type Point2D = readonly [x: number, y: number];

/* ---- Analyses ------------------------------------------------------------ */

/** États de traitement (cas d'utilisation : En attente, En cours, Terminée, Erreur). */
export type EtatAnalyse = "en_attente" | "en_cours" | "terminee" | "erreur";

export interface Analyse {
  id: string;
  titre: string;
  sport: Sport;
  /** Date de l'analyse, ISO « AAAA-MM-JJ ». */
  date: string;
  /** Début et fin de l'extrait dans la vidéo source, en secondes. */
  debut: number;
  fin: number;
  /** fin - debut, en secondes. */
  duree: number;
  etat: EtatAnalyse;
  /** Nom du fichier vidéo importé (null : vidéo inconnue ou de démonstration). */
  nomFichier: string | null;
  /**
   * Graine de la miniature dessinée par l'interface (positions de joueurs
   * décalées). Provisoire : voir « Questions ouvertes » dans docs/api.md.
   */
  graineMiniature: number;
}

/** Corps de POST /analyses (multipart/form-data). */
export interface DemandeAnalyse {
  /** Vidéo à analyser ; null : vidéo de démonstration fournie par le service. */
  fichier: File | null;
  /** Nom du fichier, utile quand `fichier` est null (vidéo de démonstration). */
  nomFichier: string;
  titre: string;
  sport: Sport;
  /** Extrait à analyser, en secondes dans la vidéo source. */
  debut: number;
  fin: number;
}

export interface Progression {
  analyseId: string;
  etat: EtatAnalyse;
  /** Nombre d'étapes terminées, de 0 à `totalEtapes`. */
  etapesTerminees: number;
  totalEtapes: number;
  /** Libellés des étapes, dans l'ordre (« Préparation de la vidéo… », …). */
  etapes: readonly string[];
  /** Message lisible quand `etat` vaut "erreur", sinon null. */
  messageErreur: string | null;
}

/* ---- Participants -------------------------------------------------------- */

export interface InfosEquipe {
  nom: string;
  /** Abréviation (« VBS ») ; au tennis, nom du joueur en capitales. */
  court: string;
}

export interface Joueur {
  /** Identifiant affiché (« J4 »), unique dans l'analyse. */
  id: string;
  /** null si le numéro de maillot est inconnu. */
  numero: number | null;
  nom: string;
  /** Poste ou profil (« Meneur », « Libéro », « Droitier, revers à deux mains »). */
  poste: string;
  equipe: Equipe;
  /** Part du temps où le joueur est suivi, en % (0 à 100). */
  confiance: number;
}

export interface Participants {
  analyseId: string;
  equipes: Record<Equipe, InfosEquipe>;
  joueurs: Joueur[];
  /** Mètres par unité de la vue de dessus, séparément sur chaque axe. */
  metresParUnite: { x: number; y: number };
}

/* ---- Événements ---------------------------------------------------------- */

export interface TypeEvenement {
  /** Clé technique (« panier », « but », « service »…). */
  cle: string;
  /** Libellé au pluriel, pour les filtres (« Paniers »). */
  libelle: string;
  /** Code court par défaut (« PAN »). */
  code: string;
  /** Nombre d'événements de ce type dans l'analyse. */
  nombre: number;
}

export interface Evenement {
  /** Rang dans la liste triée par temps (0, 1, 2…). */
  indice: number;
  /** Temps dans l'extrait, en secondes. */
  t: number;
  /** Clé d'un TypeEvenement. */
  type: string;
  /** Code affiché (« 3 PTS », « ACE »…). */
  code: string;
  libelle: string;
  /** null si l'événement n'est attribué à aucune équipe. */
  equipe: Equipe | null;
  /** null si aucun joueur n'est identifié, même si l'équipe est connue. */
  joueurId: string | null;
  /** Vrai si l'événement change le score affiché. */
  majeur: boolean;
  /** Score après l'événement, texte court (« 9 – 10 », « Set 2 · 4-3 »), ou null. */
  score: string | null;
  /** Tableau d'affichage après l'événement (« VBS 9 – 10 LYO »), ou null s'il ne change pas. */
  tableau: string | null;
}

export interface JournalEvenements {
  analyseId: string;
  types: TypeEvenement[];
  /** Triés par temps croissant. */
  evenements: Evenement[];
  /** Tableau d'affichage avant le premier événement qui le modifie. */
  tableauInitial: string;
}

/* ---- Tracking ------------------------------------------------------------ */

/** null si absent de l'image. Sans mesure de hauteur, z vaut 0. */
export type PositionTracking = Point3D | null;

export interface ImageTracking {
  /** Temps dans l'extrait, en secondes. */
  t: number;
  /** Une entrée par joueur, dans l'ordre de `SegmentTracking.joueurs`. */
  joueurs: PositionTracking[];
  ballon: PositionTracking;
}

/** Positions échantillonnées à fréquence fixe sur une fenêtre de temps. */
export interface SegmentTracking {
  analyseId: string;
  /** Bornes de la fenêtre (secondes, extrait), images aux deux bornes incluses. */
  debut: number;
  fin: number;
  /** Images par seconde. */
  frequence: number;
  /** Identifiants des joueurs, dans l'ordre des positions de chaque image. */
  joueurs: string[];
  images: ImageTracking[];
}

/* ---- Statistiques -------------------------------------------------------- */

export interface DerniereMiseAJour {
  t: number;
  libelle: string;
}

export interface Score {
  /** Score de chaque camp (sets au volley) ; null au tennis. */
  a: number | null;
  b: number | null;
  /** Texte principal (« 52 – 48 », « 6-3 · 4-4 »), null si le score est inconnu. */
  texte: string | null;
  /** Précision (« Fin du 4e quart-temps »), null si inconnue. */
  detail: string | null;
  /** Jeux ou points par set, [a, b] (volley, tennis), sinon null. */
  sets: Array<readonly [number, number]> | null;
  /**
   * Indice, dans `sets`, du set en cours (match non terminé) ; null si tous
   * les sets sont terminés ou s'il n'y a pas de sets.
   */
  setEnCours: number | null;
  /** Points du jeu en cours (tennis), sinon null. */
  jeuEnCours: string | null;
  /** Dernier événement ayant modifié le tableau d'affichage. */
  derniereMiseAJour: DerniereMiseAJour | null;
}

/* Dans les statistiques, null = mesure absente : l'écran affiche « – », jamais 0. */

export interface VitesseMaxJoueur {
  kmh: number;
  joueurId: string;
}

export interface PhysiqueEquipe {
  distanceKm: number | null;
  /** Moyenne des vitesses moyennes des joueurs. */
  vitesseMoyenneKmh: number | null;
  vitesseMax: VitesseMaxJoueur | null;
}

export interface PhysiqueGlobale {
  distanceTotaleKm: number | null;
  plusRapide: VitesseMaxJoueur | null;
  equipes: Record<Equipe, PhysiqueEquipe>;
}

interface StatistiquesCommunes {
  analyseId: string;
  duree: number;
  score: Score;
  nombreEvenements: number;
  typesEvenements: TypeEvenement[];
  physique: PhysiqueGlobale;
}

export interface TentativesReussies {
  tentes: number;
  reussis: number;
}

/** Tir en jeu placé sur la carte (basket, demi-terrain gauche). */
export interface TirCarte {
  t: number;
  equipe: Equipe;
  joueurId: string;
  points: 2 | 3;
  reussi: boolean;
  x: number;
  y: number;
}

export interface StatsEquipeBasket {
  points: number;
  tirs2: TentativesReussies;
  tirs3: TentativesReussies;
  lancersFrancs: TentativesReussies;
  fautes: number;
  rebondsOffensifs: number;
  rebondsDefensifs: number;
  passes: number;
  /** Part de passes réussies, de 0 à 1. */
  tauxPassesReussies: number;
  passesDecisives: number;
  interceptions: number;
  pertesDeBalle: number;
  possessions: number;
  /** Secondes. */
  dureeMoyennePossession: number;
  dureePossessionPlusLongue: number;
}

export interface StatistiquesBasket extends StatistiquesCommunes {
  sport: "basket";
  equipes: Record<Equipe, StatsEquipeBasket>;
  tirs: TirCarte[];
}

export interface StatsEquipeFoot {
  buts: number | null;
  tirs: number | null;
  tirsCadres: number | null;
  tirsContres: number | null;
  passes: number | null;
  tauxPassesReussies: number | null;
  passesCles: number | null;
  recuperations: number | null;
  /** Récupérations par tiers, dans le sens d'attaque : [défensif, milieu, offensif]. */
  recuperationsParTiers: readonly [number, number, number] | null;
  entreesSurface: number | null;
  /** Possession en % (0 à 100). */
  possession: number | null;
  /** Part du temps de possession par tiers, en %, dans le sens d'attaque. */
  zonesPossession: readonly [number, number, number] | null;
}

export interface StatistiquesFoot extends StatistiquesCommunes {
  sport: "foot";
  /** null pour un camp sans bilan. */
  equipes: Record<Equipe, StatsEquipeFoot | null>;
}

export const POSTES_ATTAQUE = [
  "Poste 4",
  "Poste 3",
  "Poste 2",
  "Arrière",
  "2e main",
] as const;
export type PosteAttaque = (typeof POSTES_ATTAQUE)[number];

export interface StatsEquipeVolley {
  points: number;
  services: number;
  aces: number;
  fautesService: number;
  receptions: number;
  /** Part de réceptions positives, de 0 à 1. */
  tauxReceptionsPositives: number;
  passes: number;
  attaques: number;
  attaquesGagnantes: number;
  fautesAttaque: number;
  attaquesParPoste: Record<
    PosteAttaque,
    { attaques: number; gagnantes: number }
  >;
}

export interface Echange {
  /** Début de l'échange, secondes. */
  t: number;
  duree: number;
}

export interface StatistiquesEchanges {
  nombre: number;
  dureeMoyenne: number;
  plusLong: Echange;
  /** Durée de chaque échange, en secondes, dans l'ordre du match. */
  durees: number[];
}

export interface StatistiquesVolley extends StatistiquesCommunes {
  sport: "volley";
  equipes: Record<Equipe, StatsEquipeVolley>;
  echanges: StatistiquesEchanges;
}

export interface StatsJoueurTennis {
  services: number;
  /** Part de premières balles, de 0 à 1. */
  tauxPremieresBalles: number;
  /** Services par direction : [large, au corps, dans le T]. */
  directionsService: readonly [number, number, number];
  aces: number;
  doublesFautes: number;
  coupsGagnants: number;
  fautesDirectes: number;
  coupsDroits: number;
  revers: number;
  filet: { montees: number; gagnees: number };
  pointsGagnes: number;
}

export interface RebondBalle {
  /** Camp du joueur qui a frappé la balle. */
  equipe: Equipe;
  x: number;
  y: number;
  service: boolean;
}

export interface StatistiquesTennis extends StatistiquesCommunes {
  sport: "tennis";
  equipes: Record<Equipe, StatsJoueurTennis>;
  echanges: StatistiquesEchanges & {
    frappesMoyennes: number;
    plusLong: Echange & { frappes: number };
  };
  rebonds: RebondBalle[];
}

export type Statistiques =
  | StatistiquesBasket
  | StatistiquesFoot
  | StatistiquesVolley
  | StatistiquesTennis;

/* ---- Statistiques d'un joueur ------------------------------------------- */

export interface PhysiqueJoueur {
  distanceKm: number | null;
  vitesseMoyenneKmh: number | null;
  vitesseMaxKmh: number | null;
  /** Instant de la vitesse maximale, secondes (extrait). */
  vitesseMaxT: number | null;
  changementsDirection: number | null;
  /** Changements de direction à plus de 15 km/h. */
  changementsDirectionRapides: number | null;
}

export interface CarteChaleur {
  /** Grille de cellules de 10 × 10 unités sur la vue de dessus. */
  colonnes: number;
  lignes: number;
  /** Nombre d'échantillons par cellule, ligne par ligne (index = ligne * colonnes + colonne). */
  cellules: number[];
  /** Position moyenne du joueur. */
  positionMoyenne: { x: number; y: number };
}

export interface SpecifiqueBasket {
  sport: "basket";
  tirs2: TentativesReussies;
  tirs3: TentativesReussies;
  lancersFrancs: TentativesReussies;
  pointsEnJeu: number;
  points: number;
  tirs: TirCarte[];
}

export interface SpecifiqueFoot {
  sport: "foot";
  passesTentees: number | null;
  passesReussies: number | null;
  /** De 0 à 1. */
  tauxPassesReussies: number | null;
  passesCles: number | null;
  tirs: number | null;
  tirsCadres: number | null;
  buts: number | null;
  duelsAeriens: { disputes: number; gagnes: number } | null;
}

export interface Saut {
  t: number;
  hauteurCm: number;
}

export interface SpecifiqueVolley {
  sport: "volley";
  /** Tous les sauts détectés, dans l'ordre chronologique. */
  sauts: Saut[];
  /** null si aucun saut. */
  hauteurMoyenneCm: number | null;
  hauteurMaxCm: number | null;
  attaques: number;
  attaquesGagnantes: number;
  fautesAttaque: number;
  /** Attaques par poste, dans l'ordre de première apparition. */
  attaquesParPoste: Array<{ poste: PosteAttaque; attaques: number }>;
}

export interface Frappe {
  t: number;
  x: number;
  y: number;
}

export interface SpecifiqueTennis {
  sport: "tennis";
  /** Frappes en échange (hors services), avec la position du joueur. */
  frappes: Frappe[];
  /** Frappes jouées dans le carré de service ou plus près du filet. */
  frappesAvant: number;
  filet: { montees: number; gagnees: number };
}

export type Specifique =
  SpecifiqueBasket | SpecifiqueFoot | SpecifiqueVolley | SpecifiqueTennis;

export interface StatistiquesJoueur {
  analyseId: string;
  joueurId: string;
  physique: PhysiqueJoueur;
  /** Touches de balle (tennis : frappes, services compris). */
  touches: number | null;
  /** null si le joueur n'a aucune position. */
  carteChaleur: CarteChaleur | null;
  /** Événements attribués au joueur, triés par temps. */
  evenements: Evenement[];
  specifique: Specifique;
}

export interface Trajectoire {
  analyseId: string;
  joueurId: string;
  debut: number;
  fin: number;
  /** Positions échantillonnées toutes les 0,2 s, de `debut` à `fin` ; null si le joueur est absent. */
  points: Array<Point2D | null>;
  /** null si aucune distance n'est mesurable sur l'intervalle. */
  distanceM: number | null;
}

/* ---- Exports ------------------------------------------------------------- */

export type FormatExport = "csv" | "json" | "xlsx" | "mp4";
export type DonneeExport =
  "positions" | "trajectoires" | "stats-generales" | "stats-joueurs" | "video";
export type EtatExport = "en_cours" | "pret" | "erreur";

/** Corps de POST /exports. */
export interface DemandeExport {
  analyseId: string;
  /** "video" seul avec le format mp4 ; jamais "video" avec les autres formats. */
  donnees: DonneeExport[];
  format: FormatExport;
  /** Plage exportée, secondes dans l'extrait. */
  debut: number;
  fin: number;
}

export interface Export {
  id: string;
  analyseId: string;
  titreAnalyse: string;
  nomFichier: string;
  format: FormatExport;
  /** Taille estimée puis réelle, en octets. */
  tailleOctets: number;
  /** Date et heure de la demande, ISO « AAAA-MM-JJTHH:MM:SS ». */
  creeLe: string;
  etat: EtatExport;
  /** Avancement de 0 à 1. */
  progression: number;
  /** Vrai quand le fichier approche de sa date d'expiration (conservation 30 jours). */
  expireBientot: boolean;
  /** Adresse de téléchargement quand `etat` vaut "pret", sinon null. */
  urlTelechargement: string | null;
}
