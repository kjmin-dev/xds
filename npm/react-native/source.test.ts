import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { sourceImports } from "./source.ts";

test("reference previews resolve the scaffold's UI and tokens independently of the package", () => {
  const root = join(import.meta.dirname, "fixture");
  const source = join(root, "source-ui");
  const preview = `import { Link, XdsTheme } from "@xds/ui-native";
import { useScheme } from "@xds/ui-native/scheme";
import { space } from "@xds/tokens";
import { View } from "react-native";
import { Section } from "./Section.tsx";`;
  const rewritten = sourceImports(preview, join(root, "source-design/Text.tsx"), source);
  assert.match(rewritten, /from "\.\.\/source-ui\/index\.js"/);
  assert.match(rewritten, /from "\.\.\/source-ui\/scheme\.js"/);
  assert.match(rewritten, /from "\.\.\/source-ui\/tokens\/index\.js"/);
  assert.match(rewritten, /from "react-native"/);
  assert.match(rewritten, /from "\.\/Section\.tsx"/);
  assert.doesNotMatch(rewritten, /@xds\//);
  assert.equal(
    sourceImports('import { XdsTheme } from "@xds/ui-native";', join(root, "App.tsx"), source),
    'import { XdsTheme } from "./source-ui/index.js";',
  );
});

test("an unknown source subpath fails instead of falling back to the installed library", () => {
  assert.throws(
    () => sourceImports('import { x } from "@xds/ui-native/missing";', "App.tsx", "source-ui"),
    /no source reference/,
  );
  assert.throws(
    () => sourceImports('import { Link } from "@xds/react-native";', "App.tsx", "source-ui"),
    /published package in a source preview/,
  );
});
