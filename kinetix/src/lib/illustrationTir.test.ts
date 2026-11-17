import { describe, expect, it } from "vitest";
import { ease, poseTir, quad, seg } from "./illustrationTir";

describe("outils d'interpolation", () => {
  it("seg borne entre 0 et 1, ease lisse les extrémités", () => {
    expect(seg(0.1, 0.2, 0.4)).toBe(0);
    expect(seg(0.3, 0.2, 0.4)).toBeCloseTo(0.5);
    expect(seg(0.9, 0.2, 0.4)).toBe(1);
    expect(ease(0)).toBe(0);
    expect(ease(0.5)).toBe(0.5);
    expect(ease(1)).toBe(1);
  });

  it("quad passe par les extrémités", () => {
    expect(quad([86, 46], [175, -40], [264, 58], 0)).toEqual([86, 46]);
    expect(quad([86, 46], [175, -40], [264, 58], 1)).toEqual([264, 58]);
  });
});

describe("poseTir", () => {
  it("t = 0 : pose de départ, identique au SVG initial de la maquette", () => {
    const p = poseTir(0);
    expect(p.teteCy).toBe("80.0");
    expect([p.torseY1, p.torseY2]).toEqual(["92.0", "128.0"]);
    expect(p.jambeGauche).toBe("70.0,128.0 62.0,155.0 60.0,182.0");
    expect(p.jambeDroite).toBe("70.0,128.0 80.0,155.0 82.0,182.0");
    expect(p.brasAvant).toBe("70.0,98.0 82.0,118.0 88.0,106.0");
    expect(p.ballon).toBe("translate(94.0 100.0) rotate(0)");
    expect(p.marque).toBe(false);
  });

  it("le ballon suit l'arc, puis tombe dans le panier qui s'allume", () => {
    expect(poseTir(0.62 - 1e-9).ballon).toMatch(/^translate\(264\.0 58\.0\)/);
    const panier = poseTir(0.66);
    expect(panier.marque).toBe(true);
    expect(panier.ballon).toMatch(/^translate\(264\.0 /);
    expect(poseTir(0.74).marque).toBe(false);
  });

  it("t = 0,3 (mouvement réduit) : bras levés, ballon lâché", () => {
    const p = poseTir(0.3);
    expect(p.brasAvant.endsWith("82.0,56.0")).toBe(true);
    expect(p.marque).toBe(false);
  });

  it("fin de cycle : le ballon revient dans les mains", () => {
    expect(poseTir(1 - 1e-12).ballon).toBe(
      "translate(94.0 100.0) rotate(-360)",
    );
  });
});
