import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { test } from "node:test";
import { buildPackage, PEERS, root as repoRoot } from "./build.ts";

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

test("react-native-gesture-handler is a broad v3 peer in workspace and mobile app depends on it directly", async () => {
  assert.equal(PEERS["react-native-gesture-handler"], "^3.0.0");

  const uiNativePkg = JSON.parse(
    await readFile(join(repoRoot, "packages/ui-native/package.json"), "utf8"),
  ) as {
    dependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  assert.equal(uiNativePkg.dependencies?.["react-native-gesture-handler"], undefined);
  assert.equal(uiNativePkg.peerDependencies?.["react-native-gesture-handler"], "^3.0.0");
  assert.ok(uiNativePkg.devDependencies?.["react-native-gesture-handler"]);

  const mobilePkg = JSON.parse(
    await readFile(join(repoRoot, "apps/mobile/package.json"), "utf8"),
  ) as {
    dependencies?: Record<string, string>;
  };
  assert.ok(mobilePkg.dependencies?.["react-native-gesture-handler"]);
});

test("built @xds/react-native keeps react-native-gesture-handler external and in peerDependencies", async () => {
  const out = await mkdtemp(join(tmpdir(), "xds-rn-build-"));
  try {
    const pkgDir = await buildPackage(out);
    const manifest = JSON.parse(await readFile(join(pkgDir, "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
    };
    assert.equal(manifest.dependencies?.["react-native-gesture-handler"], undefined);
    assert.equal(manifest.peerDependencies?.["react-native-gesture-handler"], "^3.0.0");

    const libDir = join(pkgDir, "lib");
    const importers: string[] = [];
    for (const entry of await readdir(libDir, { withFileTypes: true, recursive: true })) {
      if (!entry.isFile() || !entry.name.endsWith(".js")) continue;
      const fullPath = join(entry.parentPath, entry.name);
      const rel = relative(libDir, fullPath).replaceAll("\\", "/");
      const text = await readFile(fullPath, "utf8");
      assert.ok(
        !/require\(\s*["']react-native-gesture-handler["']\s*\)/.test(text),
        `${rel} must not dynamically require react-native-gesture-handler`,
      );
      assert.ok(
        !text.includes("RNGestureHandlerModule"),
        `${rel} must not inline react-native-gesture-handler internals`,
      );
      if (/from\s+["']react-native-gesture-handler["']/.test(text)) {
        importers.push(rel);
      }
    }
    assert.deepEqual(importers.sort(), [
      "BottomSheet.js",
      "ColorPicker.js",
      "DateRangePicker.js",
      "Menu.js",
      "SortableList.js",
      "SwipeableRow.js",
      "Table.js",
      "WheelPicker.js",
    ]);
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});
