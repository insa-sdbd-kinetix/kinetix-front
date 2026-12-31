/* Données spécifiques : rendu comparé à la maquette.
   DonneesSpecifiques.reference.json a été produit en exécutant
   archive/maquette/pages/donnees-specifiques.html dans jsdom
   (?sport=<sport>&joueur=<id>) et en relevant la structure affichée avec
   les mêmes sélecteurs que extraire() ci-dessous (liens : texte et
   paramètre t). Les intervalles de trajectoire sont des saisies
   successives sur basket, J4. */

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { lireAnalyseParDefaut } from "../api/simulation/lecture";
import styles from "../components/donnees/specifiques/DonneesSpecifiques.module.css";
import type { Sport } from "../lib/sports";
import { rendreAvecFournisseurs } from "../test/rendu";
import { DonneesSpecifiques } from "./DonneesSpecifiques";
import reference from "./DonneesSpecifiques.reference.json";

/** Clé de forçage d'erreur de la simulation (voir src/api/client.ts). */
const CLE_SIMULER_ERREUR = "kinetix.simulerErreur";

afterEach(() => {
  localStorage.removeItem(CLE_SIMULER_ERREUR);
});

function rendre(url: string) {
  return rendreAvecFournisseurs(<DonneesSpecifiques />, {
    url: url + "&demo=1",
    chemin: "/donnees-specifiques",
  });
}

const txt = (el: Element | null) =>
  el ? (el.textContent ?? "").replace(/\s+/g, " ").trim() : null;
const tous = (racine: ParentNode, sel: string) => [
  ...racine.querySelectorAll(sel),
];
const cl = (nom: string) => "." + styles[nom];

/** Paramètre t d'un lien vers le tracking de l'analyse `analyseId`. */
function tLien(a: Element, analyseId: string) {
  const url = new URL(a.getAttribute("href")!, "http://localhost");
  expect(url.pathname).toBe("/tracking");
  expect(url.searchParams.get("analyse")).toBe(analyseId);
  return Number(url.searchParams.get("t"));
}

function carte(m: Element) {
  const svg = m.querySelector("svg");
  return {
    label: m.getAttribute("aria-label"),
    id: m.getAttribute("id"),
    viewBox: svg ? svg.getAttribute("viewBox") : null,
    ajustement: svg ? svg.getAttribute("preserveAspectRatio") : null,
    points: tous(m, "svg > circle[class^=map]").map((c) =>
      ["class", "cx", "cy", "r"].map((a) => c.getAttribute(a)).join(" "),
    ),
    zones: tous(m, "svg > rect[class^=map]").map((r) =>
      ["class", "x", "y", "width", "height", "fill-opacity"]
        .map((a) => r.getAttribute(a))
        .join(" "),
    ),
    chemins: tous(m, "svg > polyline").map((p) => [
      p.getAttribute("class"),
      p.getAttribute("points"),
    ]),
  };
}

function trajectoire(analyseId: string) {
  const err = document.getElementById("traj-error")!;
  const debut = document.getElementById("traj-start") as HTMLInputElement;
  const fin = document.getElementById("traj-end") as HTMLInputElement;
  return {
    debut: debut.value,
    fin: fin.value,
    invalide: [
      debut.getAttribute("aria-invalid"),
      fin.getAttribute("aria-invalid"),
    ],
    erreur: err.hidden ? null : txt(err),
    info: txt(document.getElementById("traj-info")),
    lien: tLien(document.getElementById("traj-link")!, analyseId),
    carte: carte(document.getElementById("traj-map")!),
  };
}

/** Structure affichée, relevée comme dans la maquette (voir l'en-tête). */
function extraire(analyseId: string) {
  const content = document.getElementById("content")!;
  const id = content.querySelector(cl("identity"))!;
  const num = id.querySelector(cl("identity-num"))!;
  const select = document.getElementById("player") as HTMLSelectElement;
  return {
    sousTitre: txt(document.getElementById("subtitle")),
    joueurs: tous(select, "optgroup").map((g) => [
      g.getAttribute("label"),
      tous(g, "option").map(
        (o) => (o as HTMLOptionElement).value + "=" + txt(o),
      ),
    ]),
    joueur: select.value,
    identite: {
      numero: txt(num),
      equipeB: num.classList.contains(styles["is-b"]),
      nom: txt(id.querySelector("h2")),
      infos: [...id.querySelector("p.row")!.children].map(
        (c) => c.className + ":" + txt(c),
      ),
      cu: tous(id, ".cu-tag").map(txt),
    },
    kpis: tous(content, ".kpi").map((k) => [
      txt(k.querySelector(".kpi-label")),
      txt(k.querySelector(".kpi-value")),
      txt(k.querySelector(".kpi-delta")),
      tous(k, ".cu-tag").map(txt),
      tous(k, "a.link").map((a) => [txt(a), tLien(a, analyseId)]),
    ]),
    grilles: [...content.children].map((c) =>
      c.classList.contains(styles.identity)
        ? "section.identity"
        : c.tagName.toLowerCase() + "." + c.classList[c.classList.length - 1],
    ),
    panneaux: tous(content, "section.card.panel").map((s) => ({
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
      codes: tous(s, ".event-code").map((e) => e.className),
      stats: tous(s, "dl.stat-list").map((dl) => [...dl.children].map(txt)),
      histogramme: tous(s, ".bar-group").map((g) => [
        g.querySelector(".bar")!.getAttribute("class"),
        g.querySelector(".bar")!.getAttribute("style")!.replace(/;\s*$/, ""),
        txt(g.querySelector(".bar-label")),
      ]),
      legendes: tous(
        s,
        ".chart-caption:not(#traj-info), .legend-item, p.muted",
      ).map(txt),
      pastilles: tous(s, ".legend-swatch").map((e) => e.className),
      cartes: tous(s, ".court-map:not(#traj-map)").map(carte),
      liens: tous(s, "a.link").map((a) => [
        txt(a),
        tLien(a, analyseId),
        a.getAttribute("title"),
      ]),
    })),
    trajectoire: trajectoire(analyseId),
  };
}

/** Attend la fin des chargements : données du joueur et trajectoire. */
async function attendreRendu() {
  await screen.findByRole("heading", { level: 2, name: "Carte de chaleur" });
  await waitFor(() =>
    expect(document.getElementById("traj-info")).not.toBeEmptyDOMElement(),
  );
}

/** Écarts corrigés par rapport à la maquette, appliqués à la référence. */
function corrigerReference(sport: Sport, joueurId: string, ref: unknown) {
  const c = structuredClone(ref) as ReturnType<typeof extraire>;
  if (sport === "foot") {
    // Distances recalculées sur les tracés de référence avec 68/78 sur l'axe y.
    const metres: Record<string, number> = { J22: 26, J3: 36 };
    if (c.trajectoire.info && joueurId in metres) {
      c.trajectoire.info = c.trajectoire.info.replace(
        /\d+ m parcourus/,
        `${metres[joueurId]} m parcourus`,
      );
    }
  }
  if (sport === "tennis") {
    // corrigé par rapport à la maquette : « avec la balle » au tennis
    const kpi = c.kpis.find((k) => k[0] === "Frappes de balle")!;
    kpi[2] = "interactions avec la balle";
  }
  return c;
}

/**
 * aria-invalid par champ (corrigé par rapport à la maquette, qui le posait
 * sur les deux champs quel que soit le fautif), indexé par l'erreur.
 */
const INVALIDES_CORRIGES: Record<string, [string, string]> = {
  // seul le début est mal formé
  "Format attendu : HH:MM:SS.": ["true", "false"],
  // seule la fin dépasse la durée
  "La fin dépasse la durée analysée (00:42:18).": ["false", "true"],
};

const CAS = Object.entries(reference.sports).flatMap(([sport, joueurs]) =>
  Object.keys(joueurs).map((j) => [sport as Sport, j] as const),
);

describe.each(CAS)("sport %s, joueur %s", (sport, joueurId) => {
  it("affiche les mêmes valeurs que la maquette", async () => {
    const ref = (reference.sports as Record<string, Record<string, unknown>>)[
      sport
    ][joueurId];
    const analyse = await lireAnalyseParDefaut(sport);
    rendre(`/donnees-specifiques?sport=${sport}&joueur=${joueurId}`);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Chargement des données du joueur…",
    );
    await attendreRendu();
    expect(document.title).toBe("Données spécifiques · Kinetix");
    expect(screen.getByLabelText("Sport (démo)")).toHaveValue(sport);
    expect(extraire(analyse.id)).toEqual(corrigerReference(sport, joueurId, ref));
  });
});

it("prend le joueur par défaut si ?joueur= est inconnu", async () => {
  rendre("/donnees-specifiques?sport=volley&joueur=J99");
  await attendreRendu();
  expect(screen.getByLabelText("Joueur")).toHaveValue(reference.inconnu);
});

it("change de joueur et met l'URL à jour", async () => {
  const analyse = await lireAnalyseParDefaut("basket");
  const { router } = rendre("/donnees-specifiques?sport=basket");
  await attendreRendu();
  expect(screen.getByLabelText("Joueur")).toHaveValue("J4");

  fireEvent.change(screen.getByLabelText("Joueur"), {
    target: { value: "J10" },
  });
  await waitFor(() => {
    const p = new URLSearchParams(router.state.location.search);
    expect(p.get("joueur")).toBe("J10");
    expect(p.get("sport")).toBe("basket");
  });
  expect(router.state.historyAction).toBe("REPLACE");
  await screen.findByRole("heading", { level: 2, name: "Enzo Robert" });
  await attendreRendu();
  expect(extraire(analyse.id)).toEqual(reference.sports.basket.J10);
});

it("vérifie l'intervalle de trajectoire comme la maquette", async () => {
  const analyse = await lireAnalyseParDefaut("basket");
  rendre("/donnees-specifiques?sport=basket&joueur=J4");
  await attendreRendu();
  const debut = screen.getByLabelText("Début");
  const fin = screen.getByLabelText("Fin");
  for (const attendu of reference.intervalles) {
    const [d, f] = attendu.saisie;
    fireEvent.change(debut, { target: { value: d } });
    fireEvent.change(fin, { target: { value: f } });
    const { saisie: _saisie, ...reste } = attendu;
    const corrige = attendu.erreur && INVALIDES_CORRIGES[attendu.erreur];
    if (corrige) reste.invalide = corrige;
    await waitFor(() => expect(trajectoire(analyse.id)).toEqual(reste));
    if (attendu.erreur)
      expect(screen.getByRole("alert")).toHaveTextContent(attendu.erreur);
  }
});

it("change de sport : retire ?analyse= et ?joueur=", async () => {
  const { router } = rendre("/donnees-specifiques?analyse=a3&joueur=J10");
  await attendreRendu();
  expect(screen.getByLabelText("Sport (démo)")).toHaveValue("basket");
  expect(screen.getByLabelText("Joueur")).toHaveValue("J10");
  // Extrait réel de l'analyse a3 (12:00 → 31:40).
  expect(document.getElementById("subtitle")).toHaveTextContent(
    "Entraînement – opposition 5c5 sur demi-terrain · 5 nov. 2026 · 00:12:00 → 00:31:40",
  );

  fireEvent.change(screen.getByLabelText("Sport (démo)"), {
    target: { value: "tennis" },
  });
  await waitFor(() => {
    const p = new URLSearchParams(router.state.location.search);
    expect(p.get("sport")).toBe("tennis");
    expect(p.has("analyse")).toBe(false);
    expect(p.has("joueur")).toBe(false);
  });
  await screen.findByRole("heading", { level: 2, name: "Zones de frappe" });
  expect(screen.getByLabelText("Joueur")).toHaveValue("J1");
});

it("affiche une erreur si les statistiques du joueur ne se chargent pas", async () => {
  localStorage.setItem(CLE_SIMULER_ERREUR, "lireStatistiquesJoueur");
  rendre("/donnees-specifiques?sport=foot&joueur=J22");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Impossible de charger les statistiques du joueur.",
  );
  expect(screen.getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  // L'en-tête reste utilisable : sous-titre, sport et joueur.
  expect(document.getElementById("subtitle")).toHaveTextContent(
    reference.sports.foot.J22.sousTitre,
  );
  expect(screen.getByLabelText("Sport (démo)")).toHaveValue("foot");
  expect(screen.getByLabelText("Joueur")).toHaveValue("J22");
});

it("affiche une erreur dans le panneau si la trajectoire ne se charge pas", async () => {
  localStorage.setItem(CLE_SIMULER_ERREUR, "lireTrajectoire");
  rendre("/donnees-specifiques?sport=tennis&joueur=J2");
  const panneau = (
    await screen.findByRole("heading", {
      level: 2,
      name: "Trajectoire sur un intervalle",
    })
  ).closest("section")!;
  expect(await within(panneau).findByRole("alert")).toHaveTextContent(
    "Impossible de charger la trajectoire.",
  );
  // Le reste de la page est affiché.
  expect(
    screen.getByRole("heading", { level: 2, name: "Zones de frappe" }),
  ).toBeInTheDocument();
});

it("affiche une erreur pour une analyse inconnue", async () => {
  rendre("/donnees-specifiques?analyse=inconnue");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Impossible de charger l'analyse.",
  );
  expect(screen.queryByRole("button", { name: "Réessayer" })).toBeNull();
});

it("aria-invalid sur le seul champ fautif de l'intervalle", async () => {
  rendre("/donnees-specifiques?sport=basket&joueur=J4");
  await attendreRendu();
  const debut = screen.getByLabelText("Début");
  const fin = screen.getByLabelText("Fin");
  const etat = () => [
    debut.getAttribute("aria-invalid"),
    fin.getAttribute("aria-invalid"),
  ];
  fireEvent.change(debut, { target: { value: "00:10:00" } });
  fireEvent.change(fin, { target: { value: "00:1:30" } });
  // corrigé par rapport à la maquette : les deux champs étaient marqués
  expect(etat()).toEqual(["false", "true"]);
  fireEvent.change(fin, { target: { value: "00:43:00" } });
  expect(etat()).toEqual(["false", "true"]);
  fireEvent.change(debut, { target: { value: "x" } });
  expect(etat()).toEqual(["true", "false"]);
  fireEvent.change(debut, { target: { value: "00:12:00" } });
  fireEvent.change(fin, { target: { value: "00:11:00" } });
  expect(etat()).toEqual(["true", "true"]);
});

it("n'annonce que le joueur affiché", async () => {
  rendre("/donnees-specifiques?sport=basket&joueur=J4");
  await attendreRendu();
  // corrigé par rapport à la maquette : aria-live sur tout le contenu
  expect(document.getElementById("content")).not.toHaveAttribute("aria-live");
  const regions = document.querySelectorAll("[aria-live]");
  expect(regions).toHaveLength(1);
  expect(regions[0]).toHaveTextContent(/^Données de J4 · /);
  fireEvent.change(screen.getByLabelText("Joueur"), {
    target: { value: "J10" },
  });
  await waitFor(() =>
    expect(regions[0]).toHaveTextContent("Données de J10 · Enzo Robert"),
  );
});
