// Replays every recorded case through A2UI's renderer with the xds catalogs, in Google Chrome:
// what a person meets once the stream is drawn, what follows their steps, the actions the agent
// receives and the values the data model holds.

import type { ActionPayload } from "@a2ui/web_core";
import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, test } from "vitest";
import "@acme/ui/styles.css";
import "../src/styles.css";
import { type Locator, page, userEvent } from "vitest/browser";
import { BASIC_DRAWN, BASIC_ICONS, BASIC_KEPT, CATALOG_DOCUMENTS } from "../src/index.ts";
import {
  CASES,
  type Expected,
  type Processor,
  replay,
  type Step,
  Surfaces,
  type Target,
} from "../src/preview.tsx";

let root: Root | undefined;
afterEach(() => {
  root?.unmount();
  root = undefined;
  document.body.replaceChildren();
});

function draw(processor: Processor) {
  const container = document.body.appendChild(document.createElement("main"));
  root = createRoot(container);
  flushSync(() => root?.render(<Surfaces processor={processor} />));
}

const find = ({ role, name, exact = true }: Target): Locator =>
  page.getByRole(role as Parameters<typeof page.getByRole>[0], { name, exact });

async function meets(expected: Expected) {
  const element = find(expected);
  if (expected.absent) {
    await expect.element(element).not.toBeInTheDocument();
    return;
  }
  await expect.element(element).toBeInTheDocument();
  if (expected.value !== undefined) {
    const value =
      element.element().getAttribute("aria-valuenow") ??
      (element.element() as HTMLInputElement).value;
    expect(value, `${expected.role} ${expected.name}`).toBe(expected.value);
  }
  if (expected.checked !== undefined)
    await (expected.checked
      ? expect.element(element).toBeChecked()
      : expect.element(element).not.toBeChecked());
  if (expected.pressed !== undefined)
    await expect.element(element).toHaveAttribute("aria-pressed", String(expected.pressed));
  if (expected.expanded !== undefined)
    await expect.element(element).toHaveAttribute("aria-expanded", String(expected.expanded));
  if (expected.selected !== undefined)
    await expect.element(element).toHaveAttribute("aria-selected", String(expected.selected));
  if (expected.disabled !== undefined)
    await (expected.disabled
      ? expect.element(element).toBeDisabled()
      : expect.element(element).toBeEnabled());
  if (expected.invalid !== undefined)
    await (expected.invalid
      ? expect.element(element).toHaveAttribute("aria-invalid", "true")
      : expect.element(element).not.toHaveAttribute("aria-invalid", "true"));
}

async function perform(step: Step) {
  if ("click" in step) await find(step.click).click();
  else if ("clickText" in step) await page.getByText(step.clickText, { exact: true }).click();
  else if ("fill" in step) await find(step.fill).fill(step.text);
  else if ("press" in step) await userEvent.keyboard(`{${step.press}}`);
  else if ("see" in step) await meets(step.see);
  else await find(step.hover).hover();
}

/** A value of the surface's data model, by JSON pointer. */
function read(processor: Processor, surfaceId: string, path: string) {
  return processor.model.surfacesMap.get(surfaceId)?.dataModel.get(path);
}

describe("cases", () => {
  for (const entry of CASES) {
    test(entry.name, async () => {
      const actions: ActionPayload[] = [];
      const processor = replay(entry, (action) => {
        actions.push(action);
      });
      draw(processor);
      for (const expected of entry.screen) await meets(expected);
      for (const step of entry.steps) await perform(step);
      for (const expected of entry.after ?? []) await meets(expected);
      await expect
        .poll(() => actions.map(({ name, context }) => ({ name, context })))
        .toEqual(entry.actions.map(({ name, context }) => ({ name, context: context ?? {} })));
      const surfaceId = [...processor.model.surfacesMap.keys()][0] ?? "";
      for (const [path, value] of Object.entries(entry.data ?? {}))
        expect(read(processor, surfaceId, path), path).toEqual(value);
    });
  }
});

/** The components a list of cases draws, by name. */
const drawnBy = (cases: typeof CASES) =>
  new Set(
    cases.flatMap((entry) =>
      entry.messages.flatMap((message) => {
        const update = message.updateComponents as
          | { components?: { component: string }[] }
          | undefined;
        return (update?.components ?? []).map((component) => component.component);
      }),
    ),
  );

test("the cases draw every component of the catalogs a web app registers", () => {
  const drawn = drawnBy(CASES);
  const missing = [CATALOG_DOCUMENTS.core, CATALOG_DOCUMENTS.pointer]
    .flatMap((document) => Object.keys(document.components))
    .filter((component) => !drawn.has(component));
  expect(missing).toEqual([]);
});

test("the cases of the basic catalog draw every component xds draws for it", () => {
  const drawn = drawnBy(CASES.filter((entry) => entry.xdsBasic));
  expect(BASIC_DRAWN.filter((component) => !drawn.has(component))).toEqual([]);
});

test("xds draws every component of the basic catalog but layout and players", () => {
  expect([...BASIC_KEPT].sort()).toEqual(["AudioPlayer", "Column", "List", "Row", "Video"]);
});

test("every icon of the basic catalog has an xds icon", () => {
  const icon = basicCatalog.toJson() as {
    components: { Icon: { properties: { name: { oneOf: { enum?: string[] }[] } } } };
  };
  const names = icon.components.Icon.properties.name.oneOf.flatMap((entry) => entry.enum ?? []);
  expect(names.length).toBeGreaterThan(0);
  expect(Object.keys(BASIC_ICONS).sort()).toEqual([...names].sort());
});
