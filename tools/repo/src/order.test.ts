// The JSON files that every new component adds to keep their entries in alphabetical order, so
// that two pull requests that each add one add it in different places and git merges them. JSON
// has no comments to mark them for keep-sorted (tools/keep-sorted.ts), so these hold them.

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";

const root = join(import.meta.dirname, "../../..");
const json = async (path: string) => JSON.parse(await readFile(join(root, path), "utf8"));
const sorted = (names: readonly string[]) => names.toSorted((a, b) => a.localeCompare(b, "en"));

test("the contract's components are in alphabetical order", async () => {
  const names = (
    (await json("design/components.json")) as { components: { name: string }[] }
  ).components.map((component) => component.name);
  assert.deepEqual(names, sorted(names), "keep design/components.json's components sorted by name");
});

/** The groups every component draws on, in the order a reader meets them; the rest are components'. */
const FOUNDATION = [
  "background",
  "text",
  "border",
  "accent",
  "control",
  "danger",
  "status",
  "overlay",
  "glass",
];

for (const mode of ["light", "dark"]) {
  test(`the components' color groups of ${mode} mode follow the foundation's, in alphabetical order`, async () => {
    const path = `design/tokens/color.${mode}.json`;
    const groups = Object.keys(((await json(path)) as { color: object }).color).filter(
      (key) => !key.startsWith("$"),
    );
    assert.deepEqual(
      groups.slice(0, FOUNDATION.length),
      FOUNDATION,
      `${path} starts with the foundation`,
    );
    const components = groups.slice(FOUNDATION.length);
    assert.deepEqual(
      components,
      sorted(components),
      `keep the components' groups of ${path} after "glass", sorted by name`,
    );
  });
}

test("design/locales.json keeps locales and label keys in alphabetical order", async () => {
  const data = (await json("design/locales.json")) as {
    locales: Record<string, { labels: Record<string, string> }>;
  };
  const tags = Object.keys(data.locales);
  assert.deepEqual(tags, sorted(tags), "keep design/locales.json's locales sorted by tag");
  for (const [tag, entry] of Object.entries(data.locales)) {
    const keys = Object.keys(entry.labels);
    assert.deepEqual(
      keys,
      sorted(keys),
      `keep design/locales.json's locales.${tag}.labels sorted by key`,
    );
  }
});
