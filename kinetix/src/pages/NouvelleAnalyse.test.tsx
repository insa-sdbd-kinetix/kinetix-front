import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { rendreAvecFournisseurs } from "../test/rendu";
import { NouvelleAnalyse } from "./NouvelleAnalyse";

/** Clés de la simulation (voir src/api/client.ts et simulation/catalogue.ts). */
const CLE_SIMULER_ERREUR = "kinetix.simulerErreur";
const CLE_ANALYSES_CREEES = "kinetix.analysesCreees";
/** Durée d'une étape simulée. */
const ETAPE_MS = 2200;

/* jsdom ne fournit pas URL.createObjectURL : les tests d'import la remplacent. */
const { createObjectURL, revokeObjectURL } = URL;

afterEach(() => {
  Object.assign(URL, { createObjectURL, revokeObjectURL });
  localStorage.removeItem(CLE_SIMULER_ERREUR);
  localStorage.removeItem(CLE_ANALYSES_CREEES);
  vi.restoreAllMocks();
});

function rendre() {
  return rendreAvecFournisseurs(<NouvelleAnalyse />, {
    url: "/nouvelle-analyse",
    chemin: "/nouvelle-analyse",
  });
}

function etapeCourante(): string | null {
  const li = document.querySelector('li[aria-current="step"]');
  return li?.getAttribute("data-step") ?? null;
}

function bouton(nom: string) {
  return screen.getByRole("button", { name: nom });
}

it("parcours avec la vidéo de démonstration jusqu'au lien vers le tracking", async () => {
  rendre();
  expect(document.title).toBe("Nouvelle analyse · Kinetix");
  expect(etapeCourante()).toBe("import");
  expect(
    screen.getByRole("heading", { name: "Importer une vidéo de match" }),
  ).toBeVisible();

  fireEvent.click(bouton("Utiliser une vidéo de démonstration"));

  // Configuration préremplie d'après le nom du fichier.
  expect(etapeCourante()).toBe("config");
  const titreConfig = screen.getByRole("heading", {
    name: "Configurer l'analyse",
  });
  expect(titreConfig).toHaveFocus();
  expect(screen.getByText("match_u17_vs_lyon.mp4")).toBeVisible();
  expect(
    screen.getByText(
      "MP4 · 1920 × 1080 · 25 i/s · 1,8 Go · vidéo de démonstration",
    ),
  ).toBeVisible();
  expect(screen.getByLabelText(/Titre de l'analyse/)).toHaveValue(
    "Match U17 vs lyon",
  );
  expect(screen.getByLabelText("Sport détecté")).toHaveValue("basket");
  expect(screen.getByText("Détecté automatiquement")).toBeVisible();
  expect(document.getElementById("total-duration")).toHaveTextContent(
    "00:42:18",
  );
  expect(screen.getByLabelText("Début")).toHaveValue("00:00:00");
  expect(screen.getByLabelText("Fin")).toHaveValue("00:42:18");
  expect(document.getElementById("extract-duration")).toHaveTextContent(
    "00:42:18",
  );
  expect(document.querySelector('li[data-step="import"]')?.className).toMatch(
    /is-done/,
  );

  // Saisie de l'extrait et du sport.
  fireEvent.change(screen.getByLabelText("Début"), {
    target: { value: "00:10:00" },
  });
  fireEvent.change(screen.getByLabelText("Fin"), {
    target: { value: "00:30:00" },
  });
  expect(document.getElementById("extract-duration")).toHaveTextContent(
    "00:20:00",
  );
  fireEvent.change(screen.getByLabelText("Sport détecté"), {
    target: { value: "volley" },
  });
  expect(screen.getByText("Modifié manuellement")).toBeVisible();

  const debutCreation = Date.now();
  fireEvent.click(bouton("Lancer l'analyse"));

  // Progression suivie par l'API.
  const titreProgression = await screen.findByRole("heading", {
    name: "Analyse en cours",
  });
  expect(etapeCourante()).toBe("progress");
  expect(titreProgression).toHaveFocus();
  expect(
    screen.getByText(
      "match_u17_vs_lyon.mp4 · extrait 00:10:00 → 00:30:00 · Volley",
    ),
  ).toBeVisible();
  expect(
    await screen.findByText("Préparation de la vidéo…"),
  ).toBeInTheDocument();
  expect(screen.getByText("Étape 1 / 10")).toBeInTheDocument();
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");

  // Trois étapes et demie plus tard (horloge de la simulation avancée) : la
  // demi-étape couvre le délai entre debutCreation et la création simulée,
  // qui dépasse 100 ms quand toute la suite tourne en parallèle.
  vi.spyOn(Date, "now").mockReturnValue(
    debutCreation + 3 * ETAPE_MS + ETAPE_MS / 2,
  );
  expect(
    await screen.findByText("Identification des équipes…", undefined, {
      timeout: 2000,
    }),
  ).toBeInTheDocument();
  expect(screen.getByText("Étape 4 / 10")).toBeInTheDocument();
  expect(screen.getByText("30 %")).toBeInTheDocument();
  expect(screen.getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "30",
  );

  // Analyse terminée.
  vi.spyOn(Date, "now").mockReturnValue(debutCreation + 11 * ETAPE_MS);
  expect(
    await screen.findByRole(
      "heading",
      { name: "Analyse terminée" },
      { timeout: 2000 },
    ),
  ).toBeInTheDocument();
  expect(screen.getByText("Étape 10 / 10")).toBeInTheDocument();
  expect(screen.getByText("100 %")).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent(
    "« Match U17 vs lyon » est prête : joueurs et ballon suivis sur 00:20:00 de vidéo.",
  );
  const lien = screen.getByRole("link", { name: "Voir le tracking" });
  expect(lien).toHaveAttribute("href", "/tracking?demo=1&analyse=a9");
  await waitFor(() => expect(lien).toHaveFocus());
});

it("valide le titre et l'extrait avec les messages de la maquette", () => {
  rendre();
  fireEvent.click(bouton("Utiliser une vidéo de démonstration"));
  const lancer = bouton("Lancer l'analyse");
  expect(lancer).toBeEnabled();

  const titre = screen.getByLabelText(/Titre de l'analyse/);
  fireEvent.change(titre, { target: { value: "  " } });
  expect(
    screen.getByText("Le titre de l'analyse est obligatoire."),
  ).toBeVisible();
  expect(titre).toHaveAttribute("aria-invalid", "true");
  expect(lancer).toBeDisabled();
  fireEvent.change(titre, { target: { value: "Finale" } });
  expect(
    screen.getByText("Le titre de l'analyse est obligatoire."),
  ).not.toBeVisible();
  expect(lancer).toBeEnabled();

  const fin = screen.getByLabelText("Fin");
  fireEvent.change(fin, { target: { value: "00:50:00" } });
  expect(screen.getByRole("alert")).toHaveTextContent(
    "La fin ne peut pas dépasser la durée de la vidéo (00:42:18).",
  );
  expect(fin).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByLabelText("Début")).toHaveAttribute(
    "aria-invalid",
    "false",
  );
  expect(document.getElementById("extract-duration")).toHaveTextContent(
    "--:--:--",
  );
  expect(lancer).toBeDisabled();

  // Titre modifié à la main : conservé au changement de vidéo ; le sport,
  // lui, est de nouveau détecté.
  Object.assign(URL, {
    createObjectURL: vi.fn(() => "blob:autre"),
    revokeObjectURL: vi.fn(),
  });
  const champ = document.getElementById("file-input") as HTMLInputElement;
  fireEvent.change(champ, {
    target: { files: [new File(["x"], "tennis_atp.mov", { type: "" })] },
  });
  expect(titre).toHaveValue("Finale");
  expect(screen.getByLabelText("Sport détecté")).toHaveValue("tennis");
});

it("refuse un fichier qui n'est pas une vidéo", () => {
  rendre();
  const champ = document.getElementById("file-input") as HTMLInputElement;
  const pdf = new File(["x"], "compte-rendu.pdf", { type: "application/pdf" });
  fireEvent.change(champ, { target: { files: [pdf] } });
  expect(screen.getByRole("alert")).toHaveTextContent(
    "« compte-rendu.pdf » n'est pas une vidéo. Formats acceptés : MP4, MOV, MKV, AVI, WebM.",
  );
  expect(etapeCourante()).toBe("import");
});

it("importe une vidéo : aperçu, lecture des métadonnées, URL libérée", () => {
  const creer = vi.fn(() => "blob:apercu");
  const liberer = vi.fn();
  Object.assign(URL, { createObjectURL: creer, revokeObjectURL: liberer });

  const { unmount } = rendre();
  const champ = document.getElementById("file-input") as HTMLInputElement;
  const video = new File([new Uint8Array(10)], "R1_FC_Croix-Rousse.mp4", {
    type: "video/mp4",
  });
  fireEvent.change(champ, { target: { files: [video] } });

  expect(etapeCourante()).toBe("config");
  expect(screen.getByLabelText(/Titre de l'analyse/)).toHaveValue(
    "R1 FC Croix Rousse",
  );
  expect(screen.getByLabelText("Sport détecté")).toHaveValue("foot");
  expect(
    screen.getByText("MP4 · 1 Mo · lecture des métadonnées…"),
  ).toBeVisible();
  expect(document.getElementById("total-duration")).toHaveTextContent(
    "Lecture…",
  );
  expect(bouton("Lancer l'analyse")).toBeDisabled();

  const lecteur = screen.getByLabelText("Aperçu de R1_FC_Croix-Rousse.mp4");
  Object.defineProperty(lecteur, "duration", { value: 125.4 });
  Object.defineProperty(lecteur, "videoWidth", { value: 1280 });
  Object.defineProperty(lecteur, "videoHeight", { value: 720 });
  fireEvent(lecteur, new Event("loadedmetadata"));

  expect(screen.getByText("MP4 · 1 Mo · 1280 × 720")).toBeVisible();
  expect(document.getElementById("total-duration")).toHaveTextContent(
    "00:02:05",
  );
  expect(screen.getByLabelText("Fin")).toHaveValue("00:02:05");
  expect(bouton("Lancer l'analyse")).toBeEnabled();

  unmount();
  expect(liberer).toHaveBeenCalledWith("blob:apercu");
});

it("échec de la création : message dans la configuration, saisie conservée, relance", async () => {
  localStorage.setItem(CLE_SIMULER_ERREUR, "creerAnalyse");
  rendre();
  fireEvent.click(bouton("Utiliser une vidéo de démonstration"));
  fireEvent.change(screen.getByLabelText(/Titre de l'analyse/), {
    target: { value: "Finale U17" },
  });
  fireEvent.click(bouton("Lancer l'analyse"));

  const alerte = await screen.findByText(/Impossible de lancer l'analyse\./);
  expect(alerte).toHaveTextContent(
    "Erreur simulée : le service d'analyse ne répond pas.",
  );
  expect(etapeCourante()).toBe("config");
  expect(screen.getByLabelText(/Titre de l'analyse/)).toHaveValue("Finale U17");

  localStorage.removeItem(CLE_SIMULER_ERREUR);
  fireEvent.click(bouton("Lancer l'analyse"));
  expect(
    await screen.findByRole("heading", { name: "Analyse en cours" }),
  ).toBeInTheDocument();
  expect(screen.queryByText(/Impossible de lancer l'analyse/)).toBeNull();
});

it("échec du suivi : message dans l'étape de progression", async () => {
  localStorage.setItem(CLE_SIMULER_ERREUR, "lireProgression");
  rendre();
  fireEvent.click(bouton("Utiliser une vidéo de démonstration"));
  fireEvent.click(bouton("Lancer l'analyse"));

  expect(
    await screen.findByText(
      "Impossible de suivre la progression de l'analyse.",
    ),
  ).toBeInTheDocument();
  expect(etapeCourante()).toBe("progress");
  expect(bouton("Réessayer")).toBeEnabled();
});

it("fichier refusé depuis « Changer de vidéo » : erreur affichée dans la configuration", () => {
  rendre();
  fireEvent.click(bouton("Utiliser une vidéo de démonstration"));
  const champ = document.getElementById("file-input") as HTMLInputElement;
  fireEvent.change(champ, {
    target: { files: [new File(["x"], "notes.txt", { type: "text/plain" })] },
  });
  // corrigé par rapport à la maquette : l'erreur était écrite dans l'étape d'import masquée
  expect(etapeCourante()).toBe("config");
  const alerte = screen.getByRole("alert");
  expect(alerte).toBeVisible();
  expect(alerte).toHaveTextContent("« notes.txt » n'est pas une vidéo.");
  expect(alerte.closest("section")).toHaveAttribute("id", "step-config");
});

it("la vidéo de démonstration efface une erreur d'import précédente", () => {
  rendre();
  const champ = document.getElementById("file-input") as HTMLInputElement;
  fireEvent.change(champ, {
    target: { files: [new File(["x"], "notes.txt", { type: "text/plain" })] },
  });
  expect(screen.getByRole("alert")).toBeVisible();
  fireEvent.click(bouton("Utiliser une vidéo de démonstration"));
  // corrigé par rapport à la maquette : l'erreur restait affichée
  expect(screen.queryByRole("alert")).toBeNull();
});

it("seul le bouton ouvre le sélecteur de fichier, une seule fois", () => {
  rendre();
  const champ = document.getElementById("file-input") as HTMLInputElement;
  const clic = vi.spyOn(champ, "click").mockImplementation(() => {});
  // corrigé par rapport à la maquette : la zone n'est plus cliquable et le clic ne se propage plus
  fireEvent.click(document.getElementById("dropzone") as HTMLElement);
  expect(clic).not.toHaveBeenCalled();
  fireEvent.click(bouton("Choisir une vidéo"));
  expect(clic).toHaveBeenCalledTimes(1);
});

it("pendant l'envoi, le bouton de lancement indique l'envoi en cours", async () => {
  rendre();
  fireEvent.click(bouton("Utiliser une vidéo de démonstration"));
  fireEvent.click(bouton("Lancer l'analyse"));
  const envoi = bouton("Envoi en cours…");
  expect(envoi).toBeDisabled();
  expect(envoi).toHaveAttribute("aria-busy", "true");
  expect(
    await screen.findByRole("heading", { name: "Analyse en cours" }),
  ).toBeInTheDocument();
});
