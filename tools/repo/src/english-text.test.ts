// The fixtures are the templates of other languages, in strings.
/* oxlint-disable eslint/no-template-curly-in-string -- what the check looks for */

import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { englishText, isEnglish, type Source } from "./english-text.ts";

const root = join(import.meta.dirname, "../../..");

/** The components of every client, with what they share. */
const CLIENTS: { dir: string; files: RegExp }[] = [
  { dir: "crates/acme-ui/src", files: /\.rs$/ },
  { dir: "crates/acme-ui-nsh/src/components", files: /\.rs$/ },
  { dir: "flutter/ui/lib/src", files: /(?<!\.g)\.dart$/ },
  { dir: "kotlin/ui/src/commonMain/kotlin/acme/ui", files: /\.kt$/ },
  { dir: "packages/ui-core/src", files: /\.ts$/ },
  { dir: "packages/ui-native/src", files: /\.tsx?$/ },
  { dir: "packages/ui-solid/src", files: /\.tsx?$/ },
  { dir: "packages/ui-svelte/src", files: /\.(?:svelte|ts)$/ },
  { dir: "packages/ui-vue/src", files: /\.(?:vue|ts)$/ },
  { dir: "packages/ui/src", files: /\.tsx?$/ },
  { dir: "swift/ui/Sources/AcmeUI", files: /\.swift$/ },
];

/** What is not a component: previews, tests, tokens, and the labels' own English defaults. */
const NOT_COMPONENTS = /preview|specimens|\.test\.|test-|labels|tokens|api_contract|bench/i;

/** English that stays, each with why. One that is gone has to leave the list. */
const KEPT: Record<string, string> = {
  'crates/acme-ui/src/steps.rs "Steps value must name an item"': "an assertion's message",
  'crates/acme-ui/src/steps.rs "Steps values must be unique"': "an assertion's message",
  'packages/ui-native/src/Text.tsx "Menlo"': "the name of a font",
};

async function sources(): Promise<Source[]> {
  const all = await Promise.all(
    CLIENTS.map(async ({ dir, files }) => {
      const paths = await readdir(join(root, dir), { recursive: true });
      return Promise.all(
        paths
          .filter((path) => files.test(path) && !NOT_COMPONENTS.test(path))
          .map(async (path) => ({
            path: join(dir, path),
            text: await readFile(join(root, dir, path), "utf8"),
          })),
      );
    }),
  );
  return all.flat();
}

test("a component says nothing in English of its own", async () => {
  const contract = JSON.parse(await readFile(join(root, "design/components.json"), "utf8")) as {
    components: { name: string }[];
  };
  const names = new Set(contract.components.map(({ name }) => name));
  const found = (await sources()).flatMap((source) => englishText(source, names));
  assert.deepEqual([...new Set(found)].toSorted(), Object.keys(KEPT).toSorted());
});

test("words are told from names, classes and formats", () => {
  const names = new Set(["Checkbox"]);
  for (const text of [
    "Loading",
    "No rows",
    "Select…",
    "\\(label) trend",
    "$label date",
    "${label} time",
    "{} date",
    "Page \\(page)",
  ])
    assert.ok(isEnglish(text, names), text);
  for (const text of [
    "Checkbox",
    "acme-menu",
    "flex w-full",
    "${row} cursor-pointer",
    "YYYY-MM-DD",
    "{name}",
    "\\(done) / \\(count)",
    "$number ${unit}",
    "chevron.down",
    "",
  ])
    assert.ok(!isEnglish(text, names), text);
});

test("what only a developer reads is left out, and comments and unit tests with it", () => {
  const text = `
// "Not said"
panic!("Two tabs have one value");
let name = "Close";
#[cfg(test)]
mod tests { const NAME: &str = "Volume"; }`;
  assert.deepEqual(englishText({ path: "tabs.rs", text }, new Set()), ['tabs.rs "Close"']);
});

test("a key that is pressed is told from a part of its name, and a template is found in an attribute", () => {
  const text = `
if (event.key === "End") return last;
endLabel: String = "End",
<DatePicker :label="\`\${label} date\`" />
{item.selected && <Icon icon={check} label="Selected" />}`;
  assert.deepEqual(englishText({ path: "a", text }, new Set()), [
    'a "End"',
    'a "${label} date"',
    'a "Selected"',
  ]);
});
