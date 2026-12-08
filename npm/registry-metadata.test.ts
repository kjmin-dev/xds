// Holds published package metadata and READMEs across npm, crates.io, and pub.dev to registry
// constraints and discovery standards: docs-site homepages, valid keyword/topic limits, clean
// READMEs with no placeholder names, and framework-specific examples.

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { test } from "node:test";
import {
  ABOUT as CRATE_ABOUT,
  CRATE_CATEGORIES,
  CRATES,
  DOCS as GPUI_DOCS,
} from "../crates-io/build.ts";
import {
  DESCRIPTION as PUB_DESCRIPTION,
  DOCS as FLUTTER_DOCS,
  EXAMPLE as PUB_EXAMPLE,
  README as PUB_README,
  TOPICS as PUB_TOPICS,
} from "../pub-dev/build.ts";
import { CLI_DESCRIPTION, CLI_KEYWORDS, HOMEPAGE as CLI_HOMEPAGE } from "./cli/build.ts";
import { DOCS_SITE, SOCIAL_IMAGE } from "./package-metadata.ts";
import {
  DESCRIPTION as RN_DESCRIPTION,
  HOMEPAGE as RN_HOMEPAGE,
  KEYWORDS as RN_KEYWORDS,
  readme as rnReadme,
} from "./react-native/build.ts";
import {
  DESCRIPTIONS as WEB_DESCRIPTIONS,
  homepageOf as webHomepage,
  KEYWORDS as WEB_KEYWORDS,
  type PackageKey,
  PACKAGES as WEB_PACKAGES,
  webPackageReadme,
} from "./web/metadata.ts";

const root = resolve(import.meta.dirname, "..");

function assertCleanMetadata(label: string, text: string) {
  assert.ok(!/\bacme\b/i.test(text), `${label} must not contain placeholder "acme"`);
  assert.ok(
    !text.includes("github.com/kjmin-dev/xds/blob/main/docs/"),
    `${label} should link to ${DOCS_SITE}, not raw GitHub docs blobs`,
  );
}

test("npm web and A2UI packages have docs-site homepages, rich keywords, and authentic READMEs", () => {
  for (const key of Object.keys(WEB_PACKAGES) as PackageKey[]) {
    const pkgName = WEB_PACKAGES[key].name;
    const description = WEB_DESCRIPTIONS[key];
    const keywords = WEB_KEYWORDS[key];
    const homepage = webHomepage(key);
    const readme = webPackageReadme(key);

    assert.ok(description.length >= 60, `${pkgName} description is too short`);
    assert.ok(keywords.length >= 8, `${pkgName} should expose discovery keywords`);
    assert.ok(keywords.includes("design-system"), `${pkgName} missing "design-system" keyword`);
    assert.ok(keywords.includes("xds"), `${pkgName} missing "xds" keyword`);
    assert.equal(new Set(keywords).size, keywords.length, `${pkgName} has duplicate keywords`);
    assert.ok(homepage.startsWith(`${DOCS_SITE}/`), `${pkgName} homepage must point to docs site`);
    assert.ok(readme.includes(DOCS_SITE), `${pkgName} README must link to docs site`);
    if (key !== "core") {
      assert.ok(readme.includes(SOCIAL_IMAGE), `${pkgName} README should include banner image`);
    }
    assertCleanMetadata(`${pkgName} metadata`, `${description}\n${homepage}\n${readme}`);
  }

  // Framework packages show idiomatic usage for their own framework.
  assert.ok(webPackageReadme("vue").includes('<script setup lang="ts">'));
  assert.ok(webPackageReadme("svelte").includes('<script lang="ts">'));
  assert.ok(webPackageReadme("react").includes('import "@xds/react/styles.css";'));
  assert.ok(webPackageReadme("solid").includes('import "@xds/solid/styles.css";'));
  assert.ok(WEB_KEYWORDS.a2ui.includes("a2ui-react"));
});

test("npm @xds/react-native and @xds/cli have docs-site homepages, keywords, and clean READMEs", async () => {
  const rnDoc = rnReadme();
  assert.ok(RN_HOMEPAGE.startsWith(`${DOCS_SITE}/`));
  assert.ok(RN_KEYWORDS.includes("react-native") && RN_KEYWORDS.includes("expo"));
  assert.equal(new Set(RN_KEYWORDS).size, RN_KEYWORDS.length);
  assert.ok(rnDoc.includes(SOCIAL_IMAGE));
  assert.ok(rnDoc.includes("npx expo install @xds/react-native react-native-gesture-handler"));
  assert.ok(rnDoc.includes("npm install @xds/react-native"));
  assert.ok(rnDoc.includes("pod install"));
  assert.ok(rnDoc.includes("GestureHandlerRootView"));
  assertCleanMetadata("@xds/react-native", `${RN_DESCRIPTION}\n${RN_HOMEPAGE}\n${rnDoc}`);

  const cliDoc = await readFile(join(root, "npm/cli/launcher/README.md"), "utf8");
  assert.ok(CLI_HOMEPAGE.startsWith(`${DOCS_SITE}/`));
  assert.ok(CLI_KEYWORDS.includes("mcp") && CLI_KEYWORDS.includes("dtcg"));
  assert.equal(new Set(CLI_KEYWORDS).size, CLI_KEYWORDS.length);
  assert.ok(cliDoc.includes(SOCIAL_IMAGE));
  assert.ok(cliDoc.includes("npx @xds/cli create"));
  assertCleanMetadata("@xds/cli", `${CLI_DESCRIPTION}\n${CLI_HOMEPAGE}\n${cliDoc}`);
});

test("crates.io packages stay within Cargo keyword/category limits and link to docs site", () => {
  assert.ok(GPUI_DOCS.startsWith(`${DOCS_SITE}/`));
  assert.ok(CRATE_CATEGORIES.length >= 1 && CRATE_CATEGORIES.length <= 5);
  for (const name of CRATES) {
    const about = CRATE_ABOUT[name];
    assert.ok(about.description.length >= 60, `${name} description is too short`);
    assert.ok(
      about.keywords.length >= 1 && about.keywords.length <= 5,
      `${name} must have 1..5 crates.io keywords`,
    );
    assert.equal(
      new Set(about.keywords).size,
      about.keywords.length,
      `${name} has duplicate keywords`,
    );
    for (const kw of about.keywords) {
      assert.ok(kw.length <= 20, `${name} keyword "${kw}" exceeds crates.io 20-char limit`);
      assert.match(kw, /^[a-zA-Z][a-zA-Z0-9_-]*$/);
    }
    assert.ok(about.readme.includes(SOCIAL_IMAGE), `${name} README should include banner image`);
    assert.ok(about.readme.includes(GPUI_DOCS), `${name} README must link to GPUI docs`);
    assertCleanMetadata(name, `${about.description}\n${about.readme}`);
  }
});

test("pub.dev package satisfies description length, topic format, and docs-site links", () => {
  assert.ok(FLUTTER_DOCS.startsWith(`${DOCS_SITE}/`));
  assert.ok(
    PUB_DESCRIPTION.length >= 60 && PUB_DESCRIPTION.length <= 180,
    `pub.dev description must be 60..180 chars (got ${PUB_DESCRIPTION.length})`,
  );
  assert.ok(PUB_TOPICS.length >= 1 && PUB_TOPICS.length <= 5, "pub.dev allows at most 5 topics");
  assert.equal(new Set(PUB_TOPICS).size, PUB_TOPICS.length);
  for (const topic of PUB_TOPICS) {
    assert.match(topic, /^[a-z][a-z0-9-]{1,31}$/);
  }
  assert.ok(PUB_README.includes(SOCIAL_IMAGE));
  assert.ok(PUB_README.includes("flutter pub add xds_ui"));
  assert.ok(PUB_README.includes(FLUTTER_DOCS));
  assert.ok(PUB_EXAMPLE.includes(FLUTTER_DOCS));
  assertCleanMetadata("xds_ui", `${PUB_DESCRIPTION}\n${PUB_README}\n${PUB_EXAMPLE}`);
});
