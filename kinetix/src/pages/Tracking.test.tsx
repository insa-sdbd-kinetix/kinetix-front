import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import * as tracking from "../api/simulation/lecture";
import { lireEvenements, lireParticipants } from "../api/simulation/lecture";
import { formatTimecode } from "../lib/timecode";
import { dernierIndiceAvant } from "../lib/tracking";
import { rendreAvecFournisseurs } from "../test/rendu";
import { Tracking } from "./Tracking";

/** Clé de forçage d'erreur de la simulation (voir src/api/client.ts). */
const CLE_SIMULER_ERREUR = "kinetix.simulerErreur";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.removeItem(CLE_SIMULER_ERREUR);
});

function rendre(url: string) {
  return rendreAvecFournisseurs(<Tracking />, {
    url: url + "&demo=1",
    chemin: "/tracking",
  });
}

const parId = (id: string) => document.getElementById(id);

it("ouvre le foot réel en 2D et isole la démo même avec le même identifiant", async () => {
  const analyse = await tracking.lireAnalyse("a2");
  const participants = await lireParticipants("a2");
  const journal = await lireEvenements("a2");
  const segment = await tracking.lireSegmentTracking("a2", 0, 30);
  const donnees: Record<string, unknown> = {
    "/api/analyses?sport=foot&etat=terminee&limite=1": [
      { ...analyse, titre: "Match API" },
    ],
    "/api/analyses/a2/participants": participants,
    "/api/analyses/a2/evenements": { ...journal, evenements: [], types: [] },
    "/api/analyses/a2/tracking?debut=0&fin=30": segment,
  };
  const fetchApi = vi.fn(async (url: URL) =>
    Response.json(donnees[url.pathname + url.search]),
  );
  vi.stubGlobal("fetch", fetchApi);
  const { router } = rendreAvecFournisseurs(<Tracking />, {
    url: "/tracking",
    chemin: "/tracking",
  });
  await screen.findByRole("heading", { name: "Match API" });
  await waitFor(() => expect(parId("top-ball")).toHaveAttribute("cx"));
  expect(parId("view-top")).not.toHaveAttribute("hidden");
  expect(parId("time-current")).toHaveTextContent("00:00:00");
  expect(screen.queryByRole("link", { name: "Exporter" })).toBeNull();
  expect(parId("mode")).toBeNull();
  for (const [nom, chemin] of [
    ["Données générales", "/donnees-generales"],
    ["Données spécifiques", "/donnees-specifiques"],
  ])
    expect(screen.getByRole("link", { name: nom })).toHaveAttribute(
      "href",
      `${chemin}?analyse=a2`,
    );
  expect(screen.getByRole("link", { name: "SoccerTrack v2" })).toHaveAttribute(
    "href",
    "https://atomscott.github.io/SoccerTrack-v2/",
  );
  expect(screen.getByRole("link", { name: "CC BY 4.0" })).toBeInTheDocument();
  await router.navigate("/tracking?demo=1&analyse=a2");
  await screen.findByRole("heading", { name: analyse.titre });
  expect(screen.getByRole("link", { name: "Exporter" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "SoccerTrack v2" })).toBeNull();
  expect(fetchApi).toHaveBeenCalledTimes(4);
});

it("affiche l'analyse, ses joueurs, le fil rouge et le score au départ", async () => {
  const journal = await lireEvenements("a1");
  const participants = await lireParticipants("a1");
  rendre("/tracking?analyse=a1&t=0");

  expect(screen.getByRole("status")).toHaveTextContent(
    "Chargement de l'analyse…",
  );
  expect(
    await screen.findByRole("heading", {
      level: 1,
      name: "Finale U17 – Villeurbanne Sud vs Lyon",
    }),
  ).toBeInTheDocument();
  expect(document.title).toBe(
    "Finale U17 – Villeurbanne Sud vs Lyon · Tracking · Kinetix",
  );

  expect(parId("analysis-sport")).toHaveTextContent("Basket");
  expect(parId("analysis-date")).toHaveTextContent("9 nov. 2026");
  expect(parId("analysis-date")).toHaveAttribute("datetime", "2026-11-09");
  expect(parId("analysis-range")).toHaveTextContent("00:00:00 → 00:42:18");
  expect(parId("analysis-count")).toHaveTextContent(
    `${participants.joueurs.length} joueurs suivis + ballon`,
  );
  expect(participants.joueurs).toHaveLength(10);
  expect(parId("live-score")).toHaveTextContent(journal.tableauInitial);
  expect(journal.tableauInitial).toBe("VBS 0 – 0 LYO");
  expect(parId("time-current")).toHaveTextContent("00:00:00");
  expect(parId("time-total")).toHaveTextContent("00:42:18");

  const n = journal.evenements.length;
  expect(parId("feed-count")).toHaveTextContent(
    `${n} événements · cliquez pour vous positionner`,
  );
  const feed = screen.getByRole("list", { name: "Événements clés" });
  expect(within(feed).getAllByRole("button")).toHaveLength(n);
  expect(
    screen.getAllByRole("button", { pressed: true, name: /\d/ }).length,
  ).toBe(journal.types.length);

  expect(
    screen.getByRole("link", { name: "Données générales" }),
  ).toHaveAttribute("href", "/donnees-generales?demo=1&analyse=a1");
  expect(screen.getByRole("link", { name: "Exporter" })).toHaveAttribute(
    "href",
    "/export?analyse=a1",
  );

  // Positions dessinées une fois le segment chargé.
  await waitFor(() =>
    expect(parId("top-ball")?.getAttribute("cx")).toMatch(/^\d+\.\d{2}$/),
  );
  expect(
    document.querySelector(`[data-cle="point-${participants.joueurs[0].id}"]`),
  ).toHaveAttribute("cy");
});

it.each([
  { cas: "joueur", equipe: "a" as const, joueurId: null },
  { cas: "équipe", equipe: null, joueurId: "J1" },
])(
  "conserve un événement sans $cas dans le fil et la barre",
  async ({ equipe, joueurId }) => {
    const journal = await lireEvenements("a2");
    const action = {
      ...journal.evenements[0],
      t: 12,
      libelle: "Tir cadré",
      majeur: true,
      equipe,
      joueurId,
    };
    vi.spyOn(tracking, "lireEvenements").mockResolvedValue({
      ...journal,
      evenements: [action],
    });
    rendre("/tracking?analyse=a2&t=0");
    const fil = await screen.findByRole("list", { name: "Événements clés" });
    const bouton = within(fil).getByRole("button", { name: /Tir cadré/ });
    const pastille = bouton.querySelector(".team-dot");
    const repere = parId("timeline-markers")?.querySelector("button");
    expect(repere).toHaveAttribute("data-t", "12.00");
    expect(repere?.title).toContain("Tir cadré");
    if (equipe) {
      expect(pastille).toHaveClass("is-a");
    } else {
      expect(pastille).toBeNull();
      expect(repere?.className).not.toMatch(/is-(a|b|null)\b/);
    }
    fireEvent.click(bouton);
    expect(bouton).toHaveAttribute("aria-current", "time");
  },
);

it("se positionne sur un événement : score, événement en cours, temps et URL", async () => {
  const journal = await lireEvenements("a1");
  const { router } = rendre("/tracking?analyse=a1&t=0");
  await screen.findByRole("heading", { level: 1 });

  const k = journal.evenements.findIndex((e) => e.tableau !== null && e.t > 60);
  const cible = journal.evenements[k];
  const attendu = dernierIndiceAvant(journal.evenements, cible.t + 0.05);

  const feed = screen.getByRole("list", { name: "Événements clés" });
  fireEvent.click(within(feed).getAllByRole("button")[k]);

  expect(parId("live-score")).toHaveTextContent(cible.tableau ?? "");
  expect(parId("time-current")).toHaveTextContent(formatTimecode(cible.t));
  const boutons = within(feed).getAllByRole("button");
  expect(boutons[attendu]).toHaveAttribute("aria-current", "time");
  expect(
    boutons.filter((b) => b.getAttribute("aria-current") === "time"),
  ).toHaveLength(1);

  await waitFor(() =>
    expect(new URLSearchParams(router.state.location.search).get("t")).toBe(
      String(Math.round(cible.t * 100) / 100),
    ),
  );
});

it("filtre le fil rouge et change de mode d'affichage", async () => {
  const journal = await lireEvenements("a1");
  rendre("/tracking?analyse=a1");
  await screen.findByRole("heading", { level: 1 });
  expect(parId("time-current")).toHaveTextContent("00:12:34");

  const filtres = within(
    screen.getByRole("group", { name: "Filtrer par type d'événement" }),
  );
  for (const ty of journal.types) {
    fireEvent.click(
      filtres.getByRole("button", { name: new RegExp(`^${ty.libelle}`) }),
    );
  }
  expect(
    screen.getByText("Aucun événement pour ces filtres."),
  ).toBeInTheDocument();
  expect(parId("feed-count")).toHaveTextContent("0 événement · cliquez");

  expect(parId("mode-badge")).toHaveTextContent("CAM 1 · plan large");
  fireEvent.click(screen.getByRole("button", { name: "Tracking simplifié" }));
  expect(parId("mode-badge")).toHaveTextContent("VUE 2D");
  expect(parId("view-top")).not.toHaveAttribute("hidden");
  expect(parId("view-video")).toHaveAttribute("hidden");
  expect(screen.getByText("Ballon")).toBeVisible();

  fireEvent.click(screen.getByRole("tab", { name: "Joueurs suivis" }));
  expect(
    screen.getByRole("tabpanel", { name: "Joueurs suivis" }),
  ).toBeVisible();
  const joueur = screen
    .getAllByRole("button", { pressed: false })
    .find((b) => b.hasAttribute("data-id"));
  fireEvent.click(joueur!);
  expect(joueur).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Tout afficher" }));
  expect(joueur).toHaveAttribute("aria-pressed", "false");
});

it("affiche une erreur pour une analyse inconnue", async () => {
  rendre("/tracking?analyse=inconnue");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Impossible de charger l'analyse.",
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Analyse introuvable.");
  expect(screen.queryByRole("button", { name: "Réessayer" })).toBeNull();
});

it("affiche une erreur si les événements ne se chargent pas", async () => {
  localStorage.setItem(CLE_SIMULER_ERREUR, "lireEvenements");
  rendre("/tracking?analyse=a1");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Impossible de charger les événements de l'analyse.",
  );
  expect(screen.getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
});

it("affiche une erreur si le tracking ne se charge pas, sans masquer le reste", async () => {
  localStorage.setItem(CLE_SIMULER_ERREUR, "lireSegmentTracking");
  rendre("/tracking?analyse=a1");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Impossible de charger les positions du tracking.",
  );
  expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
  expect(parId("feed")).toBeInTheDocument();
});

it("onglets : flèches gauche et droite, Début et Fin (modèle ARIA)", async () => {
  rendre("/tracking?analyse=a1&t=0");
  await screen.findByRole("heading", { level: 1 });
  const fil = screen.getByRole("tab", { name: "Fil rouge" });
  const joueurs = screen.getByRole("tab", { name: "Joueurs suivis" });

  fireEvent.keyDown(fil, { key: "ArrowRight" });
  expect(joueurs).toHaveFocus();
  expect(joueurs).toHaveAttribute("aria-selected", "true");
  fireEvent.keyDown(joueurs, { key: "ArrowRight" });
  expect(fil).toHaveFocus();
  // corrigé par rapport à la maquette : la flèche gauche allait aussi à l'onglet suivant
  fireEvent.keyDown(fil, { key: "ArrowLeft" });
  expect(joueurs).toHaveFocus();
  fireEvent.keyDown(joueurs, { key: "ArrowLeft" });
  expect(fil).toHaveFocus();
  fireEvent.keyDown(fil, { key: "End" });
  expect(joueurs).toHaveFocus();
  fireEvent.keyDown(joueurs, { key: "Home" });
  expect(fil).toHaveFocus();
  expect(fil).toHaveAttribute("aria-selected", "true");
  expect(fil).toHaveAttribute("tabindex", "0");
  expect(joueurs).toHaveAttribute("tabindex", "-1");
});

it("chaque repère de la barre de temps a son bouton dans le fil rouge", async () => {
  rendre("/tracking?analyse=a1&t=0");
  await screen.findByRole("heading", { level: 1 });
  const feed = screen.getByRole("list", { name: "Événements clés" });
  const temps = within(feed)
    .getAllByRole("button")
    .map((b) => b.querySelector("span")?.textContent);
  const reperes = Array.from(
    document.querySelectorAll<HTMLElement>("#timeline-markers [data-t]"),
  );
  expect(reperes.length).toBeGreaterThan(0);
  for (const r of reperes) {
    expect(r).toHaveAttribute("tabindex", "-1");
    expect(temps).toContain(formatTimecode(Number(r.dataset.t)));
  }
});

it("noms accessibles : joueurs lisibles, score dans une région annoncée", async () => {
  const participants = await lireParticipants("a1");
  rendre("/tracking?analyse=a1&t=0");
  await screen.findByRole("heading", { level: 1 });
  const p = participants.joueurs[0];
  fireEvent.click(screen.getByRole("tab", { name: "Joueurs suivis" }));
  // corrigé par rapport à la maquette : nom et poste étaient collés
  expect(
    within(screen.getByRole("tabpanel", { name: "Joueurs suivis" })).getByRole("button", {
      name: `${p.id}, ${p.nom}, ${p.poste} · n°${p.numero}, suivi ${p.confiance} %`,
    }),
  ).toBeInTheDocument();
  // corrigé par rapport à la maquette : score sans aria-live
  const region = parId("live-score")?.closest("[aria-live]");
  expect(region).toHaveAttribute("aria-live", "polite");
  expect(region).toHaveTextContent(/^Score à cet instant VBS 0 – 0 LYO$/);
});
