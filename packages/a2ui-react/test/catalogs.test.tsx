// What an app tells its agent of the catalogs it registered, and what a component does with a
// list the agent bound to the data model, which nothing checked.

import { A2uiSurface, type ReactCatalogComponent } from "@a2ui/react";
import { MessageProcessor } from "@a2ui/web_core";
import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, test } from "vitest";
import "@acme/ui/styles.css";
import "../src/styles.css";
import { page } from "vitest/browser";
import SUBSETS from "../../../a2ui/fixtures/subset.json" with { type: "json" };
import {
  CATALOG_DOCUMENTS,
  subsetCatalogDocument,
  subsetXdsCatalog,
  XDS_CATALOG_ID,
  XDS_POINTER_CATALOG_ID,
  xdsBasicCatalog,
  xdsCatalog,
  xdsPointerCatalog,
  xdsRendererCapabilities,
} from "../src/index.ts";

let root: Root | undefined;
afterEach(() => {
  root?.unmount();
  root = undefined;
  document.body.replaceChildren();
});

test("an app tells its agent the catalogs it registered, each xds one as its document", () => {
  const approval = subsetXdsCatalog({
    components: ["Card", "Text", "Button"],
    catalogId: "https://app.example.com/a2ui/v1/approval.json",
  });
  const processor = new MessageProcessor<ReactCatalogComponent>([
    xdsBasicCatalog,
    xdsCatalog,
    xdsPointerCatalog,
    approval.catalog,
  ]);
  const options = { versions: ["v1.0" as const], includeInlineCatalogs: true };
  type Capabilities = {
    supportedCatalogIds: string[];
    inlineCatalogs: { catalogId: string; components: Record<string, { description?: string }> }[];
  };
  const [capabilities] = Object.values(
    xdsRendererCapabilities(processor, options),
  ) as Capabilities[];
  expect(capabilities?.supportedCatalogIds).toEqual([
    basicCatalog.id,
    XDS_CATALOG_ID,
    XDS_POINTER_CATALOG_ID,
    approval.catalogId,
  ]);
  // A catalog under the app's own ID is served nowhere: the agent gets it from the app, whole,
  // with the instructions the sub-catalog kept. The published ones go the same way, so an agent
  // never reads a newer document than the one the app's components were built for.
  const inline = new Map(
    (capabilities?.inlineCatalogs ?? []).map((document) => [document.catalogId, document]),
  );
  expect(inline.get(approval.catalogId)).toEqual(approval.document);
  expect(inline.get(XDS_CATALOG_ID)).toEqual(CATALOG_DOCUMENTS.core);
  expect(inline.get(XDS_POINTER_CATALOG_ID)).toEqual(CATALOG_DOCUMENTS.pointer);
  // The basic catalog is A2UI's, and goes as the renderer writes it.
  expect(inline.get(basicCatalog.id)?.components.Column).toBeDefined();
  // A copy, so that what a caller does to its capabilities does not reach the package's document.
  expect(inline.get(XDS_CATALOG_ID)).not.toBe(CATALOG_DOCUMENTS.core);

  // Why the documents are not left to the renderer: it writes a catalog back from the entries
  // registered under it, and an entry with a view is written without the component's
  // description, which is what tells an agent when to use it. Once this fails, the renderer
  // writes the document as it was loaded and `xdsRendererCapabilities` has nothing left to do.
  const [written] = Object.values(processor.getRendererCapabilities(options)) as Capabilities[];
  const core = written?.inlineCatalogs.find((document) => document.catalogId === XDS_CATALOG_ID);
  expect(core?.components.Button?.description).toBeUndefined();
  expect(
    (CATALOG_DOCUMENTS.core.components.Button as { description?: string }).description,
  ).toMatch(/primary/);
});

test("a narrowed catalog keeps the definitions its components use, and no others", () => {
  const approval = subsetXdsCatalog({ components: ["Text", "DateRangePicker", "Button"] });
  const definitions = approval.document.$defs as Record<string, { oneOf?: { $ref: string }[] }>;
  expect(definitions.anyComponent?.oneOf).toEqual([
    { $ref: "#/components/Button" },
    { $ref: "#/components/DateRangePicker" },
    { $ref: "#/components/Text" },
  ]);
  // A Button names an icon and the picker a range; nothing kept draws a range of numbers.
  expect(Object.keys(definitions).sort()).toEqual([
    "DateRange",
    "IconName",
    "anyComponent",
    "anyFunction",
  ]);
  const text = subsetXdsCatalog({ components: ["Text"] });
  expect(Object.keys(text.document.$defs as object).sort()).toEqual([
    "anyComponent",
    "anyFunction",
  ]);
  // The 143 icon names were most of what a catalog of one component carried.
  expect(JSON.stringify(text.document).length).toBeLessThan(6000);
});

test("narrows a catalog as the CLI does", () => {
  // The same documents `xds a2ui catalog --only` is held to (cli/src/a2ui.rs).
  for (const entry of SUBSETS.cases) {
    expect(
      subsetCatalogDocument(SUBSETS.document, entry.only, entry.catalogId ?? undefined),
      entry.name,
    ).toEqual(entry.expected);
  }
  expect(subsetCatalogDocument(SUBSETS.bare.document, SUBSETS.bare.only)).toEqual(
    SUBSETS.bare.expected,
  );
});

test("a list bound to a path that holds no list, or more than rows, draws what it can", async () => {
  const processor = new MessageProcessor<ReactCatalogComponent>([basicCatalog, xdsCatalog]);
  processor.processMessages([
    {
      version: "1.0",
      createSurface: {
        surfaceId: "loose",
        catalogId: XDS_CATALOG_ID,
        dataModel: {
          rows: "not a list",
          mixed: [null, 3, { id: "a", cells: ["Kept", 4] }, { id: "b", cells: "none" }],
          options: [null, "text", { value: 7, label: "Seven" }],
        },
      },
    },
    {
      version: "1.0",
      updateComponents: {
        surfaceId: "loose",
        components: [
          {
            id: "root",
            component: "Column",
            "@catalogId": basicCatalog.id,
            children: ["none", "some", "choice"],
          },
          {
            id: "none",
            component: "Table",
            label: "None",
            columns: [{ key: "name", label: "Name" }],
            rows: { "@path": "/rows" },
            empty: "Nothing to show.",
          },
          {
            id: "some",
            component: "Table",
            label: "Some",
            columns: [
              { key: "name", label: "Name" },
              { key: "count", label: "Count" },
            ],
            rows: { "@path": "/mixed" },
          },
          {
            id: "choice",
            component: "Select",
            label: "Number",
            options: { "@path": "/options" },
            value: { "@path": "/number" },
          },
        ],
      },
    },
  ] as Parameters<MessageProcessor["processMessages"]>[0]);
  const container = document.body.appendChild(document.createElement("main"));
  root = createRoot(container);
  const surface = processor.model.surfacesMap.get("loose");
  if (!surface) throw new Error("the surface was not created");
  flushSync(() => root?.render(<A2uiSurface surface={surface} />));
  await expect.element(page.getByRole("cell", { name: "Nothing to show." })).toBeInTheDocument();
  await expect.element(page.getByRole("cell", { name: "Kept" })).toBeInTheDocument();
  // A value that is not a string is drawn as one, and a row with no cells has none.
  await expect.element(page.getByRole("cell", { name: "4", exact: true })).toBeInTheDocument();
  await page.getByRole("button", { name: "Number", exact: false }).click();
  await page.getByRole("option", { name: "Seven" }).click();
  expect(surface.dataModel.get("/number")).toBe("7");
});

test("a wizard's step the agent marks optional says so, and a row it disables keeps its place", async () => {
  const processor = new MessageProcessor<ReactCatalogComponent>([xdsBasicCatalog, xdsCatalog]);
  processor.processMessages([
    { version: "1.0", createSurface: { surfaceId: "items", catalogId: XDS_CATALOG_ID } },
    {
      version: "1.0",
      updateComponents: {
        surfaceId: "items",
        components: [
          {
            id: "root",
            component: "Column",
            "@catalogId": basicCatalog.id,
            children: ["wizard", "list"],
          },
          {
            id: "wizard",
            component: "FormWizard",
            label: "Setup",
            currentStep: 0,
            steps: [
              { id: "name", title: "Name" },
              { id: "team", title: "Team", optional: true },
            ],
          },
          {
            id: "list",
            component: "SortableList",
            label: "Stages",
            items: [
              { id: "build", label: "Build" },
              { id: "review", label: "Review", disabled: true },
              { id: "ship", label: "Ship" },
            ],
          },
        ],
      },
    },
  ] as Parameters<MessageProcessor["processMessages"]>[0]);
  const container = document.body.appendChild(document.createElement("main"));
  root = createRoot(container);
  const surface = processor.model.surfacesMap.get("items");
  if (!surface) throw new Error("the surface was not created");
  flushSync(() => root?.render(<A2uiSurface surface={surface} />));
  const steps = page.getByRole("region", { name: "Setup" }).getByRole("listitem");
  await expect.element(steps.nth(1)).toHaveTextContent("2TeamOptional");
  await expect.element(steps.nth(0)).toHaveTextContent("1Name");
  const move = (name: string) => page.getByRole("button", { name, exact: true });
  await expect.element(move("Move up Review")).toBeDisabled();
  await expect.element(move("Move down Review")).toBeDisabled();
  await expect.element(move("Move down Build")).toBeEnabled();
});
