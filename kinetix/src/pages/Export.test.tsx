/* Exporter les données : comportement comparé à la maquette.
   Export.reference.json a été produit en exécutant
   archive/maquette/pages/export.html dans jsdom, en rejouant les mêmes
   actions (choix d'analyse, cases, format, plage, saisies, export) et en
   relevant l'état du formulaire après chacune avec les mêmes sélecteurs que
   etat() ci-dessous. Pour un export, l'état est relevé juste après le clic
   (« pendant ») puis une fois l'export prêt (« apres »). La date des exports
   créés dépend de l'horloge : elle est remplacée par « <date> ». */

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { rendreAvecFournisseurs } from "../test/rendu";
import { Export } from "./Export";
import styles from "./Export.module.css";
import reference from "./Export.reference.json";

/** Clés de la simulation (voir src/api/client.ts et simulation/exports.ts). */
const CLE_SIMULER_ERREUR = "kinetix.simulerErreur";
const CLE_EXPORTS_CREES = "kinetix.exportsCrees";
/** Au-delà de la durée simulée d'un export (2,4 s). */
const DUREE_EXPORT_MS = 3000;
const NB_EXPORTS_FIXES = 4;

const maintenantReel = Date.now.bind(Date);
let decalage = 0;

beforeEach(() => {
  decalage = 0;
  vi.spyOn(Date, "now").mockImplementation(() => maintenantReel() + decalage);
});

afterEach(() => {
  localStorage.removeItem(CLE_SIMULER_ERREUR);
  sessionStorage.removeItem(CLE_EXPORTS_CREES);
  vi.restoreAllMocks();
});

function rendre(url = "/export?demo=1") {
  return rendreAvecFournisseurs(<Export />, { url, chemin: "/export" });
}

const txt = (el: Element | null) =>
  el ? (el.textContent ?? "").replace(/\s+/g, " ").trim() : null;
const tous = (racine: ParentNode, sel: string) => [
  ...racine.querySelectorAll(sel),
];
const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;

/** Classe de module CSS → nom de classe de la maquette. */
function classe(c: Element): string {
  return c.className === styles["file-cell"] ? "file-cell" : c.className;
}

function etat() {
  const sel = $<HTMLSelectElement>("analysis");
  const champ = (el: HTMLInputElement) => [
    el.value,
    el.disabled,
    el.getAttribute("aria-invalid"),
  ];
  const lignes = tous($("recent"), "tr");
  return {
    analyse: txt(sel.options[sel.selectedIndex]),
    donnees: tous(document, 'input[name="data"]').map((i) => {
      const input = i as HTMLInputElement;
      return [input.value, input.checked, input.disabled];
    }),
    indiceVideo: txt($("video-hint")),
    format: document.querySelector<HTMLInputElement>(
      'input[name="format"]:checked',
    )!.value,
    plage: document.querySelector<HTMLInputElement>(
      'input[name="range"]:checked',
    )!.value,
    plageComplete: txt($("range-all-label")),
    debut: champ($<HTMLInputElement>("range-start")),
    fin: champ($<HTMLInputElement>("range-end")),
    erreur: $("range-error").hidden ? null : txt($("range-error")),
    resume: txt($("summary")),
    bouton: [
      // Pendant la préparation, le bouton est aria-disabled (et non disabled)
      // pour garder le focus : relevé comme désactivé, comme dans la maquette.
      $<HTMLButtonElement>("export-btn").disabled ||
        $("export-btn").getAttribute("aria-disabled") === "true",
      txt($("export-label")),
    ],
    progression: !$("export-progress").hidden,
    termine: $("export-done").hidden ? null : txt($("export-done")),
    recents: lignes.map((tr, r) =>
      [...tr.children].map((c, i) => {
        const chip = c.querySelector(".chip");
        return (
          (c.className ? classe(c) + ":" : "") +
          (i === 4 && r < lignes.length - NB_EXPORTS_FIXES
            ? "<date>"
            : txt(c)) +
          (chip ? "|" + chip.className : "")
        );
      }),
    ),
  };
}

type Etat = ReturnType<typeof etat>;

/**
 * Écarts corrigés par rapport à la maquette, appliqués explicitement aux
 * états de référence : tout le reste doit rester identique.
 */
function corrigerEtats(etats: unknown[]): unknown[] {
  // corrigé par rapport à la maquette : vidéo courte en Mo sous 1 Go (« 0,2 Go »)
  const c = JSON.parse(
    JSON.stringify(etats).replaceAll("0,2 Go", "225,0 Mo"),
  ) as Array<Etat | { pendant: Etat; apres: Etat }>;
  const corriger = (e: Etat) => {
    // corrigé par rapport à la maquette : « Vidéo annotée » décochée hors MP4
    // (elle restait cochée et grisée après un passage par MP4)
    if (e.format !== "mp4")
      for (const d of e.donnees) if (d[0] === "video") d[1] = false;
  };
  for (const e of c) {
    if ("pendant" in e) {
      corriger(e.pendant);
      corriger(e.apres);
    } else corriger(e);
  }
  return c;
}

async function attendreFormulaire() {
  await screen.findByLabelText("Analyse");
  await screen.findByText("interclubs-demi-finale_complet.json");
}

type Action = readonly (string | number)[];

async function jouer(action: Action) {
  const [type, v] = action;
  if (type === "analyse") {
    const sel = $<HTMLSelectElement>("analysis");
    fireEvent.change(sel, { target: { value: sel.options[Number(v)].value } });
  } else if (type === "format" || type === "plage" || type === "donnee") {
    const nom =
      type === "format" ? "format" : type === "plage" ? "range" : "data";
    fireEvent.click(
      document.querySelector(`input[name="${nom}"][value="${String(v)}"]`)!,
    );
  } else if (type === "debut" || type === "fin") {
    fireEvent.change($(type === "debut" ? "range-start" : "range-end"), {
      target: { value: String(v) },
    });
  } else if (type === "exporter") {
    fireEvent.click($("export-btn"));
    const pendant = etat();
    // Avance l'horloge de la simulation au-delà de la durée de l'export.
    decalage += DUREE_EXPORT_MS;
    await waitFor(() => expect($("export-done")).toBeVisible(), {
      timeout: 4000,
    });
    // La ligne de l'export apparaît dans le tableau une fois prêt.
    await waitFor(() => {
      const nom = txt($("export-done"))!.replace(
        /^Export prêt : (\S+).*$/,
        "$1",
      );
      expect(txt($("recent").querySelector("td"))).toBe(nom);
    });
    return { pendant, apres: etat() };
  }
  return etat();
}

describe("formulaire comparé à la maquette", () => {
  it("liste des analyses et titre de l'onglet", async () => {
    rendre();
    await attendreFormulaire();
    expect(document.title).toBe("Exporter les données · Kinetix");
    expect(tous($("analysis"), "option").map(txt)).toEqual(reference.options);
  });

  for (const scenario of reference.scenarios) {
    it(
      scenario.nom,
      async () => {
        rendre();
        await attendreFormulaire();
        const etats: unknown[] = [etat()];
        for (const action of scenario.actions) etats.push(await jouer(action));
        expect(etats).toEqual(corrigerEtats(scenario.etats));
      },
      30_000,
    );
  }
});

describe("écarts volontaires", () => {
  it("?analyse= présélectionne l'analyse ; le choix est écrit dans l'URL", async () => {
    const { router } = rendre("/export?demo=1&analyse=a4");
    await attendreFormulaire();
    const sel = $<HTMLSelectElement>("analysis");
    expect(txt(sel.options[sel.selectedIndex])).toBe(
      "N3 féminine – Villeurbanne vs Chambéry · Volley · 1 nov. 2026",
    );
    expect(txt($("range-all-label"))).toBe("(00:00:00 → 01:48:05)");

    fireEvent.change(sel, { target: { value: "a7" } });
    await waitFor(() =>
      expect(router.state.location.search).toBe("?demo=1&analyse=a7"),
    );
    expect(router.state.historyAction).toBe("REPLACE");
    expect(txt($("summary"))).toBe("2 éléments · CSV · 00:00:00 → 00:24:10");
  });

  it("analyse inconnue : état d'erreur", async () => {
    rendre("/export?demo=1&analyse=zzz");
    expect(
      await screen.findByText("Impossible de charger l'analyse."),
    ).toBeInTheDocument();
    expect(screen.getByText("Analyse introuvable.")).toBeInTheDocument();
  });

  it("seuil Ko / Mo : la taille arrondie par l'API passe en Mo (maquette : « 1000 Ko »)", async () => {
    rendre();
    await attendreFormulaire();
    for (const a of [
      ["donnee", "positions"],
      ["donnee", "trajectoires"],
      ["donnee", "stats-generales"],
      ["donnee", "stats-joueurs"],
      ["plage", "custom"],
      ["fin", "00:28:34"],
    ])
      await jouer(a);
    const r = (await jouer(["exporter"])) as { apres: { termine: string } };
    expect(r.apres.termine).toContain(
      "finale-u17-villeurbanne-sud-vs-lyon_stats-generales-stats-joueurs.zip (1,0 Mo)",
    );
  });

  it("échec de la création : message dans le formulaire, saisie conservée", async () => {
    localStorage.setItem(CLE_SIMULER_ERREUR, "creerExport");
    rendre();
    await attendreFormulaire();
    fireEvent.click(document.querySelector('input[value="json"]')!);
    fireEvent.click(document.querySelector('input[value="stats-joueurs"]')!);
    fireEvent.click($("export-btn"));
    await waitFor(() => expect($("export-error")).toBeVisible());
    expect(txt($("export-error"))).toBe(
      "Impossible de lancer l'export. Erreur simulée : le service d'analyse ne répond pas.",
    );
    expect($("export-progress")).not.toBeVisible();
    expect($("export-done")).not.toBeVisible();
    expect(txt($("summary"))).toBe("3 éléments · JSON · 00:00:00 → 00:42:18");
    expect($("export-btn")).toBeEnabled();
    expect(txt($("export-label"))).toBe("Exporter");

    // Nouvel essai réussi : le message d'erreur disparaît.
    localStorage.removeItem(CLE_SIMULER_ERREUR);
    fireEvent.click($("export-btn"));
    await waitFor(() => expect($("export-error")).not.toBeVisible());
    decalage += DUREE_EXPORT_MS;
    await waitFor(() => expect($("export-done")).toBeVisible(), {
      timeout: 4000,
    });
    expect(txt($("export-done"))).toContain(
      "finale-u17-villeurbanne-sud-vs-lyon_complet.json",
    );
  });

  it("échec du suivi : message à la place de la progression, avec relance", async () => {
    localStorage.setItem(CLE_SIMULER_ERREUR, "lireExport");
    rendre();
    await attendreFormulaire();
    fireEvent.click($("export-btn"));
    await waitFor(() => expect($("export-error")).toBeVisible(), {
      timeout: 4000,
    });
    expect(txt($("export-error"))).toBe(
      "Impossible de suivre la préparation de l'export. Erreur simulée : le service d'analyse ne répond pas.",
    );
    expect($("export-progress")).not.toBeVisible();
    expect(txt($("export-label"))).toBe("Exporter");

    localStorage.removeItem(CLE_SIMULER_ERREUR);
    decalage += DUREE_EXPORT_MS;
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    await waitFor(() => expect($("export-done")).toBeVisible(), {
      timeout: 4000,
    });
    expect($("export-error")).not.toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Réessayer" }),
    ).not.toBeInTheDocument();
  });

  it("échec de la liste des exports : erreur dans le panneau, formulaire disponible", async () => {
    localStorage.setItem(CLE_SIMULER_ERREUR, "listerExports");
    rendre();
    const panneau = (
      await screen.findByRole("heading", { name: "Exports récents" })
    ).closest("section")!;
    expect(
      await within(panneau).findByText(
        "Impossible de charger les exports récents.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Analyse")).toBeInTheDocument();
    expect($("export-btn")).toBeEnabled();
  });
});

describe("corrections par rapport à la maquette", () => {
  it("préparation : formulaire figé, focus gardé puis placé sur le message de fin", async () => {
    rendre();
    await attendreFormulaire();
    const bouton = $<HTMLButtonElement>("export-btn");
    bouton.focus();
    fireEvent.click(bouton);

    // corrigé : le bouton restait désactivé et perdait le focus
    expect(bouton).toHaveFocus();
    expect(bouton).toHaveAttribute("aria-disabled", "true");
    expect(txt($("export-label"))).toBe("Préparation…");
    // corrigé : formulaire modifiable pendant la préparation
    await waitFor(() => expect($("export-progress")).toBeVisible());
    for (const f of document.querySelectorAll("#export-form fieldset"))
      expect(f).toBeDisabled();
    expect($("analysis")).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: /^Positions/ })).toBeDisabled();
    // Un second clic pendant la préparation ne relance rien.
    fireEvent.click(bouton);

    // corrigé : barre sans role ni valeurs
    const barre = screen.getByRole("progressbar", {
      name: "Préparation de l'export",
    });
    expect(barre).toHaveAttribute("aria-valuemin", "0");
    expect(barre).toHaveAttribute("aria-valuemax", "100");
    expect(barre).toHaveAttribute("aria-valuenow");

    decalage += DUREE_EXPORT_MS;
    await waitFor(() => expect($("export-done")).toBeVisible(), {
      timeout: 4000,
    });
    // corrigé : focus non replacé à la fin
    await waitFor(() => expect($("export-done")).toHaveFocus());
    for (const f of document.querySelectorAll("#export-form fieldset"))
      expect(f).toBeEnabled();
    expect(bouton).not.toHaveAttribute("aria-disabled");
  });

  it("n'annonce que la progression par paliers et le résultat", async () => {
    rendre();
    await attendreFormulaire();
    // corrigé : tout le bloc était en aria-live (résumé relu à chaque frappe)
    expect($("summary").closest("[aria-live]")).toBeNull();
    const regions = [...document.querySelectorAll("#export-form [aria-live]")];
    expect(regions).toHaveLength(1);
    expect(regions[0]).toBeEmptyDOMElement();
    fireEvent.click($("export-btn"));
    await waitFor(() =>
      expect(regions[0]).toHaveTextContent(
        /^Préparation de l'export : (0|25|50|75) %$/,
      ),
    );
    expect($("export-error")).toHaveAttribute("role", "alert");
  });

  it("vidéo annotée décochée en quittant le format MP4", async () => {
    rendre();
    await attendreFormulaire();
    const video = screen.getByRole("checkbox", { name: /^Vidéo annotée/ });
    fireEvent.click(document.querySelector('input[value="mp4"]')!);
    expect(video).toBeChecked();
    fireEvent.click(document.querySelector('input[value="csv"]')!);
    // corrigé : restait cochée et grisée
    expect(video).not.toBeChecked();
    expect(video).toBeDisabled();
  });

  it("« Toute l'analyse » : plage séparée du libellé dans le nom lu", async () => {
    rendre();
    await attendreFormulaire();
    expect(
      screen.getByRole("radio", {
        name: "Toute l'analyse (00:00:00 → 00:42:18)",
      }),
    ).toBeChecked();
  });
});
