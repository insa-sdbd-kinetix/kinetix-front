/* Données générales : rendu comparé à la maquette.
   DonneesGenerales.reference.json a été produit en exécutant
   archive/maquette/pages/donnees-generales.html dans jsdom (?sport=<sport>)
   et en relevant la structure affichée avec les mêmes sélecteurs que
   extraire() ci-dessous (liens : texte et paramètre t). */

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { lireAnalyseParDefaut } from "../api/simulation/lecture";
import styles from "../components/donnees/generales/DonneesGenerales.module.css";
import { ORDRE_SPORTS, type Sport } from "../lib/sports";
import { rendreAvecFournisseurs } from "../test/rendu";
import { DonneesGenerales } from "./DonneesGenerales";
import reference from "./DonneesGenerales.reference.json";

/** Clé de forçage d'erreur de la simulation (voir src/api/client.ts). */
const CLE_SIMULER_ERREUR = "kinetix.simulerErreur";

afterEach(() => {
  localStorage.removeItem(CLE_SIMULER_ERREUR);
});

function rendre(url: string) {
  return rendreAvecFournisseurs(<DonneesGenerales />, {
    url: url + "&demo=1",
    chemin: "/donnees-generales",
  });
}

const txt = (el: Element | null) =>
  el ? (el.textContent ?? "").replace(/\s+/g, " ").trim() : null;
const tous = (racine: ParentNode, sel: string) => [
  ...racine.querySelectorAll(sel),
];
const cl = (nom: string) => "." + styles[nom];

function contenuCarte(m: Element) {
  return {
    points: tous(m, "svg > circle[class^=map]").map((c) =>
      ["class", "cx", "cy", "r"].map((a) => c.getAttribute(a)).join(" "),
    ),
    zones: tous(m, "svg > rect[class^=map]").map((r) =>
      ["class", "x", "fill-opacity"].map((a) => r.getAttribute(a)).join(" "),
    ),
    superposition: tous(m, ".map-overlay span").map(txt),
  };
}

/** Structure affichée, relevée comme dans la maquette (voir l'en-tête). */
function extraire(analyseId: string) {
  const content = document.getElementById("content")!;
  const panneaux = tous(content, "section.card.panel").map((s) => {
    const p: Record<string, unknown> = {
      titre: txt(s.querySelector(".panel-header h2")),
      cu: tous(s, ".panel-header .cu-tag").map(txt),
      tableaux: tous(s, "table").map((t) =>
        tous(t, "tr").map((tr) =>
          [...tr.children].map(
            (c) =>
              c.tagName.toLowerCase() +
              (c.className ? "." + c.className : "") +
              ":" +
              txt(c),
          ),
        ),
      ),
      stats: tous(s, "dl.stat-list").map((dl) => [...dl.children].map(txt)),
      barres: tous(s, ".hbar-row").map((r) => {
        const barre = r.querySelector<HTMLElement>(".progress-bar")!;
        return [
          txt(r.querySelector(".row-between span")),
          txt(r.querySelector(".row-between strong")),
          barre.getAttribute("class"),
          barre.style.width,
        ];
      }),
      histogramme: tous(s, ".bar-group").map((g) => [
        g.querySelector(".bar")!.getAttribute("style")!.replace(/;\s*$/, ""),
        txt(g.querySelector(".bar-label")),
      ]),
      legendes: tous(
        s,
        `.chart-caption, .legend-item, ${cl("score-detail")}, ${cl("live-note")}`,
      ).map(txt),
      filtres: tous(s, ".segmented button").map((b) => [
        txt(b),
        b.getAttribute("aria-pressed"),
      ]),
      cartes: tous(s, ".court-map").map((m) => ({
        label: m.getAttribute("aria-label"),
        viewBox: m.querySelector("svg")!.getAttribute("viewBox"),
        ajustement: m.querySelector("svg")!.getAttribute("preserveAspectRatio"),
        ...contenuCarte(m),
      })),
      repartition: tous(s, ".split-bar").map((b) => [
        b.getAttribute("aria-label"),
        ...[...b.children].map((c) => (c as HTMLElement).style.width),
      ]),
      liens: tous(s, "a.link").map((a) => {
        const url = new URL(a.getAttribute("href")!, "http://localhost");
        expect(url.pathname).toBe("/tracking");
        expect(url.searchParams.get("analyse")).toBe(analyseId);
        return [txt(a), Number(url.searchParams.get("t"))];
      }),
    };
    if (s.querySelector(cl("match-score")))
      p.score = tous(s, `${cl("match-team")}, ${cl("score-big")}`).map(txt);
    return p;
  });
  return {
    sousTitre: txt(document.getElementById("subtitle")),
    kpis: tous(content, ".kpi").map((k) => [
      txt(k.querySelector(".kpi-label")),
      txt(k.querySelector(".kpi-value")),
      txt(k.querySelector(".kpi-delta")),
      tous(k, ".cu-tag").map(txt),
    ]),
    panneaux,
  };
}

type Attendu = Omit<(typeof reference.sports)[Sport], "filtres">;

/**
 * Écarts corrigés par rapport à la maquette, appliqués explicitement à la
 * référence : tout le reste doit rester identique à la maquette.
 */
function corrigerReference(sport: Sport, ref: Attendu): Attendu {
  const c = structuredClone(ref);
  const panneau = (titre: string) => c.panneaux.find((p) => p.titre === titre)!;
  switch (sport) {
    case "basket": {
      // corrigé par rapport à la maquette : le nom de la carte décrit son contenu
      panneau("Zones de tir").cartes[0].label =
        "Carte des tirs sur demi-terrain, Villeurbanne Sud et Lyon : 96 tirs en jeu, 35 réussis, 61 manqués";
      // corrigé par rapport à la maquette : rebonds rapportés à la plus grande
      // valeur affichée (24), et non au plus grand total d'équipe (35)
      const largeurs = ["92.3%", "30.8%", "100%", "34.6%"];
      panneau("Rebonds").barres.forEach((b, i) => (b[3] = largeurs[i]));
      break;
    }
    case "foot":
      // corrigé par rapport à la maquette : le nom de la carte décrit son contenu
      panneau("Zones de possession").cartes[0].label =
        "Répartition de la possession par tiers du terrain, FC Croix-Rousse, de gauche à droite : 21 %, 47 %, 32 %. FCC attaque vers la droite";
      break;
    case "tennis": {
      // corrigé par rapport à la maquette : colonne « Joueur » et non « Équipe »
      const tableau = panneau("Distance et vitesses par joueur").tableaux[0];
      tableau[0][0] = "th:Joueur";
      // corrigé par rapport à la maquette : le nom de la carte décrit son contenu
      panneau("Zones de rebond").cartes[0].label =
        "Zones de rebond de la balle, Antoine Roux et Karim Haddad : 390 rebonds";
      break;
    }
    case "volley":
      break;
  }
  return c;
}

/** Carte filtrable de chaque sport et libellés des boutons (ordre de la référence). */
const FILTRES: Partial<Record<Sport, string>> = {
  basket: "map-shots",
  foot: "map-zones",
  tennis: "map-bounces",
};

describe.each(ORDRE_SPORTS)("sport %s", (sport) => {
  it("affiche les mêmes valeurs que la maquette, filtres compris", async () => {
    const ref = reference.sports[sport];
    const analyse = await lireAnalyseParDefaut(sport);
    rendre(`/donnees-generales?sport=${sport}`);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Chargement des statistiques…",
    );
    await screen.findByRole("heading", { level: 2, name: "Score" });
    expect(document.title).toBe("Données générales · Kinetix");
    expect(screen.getByLabelText("Sport (démo)")).toHaveValue(sport);
    expect(
      screen.getByRole("link", { name: "Voir le tracking" }),
    ).toHaveAttribute("href", `/tracking?demo=1&analyse=${analyse.id}`);

    const { filtres, ...attendu } = ref;
    expect(extraire(analyse.id)).toEqual(corrigerReference(sport, attendu));

    const idCarte = FILTRES[sport];
    if (!idCarte) return;
    const carte = document.getElementById(idCarte)!;
    const groupe = within(carte.parentElement!).getByRole("group", {
      name: "Équipe affichée",
    });
    for (const [valeur, contenu] of Object.entries(filtres)) {
      const bouton = groupe.querySelector<HTMLButtonElement>(
        `button[value="${valeur}"]`,
      )!;
      fireEvent.click(bouton);
      expect(bouton).toHaveAttribute("aria-pressed", "true");
      expect(contenuCarte(document.getElementById(idCarte)!)).toEqual(contenu);
    }
  });
});

it("ouvre l'analyse de ?analyse= et change de sport par le sélecteur", async () => {
  const { router } = rendre("/donnees-generales?analyse=a3");
  expect(
    await screen.findByRole("heading", {
      level: 2,
      name: "Statistiques de tirs",
    }),
  ).toBeInTheDocument();
  const select = screen.getByLabelText("Sport (démo)");
  expect(select).toHaveValue("basket");
  // Extrait réel de l'analyse a3 (12:00 → 31:40), pas celui du jeu de démo.
  expect(document.getElementById("subtitle")).toHaveTextContent(
    "Entraînement – opposition 5c5 sur demi-terrain · 5 nov. 2026 · 00:12:00 → 00:31:40",
  );
  expect(screen.getByText("Extrait 00:12:00 → 00:31:40")).toBeInTheDocument();

  fireEvent.change(select, { target: { value: "volley" } });
  await waitFor(() => {
    const p = new URLSearchParams(router.state.location.search);
    expect(p.get("sport")).toBe("volley");
    expect(p.has("analyse")).toBe(false);
  });
  expect(
    await screen.findByRole("heading", {
      level: 2,
      name: "Durée des échanges",
    }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Sport (démo)")).toHaveValue("volley");
  expect(document.getElementById("subtitle")).toHaveTextContent(
    reference.sports.volley.sousTitre,
  );
});

it("affiche une erreur si les statistiques ne se chargent pas", async () => {
  localStorage.setItem(CLE_SIMULER_ERREUR, "lireStatistiques");
  rendre("/donnees-generales?sport=foot");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Impossible de charger les statistiques de l'analyse.",
  );
  expect(screen.getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  // L'en-tête reste utilisable : sous-titre et sélecteur de sport.
  expect(document.getElementById("subtitle")).toHaveTextContent(
    reference.sports.foot.sousTitre,
  );
  expect(screen.getByLabelText("Sport (démo)")).toHaveValue("foot");
});

it("affiche une erreur pour une analyse inconnue", async () => {
  rendre("/donnees-generales?analyse=inconnue");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Impossible de charger l'analyse.",
  );
  expect(screen.queryByRole("button", { name: "Réessayer" })).toBeNull();
});
