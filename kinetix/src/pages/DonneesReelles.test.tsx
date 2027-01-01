/* Données générales et spécifiques d'une vraie analyse de foot : l'API est
   remplacée par des réponses inventées, de la forme de celles de
   kinetix-backend (services/api), avec les mesures que la vision ne donne pas
   à null. */

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type {
  Analyse,
  Participants,
  StatistiquesFoot,
  StatistiquesJoueur,
  StatsEquipeFoot,
  Trajectoire,
} from "../api/types";
import { AppLayout } from "../layout/AppLayout";
import { rendreAvecFournisseurs } from "../test/rendu";
import { DonneesGenerales } from "./DonneesGenerales";
import { DonneesSpecifiques } from "./DonneesSpecifiques";

const analyse: Analyse = {
  id: "essai",
  titre: "Extrait fictif",
  sport: "foot",
  date: "2026-12-31",
  debut: 0,
  fin: 60,
  duree: 60,
  etat: "terminee",
  nomFichier: null,
  graineMiniature: 0,
};

const joueur = (id: string, equipe: "a" | "b") => ({
  id,
  nom: id,
  numero: null,
  poste: "Poste inconnu",
  equipe,
  confiance: 56.7,
});

const participants: Participants = {
  analyseId: "essai",
  equipes: {
    a: { nom: "Domicile", court: "DOM" },
    b: { nom: "Extérieur", court: "EXT" },
  },
  metresParUnite: { x: 105 / 144, y: 68 / 78 },
  joueurs: [joueur("player_1", "a"), joueur("player_2", "b")],
};

const equipeA: StatsEquipeFoot = {
  buts: 0,
  tirs: 3,
  tirsCadres: null,
  tirsContres: null,
  passes: 41,
  tauxPassesReussies: 0.805,
  passesCles: null,
  recuperations: 7,
  recuperationsParTiers: null,
  entreesSurface: null,
  possession: 56.99999999999999,
  zonesPossession: null,
};

const stats: StatistiquesFoot = {
  analyseId: "essai",
  sport: "foot",
  duree: 60,
  score: {
    a: 0,
    b: null,
    texte: null,
    detail: null,
    sets: null,
    setEnCours: null,
    jeuEnCours: null,
    derniereMiseAJour: null,
  },
  nombreEvenements: 0,
  typesEvenements: [],
  physique: {
    distanceTotaleKm: null,
    plusRapide: { kmh: 27.36, joueurId: "player_1" },
    equipes: {
      a: {
        distanceKm: 1.24,
        vitesseMoyenneKmh: 6.12,
        vitesseMax: { kmh: 27.36, joueurId: "player_1" },
      },
      b: { distanceKm: null, vitesseMoyenneKmh: null, vitesseMax: null },
    },
  },
  equipes: { a: equipeA, b: null },
};

const cellules = Array.from({ length: 144 }, (_, i) => (i === 20 ? 5 : 0));

const statsJoueur: StatistiquesJoueur = {
  analyseId: "essai",
  joueurId: "player_1",
  physique: {
    distanceKm: 0.62,
    vitesseMoyenneKmh: 6.12,
    vitesseMaxKmh: 27.36,
    vitesseMaxT: null,
    changementsDirection: null,
    changementsDirectionRapides: null,
  },
  touches: 0,
  carteChaleur: {
    colonnes: 16,
    lignes: 9,
    cellules,
    positionMoyenne: { x: 45, y: 15 },
  },
  evenements: [],
  specifique: {
    sport: "foot",
    passesTentees: 0,
    passesReussies: 0,
    tauxPassesReussies: null,
    passesCles: null,
    tirs: 1,
    tirsCadres: null,
    buts: 0,
    duelsAeriens: null,
  },
};

/** Joueur suivi mais absent du bilan, sans aucune position. */
const sansBilan: StatistiquesJoueur = {
  ...statsJoueur,
  joueurId: "player_2",
  physique: {
    distanceKm: null,
    vitesseMoyenneKmh: null,
    vitesseMaxKmh: null,
    vitesseMaxT: null,
    changementsDirection: null,
    changementsDirectionRapides: null,
  },
  touches: null,
  carteChaleur: null,
  specifique: {
    sport: "foot",
    passesTentees: null,
    passesReussies: null,
    tauxPassesReussies: null,
    passesCles: null,
    tirs: null,
    tirsCadres: null,
    buts: null,
    duelsAeriens: null,
  },
};

const trajet = (joueurId: string, points: Trajectoire["points"]) => ({
  analyseId: "essai",
  joueurId,
  debut: 18,
  fin: 28,
  points,
  distanceM: null,
});

const API: Record<string, unknown> = {
  "/api/analyses": [analyse],
  "/api/analyses/essai": analyse,
  "/api/analyses/essai/participants": participants,
  "/api/analyses/essai/statistiques": stats,
  "/api/analyses/essai/joueurs/player_1/statistiques": statsJoueur,
  "/api/analyses/essai/joueurs/player_2/statistiques": sansBilan,
  "/api/analyses/essai/joueurs/player_1/trajectoire": trajet("player_1", [
    null,
    [10, 10],
    [12, 10],
    null,
    [40, 20],
    null,
    [50, 30],
    [52, 31],
  ]),
  "/api/analyses/essai/joueurs/player_2/trajectoire": trajet("player_2", [
    null,
    null,
  ]),
};

/** Sert `API`, modifiée au besoin ; toute autre route répond 404 comme FastAPI. */
function servir(modifications: Record<string, unknown> = {}) {
  const reponses = { ...API, ...modifications };
  const fetchApi = vi.fn(async (url: URL) =>
    reponses[url.pathname] === undefined
      ? Response.json({ detail: "Joueur ou analyse introuvable" }, { status: 404 })
      : Response.json(reponses[url.pathname]),
  );
  vi.stubGlobal("fetch", fetchApi);
  return fetchApi;
}

afterEach(() => vi.unstubAllGlobals());

const generales = (parametres = "?analyse=essai") =>
  rendreAvecFournisseurs(<DonneesGenerales />, {
    url: "/donnees-generales" + parametres,
    chemin: "/donnees-generales",
  });
const specifiques = (parametres = "?analyse=essai") =>
  rendreAvecFournisseurs(<DonneesSpecifiques />, {
    url: "/donnees-specifiques" + parametres,
    chemin: "/donnees-specifiques",
  });

const panneau = async (titre: string) =>
  (await screen.findByRole("heading", { level: 2, name: titre })).closest(
    "section",
  )!;
const textes = (racine: ParentNode, sel: string) =>
  [...racine.querySelectorAll(sel)].map((e) => e.textContent);
const kpis = () =>
  Object.fromEntries(
    [...document.querySelectorAll(".kpi")].map((k) => [
      k.querySelector(".kpi-label")!.textContent,
      [".kpi-value", ".kpi-delta"].map((s) => k.querySelector(s)!.textContent),
    ]),
  );

it("données générales : une mesure absente vaut « – », un vrai zéro reste 0", async () => {
  servir();
  generales();
  expect(textes(await panneau("Passes"), "td")).toEqual([
    ...["41", "81 %", "–"],
    ...["–", "–", "–"],
  ]);
  expect(textes(await panneau("Tirs"), "td")).toEqual([
    ...["3", "–", "–", "0"],
    ...["–", "–", "–", "–"],
  ]);
  expect(
    textes(await panneau("Distance et vitesses par équipe"), "td"),
  ).toEqual(["1,24 km", "6,1 km/h", "27,4 km/h (player_1)", "–", "–", "–"]);
  expect(kpis()["Distance totale"][0]).toBe("–");
  expect(kpis()["Vitesse maximale"]).toEqual(["27,4 km/h", "player_1"]);
  expect(kpis()["Joueurs détectés"]).toEqual(["2", "2 joueurs"]);
  expect(await panneau("Score de l’extrait")).toHaveTextContent(
    /Domicile–Extérieur$/,
  );
  expect(document.body.textContent).not.toMatch(/NaN|null|undefined/);
});

it("données générales : graphiques sans données masqués, totaux gardés", async () => {
  servir();
  generales();
  const possession = await panneau("Possession");
  expect(textes(possession, "strong")).toEqual(["57 %", "–"]);
  expect(possession.querySelector(".split-bar")).toBeNull();
  expect(
    screen.queryByRole("heading", { name: "Zones de possession" }),
  ).toBeNull();
  expect(textes(await panneau("Récupérations de balle"), "dd")).toEqual([
    "7",
    "–",
  ]);
  expect(document.querySelectorAll(".hbar-row")).toHaveLength(0);
  expect(screen.getByText("Aucun événement détecté.")).toBeInTheDocument();
});

it("données générales : zones connues pour une seule équipe", async () => {
  servir({
    "/api/analyses/essai/statistiques": {
      ...stats,
      equipes: { a: equipeA, b: { ...equipeA, zonesPossession: [20, 50, 30] } },
    },
  });
  generales();
  const zones = await panneau("Zones de possession");
  expect(within(zones).queryByRole("img")).toBeNull();
  fireEvent.click(within(zones).getByRole("button", { name: "EXT" }));
  expect(textes(zones, ".map-overlay span")).toEqual(["30 %", "50 %", "20 %"]);
});

it("données spécifiques : joueur sans bilan ni position", async () => {
  servir();
  specifiques("?analyse=essai&joueur=player_2");
  expect(textes(await panneau("Passes"), "dd")).toEqual(["–", "–", "–"]);
  expect(textes(await panneau("Tirs"), "dd")).toEqual(["–", "–", "–"]);
  expect(textes(await panneau("Duels aériens"), "dd")).toEqual(["–", "–"]);
  expect(Object.values(kpis()).map(([valeur]) => valeur)).toEqual(
    Array(5).fill("–"),
  );
  expect(kpis()["Vitesse maximale"][1]).toBe("atteinte à –");
  expect(
    screen.queryByRole("heading", { name: "Carte de chaleur" }),
  ).toBeNull();
  expect(
    await screen.findByText("Aucune position sur cet intervalle."),
  ).toBeInTheDocument();
  expect(document.getElementById("traj-map")).toBeNull();
  expect(document.getElementById("traj-info")).toHaveTextContent(/distance –\.$/);
  expect(screen.getByText("Suivi 56,7 % du temps")).toBeInTheDocument();
  expect(document.body.textContent).not.toMatch(/NaN|null|undefined/);
});

it("données spécifiques : une absence coupe la trajectoire", async () => {
  servir();
  specifiques();
  expect(textes(await panneau("Passes"), "dd")).toEqual(["0", "0 (–)", "–"]);
  // Joueur non identifié : son identifiant n'est pas répété dans la pastille.
  expect(document.querySelector("#content section")).toHaveTextContent(
    /^player_1Domicile/,
  );
  expect(await panneau("Carte de chaleur")).toBeInTheDocument();
  const carte = await screen.findByRole("img", { name: /^Trajectoire/ });
  expect(
    [...carte.querySelectorAll("polyline")].map((p) =>
      p.getAttribute("points"),
    ),
  ).toEqual([
    "10.00,10.00 12.00,10.00",
    "40.00,20.00 40.00,20.00",
    "50.00,30.00 52.00,31.00",
  ]);
  expect(carte.querySelector(".map-start")).toHaveAttribute("cx", "10.00");
  expect(carte.querySelector(".map-end")).toHaveAttribute("cx", "52.00");
  expect(document.getElementById("traj-info")).toHaveTextContent(
    "Intervalle de 10 s · distance – · point plein = première position connue, cercle = dernière.",
  );
});

it("données spécifiques : l'intervalle proposé tient dans l'extrait", async () => {
  const evenement = {
    ...{ indice: 0, t: 58, type: "passe", code: "PAS", libelle: "Passe" },
    ...{ equipe: "a", joueurId: "player_1", majeur: false },
    ...{ score: null, tableau: null },
  };
  const fetchApi = servir({
    "/api/analyses/essai/joueurs/player_1/statistiques": {
      ...statsJoueur,
      evenements: [evenement],
    },
  });
  specifiques();
  await screen.findByRole("img", { name: /^Trajectoire/ });
  expect(fetchApi.mock.calls.map(([url]) => url.search)).toContain(
    "?debut=50&fin=60",
  );
});

it("sans paramètre, ouvre la dernière analyse de foot et ses liens réels", async () => {
  const fetchApi = servir();
  generales("");
  await panneau("Passes");
  expect(fetchApi.mock.calls[0][0].search).toBe(
    "?sport=foot&etat=terminee&limite=1",
  );
  expect(
    screen.getByRole("link", { name: "Voir le tracking" }),
  ).toHaveAttribute("href", "/tracking?analyse=essai");
  expect(
    screen.getByRole("link", { name: /^Parcourir les événements/ }),
  ).toHaveAttribute("href", "/tracking?analyse=essai&t=0");
  expect(screen.getByRole("link", { name: "SoccerTrack v2" })).toBeVisible();
});

it("données spécifiques : liens vers le tracking réel et crédit", async () => {
  servir();
  specifiques();
  await panneau("Passes");
  expect(
    screen.getByRole("link", { name: "Voir le tracking" }),
  ).toHaveAttribute("href", "/tracking?analyse=essai");
  await waitFor(() =>
    expect(
      screen.getByRole("link", { name: "Voir dans le tracking" }),
    ).toHaveAttribute("href", "/tracking?analyse=essai&t=18"),
  );
  expect(screen.getByRole("link", { name: "SoccerTrack v2" })).toBeVisible();
});

it("une erreur 404 reste visible, sans retour à la démonstration", async () => {
  servir({ "/api/analyses/essai/statistiques": undefined });
  const { unmount } = generales();
  const alerte = await screen.findByRole("alert");
  expect(alerte).toHaveTextContent(
    "Impossible de charger les statistiques de l'analyse.",
  );
  expect(alerte).toHaveTextContent("Joueur ou analyse introuvable");
  expect(document.querySelector(".kpi")).toBeNull();
  unmount();

  servir({ "/api/analyses/essai/joueurs/player_1/statistiques": undefined });
  specifiques();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Impossible de charger les statistiques du joueur.",
  );
});

it("la démonstration n'appelle jamais l'API, même avec un identifiant réel", async () => {
  const fetchApi = servir({ "/api/analyses/a2": { ...analyse, id: "a2" } });
  const { unmount } = generales("?demo=1&analyse=a2");
  expect(await panneau("Zones de possession")).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "SoccerTrack v2" })).toBeNull();
  unmount();
  // Autre sport sans demo=1 : l'API ne sert que le foot.
  specifiques("?sport=volley");
  await panneau("Carte de chaleur");
  await waitFor(() =>
    expect(
      screen.getByRole("link", { name: "Voir dans le tracking" }),
    ).toHaveAttribute("href", expect.stringContaining("/tracking?demo=1&")),
  );
  expect(fetchApi).not.toHaveBeenCalled();
});

it("choisir un autre sport depuis une vraie analyse ouvre la démonstration", async () => {
  servir();
  const { router } = generales();
  await panneau("Passes");
  expect(textes(screen.getByLabelText("Sport"), "option")).toContain(
    "Volley (démo)",
  );
  fireEvent.change(screen.getByLabelText("Sport"), {
    target: { value: "volley" },
  });
  await waitFor(() =>
    expect(router.state.location.search).toBe("?demo=1&sport=volley"),
  );
  expect(await panneau("Durée des échanges")).toBeInTheDocument();
});

it.each([
  ["/donnees-generales", false],
  ["/donnees-specifiques?analyse=essai", false],
  ["/donnees-generales?demo=1", true],
  ["/donnees-specifiques?sport=tennis", true],
  ["/export", false],
  ["/export?demo=1", true],
])("bandeau de démonstration sur %s : %s", (url, visible) => {
  rendreAvecFournisseurs(<AppLayout />, { url });
  expect(screen.queryByText(/^Données de démonstration/) !== null).toBe(
    visible,
  );
});
