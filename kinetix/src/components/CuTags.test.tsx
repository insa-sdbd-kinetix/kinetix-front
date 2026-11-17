import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { CuTags } from "./CuTags";

it("rend les étiquettes avec priorité et titre", () => {
  const { container } = render(<CuTags ids={["CU-B08 P1", "CU-C04"]} />);
  expect(container.querySelector(".cu-tags")).not.toBeNull();
  const p1 = screen.getByText("CU-B08 · P1");
  expect(p1).toHaveAttribute("data-prio", "P1");
  expect(p1).toHaveAttribute("title", "Cas d'utilisation CU-B08, priorité P1");
  const sans = screen.getByText("CU-C04");
  expect(sans).not.toHaveAttribute("data-prio");
  expect(sans).toHaveAttribute("title", "Cas d'utilisation CU-C04");
});
