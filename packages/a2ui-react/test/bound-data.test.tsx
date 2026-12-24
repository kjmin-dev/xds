// What a path holds is checked by nothing: A2UI checks what an agent writes in a component against
// the catalog, and hands on whatever the data model has. Every list that may be bound is drawn
// here with data of other shapes, which may show nothing of it and must not throw.

import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, test } from "vitest";
import "@acme/ui/styles.css";
import "../src/styles.css";
import { page } from "vitest/browser";
import { CATALOG_DOCUMENTS } from "../src/index.ts";
import { type Case, replay, Surfaces } from "../src/preview.tsx";

const BASIC = "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json";

let root: Root | undefined;
afterEach(() => {
  root?.unmount();
  root = undefined;
  document.body.replaceChildren();
});

type Schema = {
  $ref?: string;
  type?: string;
  enum?: unknown[];
  oneOf?: Schema[];
  properties?: Record<string, Schema>;
  required?: string[];
};

/** Draws one component whose props may read `/value`, and returns what was thrown. */
function draw(catalogId: string, component: Record<string, unknown>, value: unknown): unknown[] {
  const messages = [
    { version: "1.0", createSurface: { surfaceId: "s", catalogId, dataModel: { value } } },
    {
      version: "1.0",
      updateComponents: {
        surfaceId: "s",
        components: [
          { id: "root", ...component },
          { id: "child", component: "Text", "@catalogId": BASIC, text: "Child" },
        ],
      },
    },
  ];
  const processor = replay({ messages } as unknown as Case);
  const thrown: unknown[] = [];
  const keep = (error: unknown) => {
    thrown.push(error);
  };
  root = createRoot(document.body.appendChild(document.createElement("main")), {
    onCaughtError: keep,
    onUncaughtError: keep,
  });
  flushSync(() => root?.render(<Surfaces processor={processor} />));
  return thrown;
}

const refers = (schema: Schema | undefined, name: string) => schema?.$ref?.endsWith(`/${name}`);

const isList = (schema: Schema) =>
  refers(schema, "DynamicStringList") ||
  (schema.oneOf?.some(({ type }) => type === "array") &&
    schema.oneOf.some((each) => refers(each, "DataBinding")));

/** A value the catalog takes for a prop that the component cannot be without. */
function plain(schema: Schema): unknown {
  if (schema.enum) return schema.enum[0];
  if (refers(schema, "DynamicString")) return "Name";
  if (refers(schema, "DynamicBoolean")) return true;
  if (refers(schema, "DynamicNumber")) return 1;
  if (refers(schema, "DynamicStringList")) return [];
  if (refers(schema, "ComponentId")) return "child";
  if (refers(schema, "ChildList")) return ["child"];
  if (refers(schema, "Action")) return { event: { name: "act", context: {} } };
  if (schema.type === "array" || isList(schema)) return [];
  return "Name";
}

const lists = Object.values(CATALOG_DOCUMENTS).flatMap((document) =>
  Object.entries(document.components as unknown as Record<string, Schema>).flatMap(
    ([name, { properties = {}, required = [] }]) =>
      Object.entries(properties)
        .filter(([, schema]) => isList(schema))
        .map(([prop]) => {
          const others = Object.fromEntries(
            required
              .filter((key) => key !== prop && key !== "component")
              .map((key) => [key, plain(properties[key] ?? {})]),
          );
          // An overlay draws its list only while it is open.
          const open = properties.open ? { open: true } : {};
          return {
            name,
            prop,
            catalogId: document.catalogId,
            component: { component: name, ...others, ...open, [prop]: { "@path": "/value" } },
          };
        }),
  ),
);

test("the catalogs have lists to bind", () => {
  expect(lists.map(({ name, prop }) => `${name}.${prop}`)).toEqual(
    expect.arrayContaining(["Chart.series", "BarList.items", "Tracker.segments", "DiffView.lines"]),
  );
});

test.each(lists)("$name draws whatever is bound to its $prop", ({ catalogId, component }) => {
  const other = { id: 1, label: 2, name: 3, title: 4, value: "5", data: "6", tone: 7, cells: 8 };
  for (const value of ["text", 5, true, null, { a: 1 }, [null, 3, "text", {}, []], [other]]) {
    expect(draw(catalogId, component, value), JSON.stringify(value)).toEqual([]);
    root?.unmount();
    document.body.replaceChildren();
  }
});

const catalogOf = (name: string) =>
  lists.find((each) => each.name === name)?.catalogId ?? expect.unreachable(name);

test("a chart leaves a gap for a value that is no number, and a bar has none", async () => {
  const series = [{ id: "a", label: "Visits", data: [1, "2", null, 4] }];
  const chart = { component: "Chart", label: "Traffic", series: { "@path": "/value" } };
  expect(draw(catalogOf("Chart"), chart, series)).toEqual([]);
  // The chart says its values as a table.
  const values = [...document.querySelectorAll("tbody td")].map((cell) => cell.textContent);
  expect(values).toEqual(["1", "–", "–", "4"]);
  root?.unmount();

  const bars = { component: "BarList", label: "Pages", items: { "@path": "/value" } };
  const items = [{ id: "home", label: "Home", value: "many" }];
  expect(draw(catalogOf("BarList"), bars, items)).toEqual([]);
  await expect.element(page.getByText("–")).toBeVisible();
});

test("a line of a diff whose type is the agent's own is one that did not change", () => {
  const lines = [
    { type: "unchanged", content: "same" },
    { type: "added", content: "new" },
  ];
  for (const layout of ["unified", "split"]) {
    const diff = { component: "DiffView", label: "Diff", layout, lines: { "@path": "/value" } };
    expect(draw(catalogOf("DiffView"), diff, lines)).toEqual([]);
    const types = [...document.querySelectorAll("[data-type]")].map((line) =>
      line.getAttribute("data-type"),
    );
    expect(types).toEqual(
      layout === "unified" ? ["context", "added"] : ["context", "context", "empty", "added"],
    );
    root?.unmount();
    document.body.replaceChildren();
  }
});
