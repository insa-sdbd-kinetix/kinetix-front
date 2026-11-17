import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { Terrain } from "./Terrain";
import { estSport } from "../lib/sports";

it("rend le terrain avec joueurs et ballon", () => {
  const { container } = render(<Terrain sport="foot" className="x" />);
  const svg = container.querySelector("svg")!;
  expect(svg).toHaveAttribute("viewBox", "0 0 160 90");
  expect(svg).toHaveClass("x");
  expect(container.querySelectorAll(".dot-a")).toHaveLength(6);
  expect(container.querySelectorAll(".dot-b")).toHaveLength(6);
  expect(container.querySelectorAll(".dot-ball")).toHaveLength(1);
});

it("sans joueurs", () => {
  const { container } = render(<Terrain sport="tennis" players={false} />);
  expect(container.querySelector(".dot-a")).toBeNull();
  expect(container.querySelector(".court-net")).not.toBeNull();
});

it("sport inconnu : basket, et seed décale les points", () => {
  const a = render(<Terrain sport="curling" />).container;
  expect(a.querySelectorAll(".court-hoop")).toHaveLength(2);
  expect(a.querySelector(".dot-a")).toHaveAttribute("cx", "40.0");
  const b = render(<Terrain sport="basket" seed={3} />).container;
  expect(b.querySelector(".dot-a")).not.toHaveAttribute("cx", "40.0");
});

it("garde estSport", () => {
  expect(estSport("volley")).toBe(true);
  expect(estSport("toString")).toBe(false);
});
