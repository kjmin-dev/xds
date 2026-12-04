import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { test } from "node:test";

test("native source modules have distinct outputs on case-insensitive filesystems", async () => {
  const root = resolve(import.meta.dirname, "../../packages/ui-native/src");
  const outputs = new Map<string, string>();
  for (const entry of await readdir(root, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile() || !/\.tsx?$/.test(entry.name) || /(?:\.test|\.d)\.ts$/.test(entry.name))
      continue;
    const path = relative(root, join(entry.parentPath, entry.name));
    // A helper and a component can have different source extensions but the same declaration.
    const output = path.replace(/\.tsx?$/, ".d.ts").toLowerCase();
    assert.ok(!outputs.has(output), `${path} and ${outputs.get(output)} both emit ${output}`);
    outputs.set(output, path);
  }
});
