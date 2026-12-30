import { createRef } from "react";
import { screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { Joueur, SegmentTracking } from "../../api/types";
import { rendreAvecFournisseurs } from "../../test/rendu";
import { ListeJoueurs } from "./ListeJoueurs";
import { SceneTracking, type SceneTrackingPoignee } from "./SceneTracking";

const joueur: Joueur = {
  id: "J1",
  numero: null,
  nom: "Joueur 1",
  poste: "Gardien",
  equipe: "a",
  confiance: 75,
};

it("affiche un tiret pour le maillot inconnu, y compris dans le nom accessible", () => {
  rendreAvecFournisseurs(
    <ListeJoueurs
      equipes={{
        a: { nom: "Domicile", court: "DOM" },
        b: { nom: "Extérieur", court: "EXT" },
      }}
      joueurs={[joueur]}
      selection={null}
      onChoisir={vi.fn()}
      onToutAfficher={vi.fn()}
    />,
  );
  expect(
    screen.getByRole("button", { name: /Gardien · n°–/ }),
  ).toHaveTextContent("Gardien · n°–");
});

it("masque les objets absents dans les deux vues et reprend sans relier les traînées", () => {
  const ref = createRef<SceneTrackingPoignee>();
  const { container } = rendreAvecFournisseurs(
    <SceneTracking
      ref={ref}
      joueurs={[joueur]}
      sport="foot"
      mode="simple"
      selection="J1"
      tableau=""
      message={null}
    />,
  );
  const segment: SegmentTracking = {
    analyseId: "test",
    debut: 0,
    fin: 0.3,
    frequence: 10,
    joueurs: ["J1"],
    images: [
      { t: 0, joueurs: [[8, 6, 0]], ballon: [8, 6, 0] },
      { t: 0.1, joueurs: [null], ballon: null },
      { t: 0.2, joueurs: [[80, 45, 0]], ballon: [80, 45, 0] },
      { t: 0.3, joueurs: [[81, 46, 0]], ballon: null },
    ],
  };
  const element = (cle: string) =>
    container.querySelector(`[data-cle="${cle}"]`);
  const cles = [
    "sil-J1",
    "cadre-J1",
    "repere-J1",
    "trainee-J1",
    "ballon-video",
    "ballon-dessus",
    "anneau-ballon",
    "trainee-ballon-video",
    "trainee-ballon-dessus",
  ];
  for (const t of [0, 0.1, 0.2]) {
    expect(ref.current?.dessiner([segment], t)).toBe(true);
    for (const cle of cles) {
      if (t === 0.1) expect(element(cle)).toHaveAttribute("display", "none");
      else expect(element(cle)).not.toHaveAttribute("display", "none");
    }
  }
  for (const cle of ["trainee-J1", "trainee-ballon-dessus"]) {
    expect(element(cle)).toHaveAttribute("points", "80.00,45.00");
  }
  ref.current?.dessiner([segment], 0.3);
  expect(element("point-J1")).toHaveAttribute("cx", "81.00");
  expect(element("ballon-dessus")).toHaveAttribute("display", "none");
});
