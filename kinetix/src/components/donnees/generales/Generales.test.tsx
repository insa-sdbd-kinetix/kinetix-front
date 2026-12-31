/* Corrections de logique des blocs de Données générales (écarts à la
   maquette) : rendus sur les statistiques simulées, modifiées au besoin. */

import { fireEvent, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { lireAnalyseParDefaut } from "../../../api/simulation/lecture";
import { lireStatistiques } from "../../../api/statistiques";
import { lireParticipants } from "../../../api/simulation/lecture";
import type { Sport, Statistiques } from "../../../api/types";
import { rendreAvecFournisseurs } from "../../../test/rendu";
import { Basket } from "./Basket";
import { Foot } from "./Foot";
import { Tennis } from "./Tennis";
import { Volley } from "./Volley";

async function donnees<S extends Sport>(sport: S) {
  const analyse = await lireAnalyseParDefaut(sport);
  const stats = (await lireStatistiques(analyse.id)) as Extract<
    Statistiques,
    { sport: S }
  >;
  const { equipes } = await lireParticipants(analyse.id);
  return { analyse, stats: structuredClone(stats), equipes };
}

const panneau = (titre: string) =>
  screen.getByRole("heading", { level: 2, name: titre }).closest("section")!;

it("volley : « en cours » suit l'état fourni par les statistiques", async () => {
  const { analyse, stats, equipes } = await donnees("volley");
  expect(stats.score.setEnCours).toBe(3);
  const { unmount } = rendreAvecFournisseurs(
    <Volley stats={stats} equipes={equipes} analyseId={analyse.id} />,
  );
  expect(
    within(panneau("Score par set")).getAllByText(/en cours/),
  ).toHaveLength(1);
  expect(screen.getByText("Set 4 (en cours)")).toBeInTheDocument();
  unmount();

  // corrigé par rapport à la maquette : le 4e set n'est plus « en cours » d'office
  rendreAvecFournisseurs(
    <Volley
      stats={{ ...stats, score: { ...stats.score, setEnCours: null } }}
      equipes={equipes}
      analyseId={analyse.id}
    />,
  );
  expect(within(panneau("Score par set")).queryByText(/en cours/)).toBeNull();
  expect(screen.getByText("Set 4")).toBeInTheDocument();
});

it("volley : histogramme sans échange, barres vides et pas de NaN", async () => {
  const { analyse, stats, equipes } = await donnees("volley");
  stats.echanges.durees = [];
  rendreAvecFournisseurs(
    <Volley stats={stats} equipes={equipes} analyseId={analyse.id} />,
  );
  const barres = document.querySelectorAll<HTMLElement>(".bar");
  expect(barres).toHaveLength(5);
  // corrigé par rapport à la maquette : « NaN% »
  for (const b of barres)
    expect(b.style.getPropertyValue("--value")).toBe("0.0%");
  expect(document.body.textContent).not.toMatch(/NaN/);
});

it("tennis : directions de service sans service, « – » et barre vide", async () => {
  const { analyse, stats, equipes } = await donnees("tennis");
  stats.equipes.a.directionsService = [0, 0, 0];
  rendreAvecFournisseurs(
    <Tennis stats={stats} equipes={equipes} analyseId={analyse.id} />,
  );
  const lignes = panneau("Directions de service").querySelectorAll(".hbar-row");
  for (const ligne of [...lignes].slice(0, 3)) {
    // corrigé par rapport à la maquette : « NaN % » et largeur « NaN% »
    expect(ligne.querySelector("strong")).toHaveTextContent("–");
    expect(ligne.querySelector<HTMLElement>(".progress-bar")!.style.width).toBe(
      "0%",
    );
  }
  expect(document.body.textContent).not.toMatch(/NaN/);
});

it("football : légende des zones et annonce selon l'équipe affichée", async () => {
  const { stats, equipes } = await donnees("foot");
  rendreAvecFournisseurs(<Foot stats={stats} equipes={equipes} />);
  const bloc = panneau("Zones de possession");
  expect(bloc).toHaveTextContent(`${equipes.a.court} attaque vers la droite.`);

  fireEvent.click(within(bloc).getByRole("button", { name: equipes.b.court }));
  // corrigé par rapport à la maquette : la légende restait sur l'équipe a
  expect(bloc).toHaveTextContent(`${equipes.b.court} attaque vers la gauche.`);
  // corrigé par rapport à la maquette : changement de filtre annoncé, carte décrite
  const carte = within(bloc).getByRole("img");
  expect(carte).toHaveAccessibleName(
    expect.stringContaining(`${equipes.b.nom}, de gauche à droite`),
  );
  const annonce = bloc.querySelector('[aria-live="polite"]');
  expect(annonce).toHaveTextContent(carte.getAttribute("aria-label")!);
});

it("basket : pastille « Réussi » aux couleurs des équipes affichées", async () => {
  const { stats, equipes } = await donnees("basket");
  rendreAvecFournisseurs(<Basket stats={stats} equipes={equipes} />);
  const bloc = panneau("Zones de tir");
  const pastilles = () =>
    [
      ...within(bloc)
        .getByText("Réussi (point plein)")
        .querySelectorAll(".legend-swatch"),
    ].map((s) => s.className);

  expect(pastilles()).toEqual(["legend-swatch is-a", "legend-swatch is-b"]);
  fireEvent.click(within(bloc).getByRole("button", { name: equipes.b.court }));
  // corrigé par rapport à la maquette : toujours la couleur de l'équipe a
  expect(pastilles()).toEqual(["legend-swatch is-b"]);
  fireEvent.click(within(bloc).getByRole("button", { name: equipes.a.court }));
  expect(pastilles()).toEqual(["legend-swatch is-a"]);
  expect(bloc.querySelector('[aria-live="polite"]')).toHaveTextContent(
    `Carte des tirs sur demi-terrain, ${equipes.a.nom} :`,
  );
});

it("basket : rebonds rapportés à la plus grande valeur affichée", async () => {
  const { stats, equipes } = await donnees("basket");
  rendreAvecFournisseurs(<Basket stats={stats} equipes={equipes} />);
  const largeurs = [
    ...panneau("Rebonds").querySelectorAll<HTMLElement>(".progress-bar"),
  ].map((b) => b.style.width);
  // corrigé par rapport à la maquette : aucune barre n'atteignait 100 %
  expect(largeurs).toContain("100%");
});
