// Which rows React draws again, which the checks that every web library shares cannot see: a row
// drawn again as it was changes nothing on the page. React gives an element the props it was last
// drawn with, so an element that keeps the same ones was not drawn again.

import { SCREENS } from "@acme/ui-core/test/scenarios";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import "../src/styles/index.css";
import { Preview } from "../src/preview.tsx";

let root: Root | undefined;

afterEach(() => {
  root?.unmount();
  root = undefined;
  document.body.replaceChildren();
});

const drawnWith = (element: Element): unknown => {
  const key = Object.keys(element).find((name) => name.startsWith("__reactProps$"));
  if (key === undefined) throw new Error("React keeps no props on its elements");
  return (element as unknown as Record<string, unknown>)[key];
};

test("a hover over a range calendar draws only the days it changes", async () => {
  root = createRoot(document.body.appendChild(document.createElement("main")));
  flushSync(() => root?.render(<Preview screen={SCREENS["date-range-picker"]} />));
  await page.getByRole("button", { name: "Stay", exact: false }).click();
  const day = (name: string) =>
    page.getByRole("dialog").getByRole("button", { name, exact: false });
  await day("March 20, 2026").click();
  await userEvent.hover(day("March 23, 2026"));
  const cell = (name: string) => page.getByRole("gridcell", { name, exact: false });
  await expect.element(cell("March 23, 2026")).toHaveAttribute("aria-selected", "true");
  const cells = [...document.querySelectorAll('[role="gridcell"]')];
  const before = cells.map(drawnWith);
  await userEvent.hover(day("March 24, 2026"));
  await expect.element(cell("March 24, 2026")).toHaveAttribute("aria-selected", "true");
  const drawn = cells.filter((element, index) => drawnWith(element) !== before[index]);
  expect(drawn.map((element) => element.textContent)).toEqual(["23", "24"]);
});
