import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { designPreview } from "./design.ts";

type Component = { name: string; clients: Record<string, unknown> };

/** The names of the components in a value of the screen, wherever a node or a prop holds them. */
function drawn(value: unknown, names = new Set<string>()): Set<string> {
  if (typeof value !== "object" || value === null) return names;
  const node = value as { kind?: unknown; name?: unknown };
  if (node.kind === "component" && typeof node.name === "string") names.add(node.name);
  for (const each of Object.values(value)) drawn(each, names);
  return names;
}

test("every component the contract gives the web is in the design preview", () => {
  const { components } = JSON.parse(
    readFileSync(join(import.meta.dirname, "../../../../design/components.json"), "utf8"),
  ) as { components: Component[] };
  // The preview starts in the mode the page is in.
  Object.assign(globalThis, { document: { documentElement: { dataset: {} } } });
  const names = drawn(designPreview({ search: "" }));
  const missing = components
    .filter(({ name, clients }) => clients["web-react"] !== undefined && !names.has(name))
    .map(({ name }) => name);
  assert.deepEqual(missing, []);
});
