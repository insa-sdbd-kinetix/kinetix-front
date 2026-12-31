import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { rendreAvecFournisseurs } from "../test/rendu";
import { Historique } from "./Historique";

vi.mock("../api/analyses", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api/analyses")>()),
  listerAnalyses: (await import("../api/simulation/lecture")).listerAnalyses,
}));

/** Clé de forçage d'erreur de la simulation (voir src/api/client.ts). */
const CLE_SIMULER_ERREUR = "kinetix.simulerErreur";

afterEach(() => {
  localStorage.removeItem(CLE_SIMULER_ERREUR);
});

function rendre(url = "/historique") {
  return rendreAvecFournisseurs(<Historique />, { url, chemin: "/historique" });
}

function titresCartes(): string[] {
  return within(screen.getByRole("list"))
    .getAllByRole("heading", { level: 2 })
    .map((h) => h.textContent ?? "");
}

it("affiche le chargement puis les 8 analyses, dans l'ordre de la maquette", async () => {
  rendre();
  expect(screen.getByRole("status")).toHaveTextContent(
    "Chargement des analyses…",
  );

  expect(await screen.findByText("8 analyses")).toBeInTheDocument();
  expect(document.title).toBe("Historique des analyses · Kinetix");
  expect(titresCartes()).toEqual([
    "Finale U17 – Villeurbanne Sud vs Lyon",
    "R1 – FC Croix-Rousse vs AS Saint-Priest",
    "Entraînement – opposition 5c5 sur demi-terrain",
    "N3 féminine – Villeurbanne vs Chambéry",
    "Tournoi interclubs – demi-finale simple messieurs",
    "U15 – séance finition et jeu sans ballon",
    "Travail du service – Léa Marchand",
    "Réception-attaque – séance du jeudi",
  ]);

  // corrigé par rapport à la maquette : nom accessible lisible au lieu de tout le texte de la carte
  const premiere = screen.getByRole("link", {
    name: "Finale U17 – Villeurbanne Sud vs Lyon, Basket, 9 nov. 2026, durée 42 min 18 s",
  });
  expect(premiere).toHaveAttribute("href", "/tracking?analyse=a1");
  expect(within(premiere).getByText("00:42:18")).toBeInTheDocument();
  expect(within(premiere).getByText("Basket")).toHaveClass("chip", "chip-sm");
  expect(within(premiere).getByText("9 nov. 2026")).toHaveAttribute(
    "datetime",
    "2026-11-09",
  );
  expect(
    screen.getByRole("link", { name: /opposition 5c5/ }),
  ).toHaveTextContent("00:19:40");
  // corrigé par rapport à la maquette : le message vide n'est pas rendu (au lieu de masqué)
  expect(
    screen.queryByText("Aucune analyse ne correspond à votre recherche."),
  ).toBeNull();
});

it("filtre par sport et garde le filtre dans l'URL", async () => {
  const { router } = rendre();
  await screen.findByText("8 analyses");

  fireEvent.click(screen.getByRole("button", { name: "Volley" }));
  await waitFor(() =>
    expect(router.state.location.search).toBe("?sport=volley"),
  );
  expect(screen.getByText("2 analyses sur 8")).toBeInTheDocument();
  expect(titresCartes()).toEqual([
    "N3 féminine – Villeurbanne vs Chambéry",
    "Réception-attaque – séance du jeudi",
  ]);
  expect(screen.getByRole("button", { name: "Volley" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  fireEvent.click(screen.getByRole("button", { name: "Tous" }));
  await waitFor(() => expect(router.state.location.search).toBe(""));
  expect(screen.getByText("8 analyses")).toBeInTheDocument();
});

it("lit la recherche et le sport depuis l'URL, sans accents ni casse", async () => {
  rendre("/historique?q=CHAMBERY&sport=volley");
  expect(await screen.findByText("1 analyse sur 8")).toBeInTheDocument();
  expect(
    screen.getByRole("searchbox", { name: "Rechercher une analyse" }),
  ).toHaveValue("CHAMBERY");
  expect(titresCartes()).toEqual(["N3 féminine – Villeurbanne vs Chambéry"]);
});

it("recherche sans résultat : message vide et compteur à zéro", async () => {
  const { router } = rendre();
  await screen.findByText("8 analyses");

  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "handball" },
  });
  expect(screen.getByText("0 analyse sur 8")).toBeInTheDocument();
  expect(
    screen.getByText("Aucune analyse ne correspond à votre recherche."),
  ).toBeVisible();
  // corrigé par rapport à la maquette : la liste vide n'est plus rendue
  expect(screen.queryByRole("list")).toBeNull();
  expect(screen.queryAllByRole("heading", { level: 2 })).toHaveLength(0);
  await waitFor(() => expect(router.state.location.search).toBe("?q=handball"));

  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
  await waitFor(() => expect(router.state.location.search).toBe(""));
  expect(screen.getByText("8 analyses")).toBeInTheDocument();
});

it("erreur : message et bouton Réessayer qui relance la requête", async () => {
  localStorage.setItem(CLE_SIMULER_ERREUR, "listerAnalyses");
  rendre();

  const alerte = await screen.findByRole("alert");
  expect(alerte).toHaveTextContent("Impossible de charger les analyses.");
  expect(alerte).toHaveTextContent(
    "Erreur simulée : le service d'analyse ne répond pas.",
  );

  localStorage.removeItem(CLE_SIMULER_ERREUR);
  fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
  expect(await screen.findByText("8 analyses")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).toBeNull();
});

it("cherche séparément dans le titre, le sport et la date, pas dans la durée", async () => {
  rendre();
  await screen.findByText("8 analyses");
  const champ = screen.getByRole("searchbox");
  const chercher = (v: string) =>
    fireEvent.change(champ, { target: { value: v } });

  // corrigé par rapport à la maquette : ces saisies trouvaient une carte
  chercher("basket9");
  expect(screen.getByText("0 analyse sur 8")).toBeInTheDocument();
  chercher("00:42");
  expect(screen.getByText("0 analyse sur 8")).toBeInTheDocument();

  chercher("9 nov");
  expect(titresCartes()).toContain("Finale U17 – Villeurbanne Sud vs Lyon");
  chercher("football");
  expect(screen.getAllByRole("heading", { level: 2 }).length).toBeGreaterThan(
    0,
  );
  for (const lien of within(screen.getByRole("list")).getAllByRole("link")) {
    expect(lien).toHaveAccessibleName(expect.stringContaining(", Football, "));
  }
});
