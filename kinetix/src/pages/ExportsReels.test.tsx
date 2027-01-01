import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Analyse, Export as Fichier } from "../api/types";
import { rendreAvecFournisseurs } from "../test/rendu";
import { Export } from "./Export";

const analyse: Analyse = {
  id: "essai",
  titre: "Match fictif",
  sport: "foot",
  date: "2026-12-31",
  debut: 10,
  fin: 70.5,
  duree: 60.5,
  etat: "terminee",
  nomFichier: null,
  graineMiniature: 0,
};
const pret: Fichier = {
  id: "exemple",
  analyseId: analyse.id,
  titreAnalyse: analyse.titre,
  nomFichier: "essai.zip",
  format: "csv",
  tailleOctets: 1234,
  creeLe: "2026-12-31T12:00:00",
  etat: "pret",
  progression: 1,
  expireBientot: false,
  urlTelechargement: "/api/exports/exemple/telechargement",
};
const attente: Fichier = {
  ...pret,
  etat: "en_cours",
  progression: 0.1,
  urlTelechargement: null,
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function ouvrir(creation: Response, etat = pret) {
  const clic = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
  const suivi = vi.fn(() => Response.json(etat));
  const envoyer = vi.fn((_corps: unknown) => creation);
  const api = vi.fn(async (url: URL, options: RequestInit) => {
    switch (url.pathname) {
      case "/api/analyses":
        return Response.json([analyse]);
      case "/api/exports":
        if (options.method === "POST")
          return envoyer(JSON.parse(String(options.body)));
        return Response.json(
          envoyer.mock.calls.length && creation.ok ? [etat] : [],
        );
      case "/api/exports/exemple":
        return suivi();
      default:
        throw new Error("Route inattendue");
    }
  });
  vi.stubGlobal("fetch", api);
  rendreAvecFournisseurs(<Export />, { url: "/export" });
  await screen.findByText("Aucun export récent.");
  const bouton = await screen.findByRole("button", { name: "Exporter" });
  return { bouton, clic, suivi, envoyer, api };
}

it("envoie la durée exacte et télécharge une seule fois un export déjà prêt", async () => {
  const { bouton, clic, suivi, envoyer, api } = await ouvrir(
    Response.json(pret),
  );
  expect(api.mock.calls.map(([url]) => url.pathname + url.search)).toContain(
    "/api/analyses?sport=foot&etat=terminee&limite=1",
  );
  expect(screen.queryByText(/XLSX|MP4|Vidéo annotée/)).toBeNull();
  fireEvent.click(
    screen.getByRole("checkbox", { name: /Statistiques générales/ }),
  );
  fireEvent.click(bouton);
  const lien = await screen.findByRole("link", { name: "Télécharger" });
  expect(lien).toHaveAttribute("href", pret.urlTelechargement);
  expect(lien).toHaveAttribute("download", pret.nomFichier);
  expect(
    await screen.findByRole("link", { name: pret.nomFichier }),
  ).toHaveAttribute("href", pret.urlTelechargement);
  expect(envoyer).toHaveBeenCalledWith({
    analyseId: "essai",
    donnees: ["positions", "trajectoires", "stats-generales"],
    format: "csv",
    debut: 0,
    fin: 60.5,
  });
  expect(clic).toHaveBeenCalledTimes(1);
  expect(suivi).not.toHaveBeenCalled();
});

it("exclut les statistiques déjà cochées d’un export partiel", async () => {
  const { bouton, envoyer } = await ouvrir(Response.json(pret));
  const stats = screen.getByRole("checkbox", {
    name: /Statistiques générales/,
  });
  fireEvent.click(stats);
  fireEvent.click(screen.getByRole("radio", { name: /JSON/ }));
  fireEvent.click(screen.getByLabelText("Extrait personnalisé"));
  fireEvent.change(screen.getByLabelText("Fin"), {
    target: { value: "00:00:30" },
  });
  expect(stats).toBeDisabled();
  expect(stats).not.toBeChecked();
  expect(
    screen.getByRole("checkbox", { name: /Statistiques par joueur/ }),
  ).toBeDisabled();
  expect(screen.getByText(/Pour inclure les statistiques/)).toBeVisible();
  fireEvent.click(bouton);
  await waitFor(() =>
    expect(envoyer).toHaveBeenCalledWith({
      analyseId: "essai",
      donnees: ["positions", "trajectoires"],
      format: "json",
      debut: 0,
      fin: 30,
    }),
  );
});

it.each(["pret", "erreur"] as const)(
  "arrête le suivi à l’état %s",
  async (etat) => {
    const { bouton, suivi, clic } = await ouvrir(
      Response.json(attente, { status: 202 }),
      etat === "pret" ? pret : { ...attente, etat },
    );
    fireEvent.click(bouton);
    await screen.findByText(
      etat === "pret" ? "Télécharger" : "La préparation de l'export a échoué.",
    );
    expect(suivi).toHaveBeenCalledTimes(1);
    await new Promise((resolve) => setTimeout(resolve, 650));
    expect(suivi).toHaveBeenCalledTimes(1);
    expect(clic).toHaveBeenCalledTimes(etat === "pret" ? 1 : 0);
  },
);

it.each([
  [422, /Vérifiez les données/],
  [429, /file des exports est pleine/],
  [503, /temporairement indisponible/],
] as const)(
  "explique l’erreur %i sans lancer de suivi",
  async (status, message) => {
    const { bouton, suivi } = await ouvrir(new Response(null, { status }));
    fireEvent.click(bouton);
    expect(await screen.findByText(message)).toBeVisible();
    expect(suivi).not.toHaveBeenCalled();
    expect(bouton).toBeEnabled();
  },
);

it("garde les appels et les téléchargements simulés en démo", async () => {
  const api = vi.fn();
  vi.stubGlobal("fetch", api);
  rendreAvecFournisseurs(<Export />, { url: "/export?demo=1" });
  await screen.findByText("XLSX");
  expect(screen.getByRole("radio", { name: /MP4 annoté/ })).toBeVisible();
  expect(screen.queryByRole("link", { name: "Télécharger" })).toBeNull();
  expect(api).not.toHaveBeenCalled();
});
