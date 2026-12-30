// Which rows Vue draws again, which the checks that every web library shares cannot see: a row
// drawn again as it was changes nothing on the page. In development Vue gives an element the node
// it was last drawn from, so an element that keeps the same one was not drawn again.

import { type Scenario, SCREENS } from "@acme/ui-core/test/scenarios";
import { afterEach, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { type App, createApp, h, isVNode } from "vue";
import { Preview } from "../src/preview.ts";
import "../src/styles/index.css";

let app: App | undefined;

afterEach(() => {
  app?.unmount();
  app = undefined;
  document.body.replaceChildren();
});

function mount(scenario: Scenario) {
  app = createApp({ render: () => h(Preview, { screen: SCREENS[scenario] }) });
  app.mount(document.body.appendChild(document.createElement("main")));
}

const drawnFrom = (element: Element): unknown => {
  const node = "__vnode" in element ? element.__vnode : undefined;
  if (!isVNode(node)) throw new Error("Vue keeps no node on its elements");
  // Where a component's rows are its own root, Vue leaves each the node of the row's component,
  // which is a new one whether the row was drawn or not. That one knows what it last drew.
  return node.component?.subTree ?? node;
};

/** The words of the elements of `selector` that are drawn again while `act` runs. */
async function drawnBy(selector: string, act: () => Promise<void>) {
  const elements = [...document.querySelectorAll(selector)];
  const before = elements.map(drawnFrom);
  await act();
  return elements
    .filter((element, index) => drawnFrom(element) !== before[index])
    .map((element) => element.textContent?.trim());
}

test("a hover over a range calendar draws only the days it changes", async () => {
  mount("date-range-picker");
  await page.getByRole("button", { name: "Stay", exact: false }).click();
  const day = (name: string) =>
    page.getByRole("dialog").getByRole("button", { name, exact: false });
  const cell = (name: string) => page.getByRole("gridcell", { name, exact: false });
  await day("March 20, 2026").click();
  await userEvent.hover(day("March 23, 2026"));
  await expect.element(cell("March 23, 2026")).toHaveAttribute("aria-selected", "true");
  const drawn = await drawnBy('[role="gridcell"]', async () => {
    await userEvent.hover(day("March 24, 2026"));
    await expect.element(cell("March 24, 2026")).toHaveAttribute("aria-selected", "true");
  });
  expect(drawn).toEqual(["23", "24"]);
});

test("a step of a menu's highlight draws the two items it moves between", async () => {
  mount("menu");
  await page.getByRole("button", { name: "Actions" }).click();
  const item = (name: string) => page.getByRole("menuitem", { name });
  await expect.element(item("Rename")).toBeVisible();
  await userEvent.keyboard("{Home}");
  await expect.element(item("Rename")).toHaveAttribute("data-highlighted");
  const drawn = await drawnBy('[role="menuitem"]', async () => {
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(item("Duplicate")).toHaveAttribute("data-highlighted");
  });
  expect(drawn).toEqual(["Rename", "Duplicate"]);
});
