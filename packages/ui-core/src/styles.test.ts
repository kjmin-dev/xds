import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = join(import.meta.dirname, "../../..");

function sources(dir: string, files: RegExp): [string, string][] {
  return readdirSync(join(root, dir), { recursive: true, encoding: "utf8" })
    .filter((path) => files.test(path))
    .map((path) => [path, readFileSync(join(root, dir, path), "utf8")]);
}

// A browser drops a declaration whose variable nothing sets, without a word: the text of an error
// takes the color around it, and a border is not drawn.
test("the stylesheet uses no variable that nothing defines", () => {
  const styles = sources("packages/ui-core/src/styles", /\.css$/);
  const css = [
    readFileSync(join(root, "packages/tokens/src/generated/theme.css"), "utf8"),
    ...styles.map(([, text]) => text),
  ].join("\n");
  const defined = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1]));
  // What a component sets on an element of its own (`style="--acme-spoiler-max-lines: 3"`).
  const code = ["ui-core", "ui", "ui-solid", "ui-vue", "ui-svelte"]
    .flatMap((name) => sources(`packages/${name}/src`, /(?<!\.test)\.(tsx?|vue|svelte)$/))
    .map(([, text]) => text)
    .join("\n");
  const unknown = styles.flatMap(([path, text]) =>
    [...text.matchAll(/var\(\s*(--acme-[\w-]+)/g)]
      .map((match) => match[1] ?? "")
      .filter((name) => !defined.has(name) && !code.includes(name))
      .map((name) => `${path}: ${name}`),
  );
  assert.deepEqual([...new Set(unknown)], []);
});
