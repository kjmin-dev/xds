// Builds the GPUI library's crates, ready for crates.io:
//
//   node crates-io/build.ts [--out <dir>] [--xds <binary>] [--no-verify]
//
// `xds-tokens` and `xds-ui`, at the release version, as the `.crate` files `cargo package` makes
// and crates.io takes, and unpacked beside them. They are packaged from a project that
// `xds create` makes from this repository under the name `xds`, so they are renamed from the
// placeholder `acme` exactly as a scaffolded project is, and carry the same code. The library
// adds the preset themes as constants (`xds_tokens::themes::OCEAN_THEME`) and what crates.io
// shows: a description, a README, the license and the repository. `cargo package` builds each
// crate from its packaged sources, as crates.io will serve them. It fails if `acme` is left in a
// packaged file, or if `xds-ui` does not ask for exactly the GPUI Kit that this repository pins
// and docs/gpui-library.md names, since GPUI keeps no compatibility between its releases.
//
// The crates are the same whichever platform packages them. To build them, as cargo does unless
// `--no-verify` is given, Linux needs the headers of the libraries GPUI links there (the `desktop`
// job of .github/workflows/ci.yml installs them). publish.ts publishes them.

import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { root, run, xdsBinary } from "../maven/build.ts";
import { componentCount } from "../npm/component-count.ts";
import { DOCS_SITE, REPOSITORY_URL, SOCIAL_IMAGE } from "../npm/package-metadata.ts";
import { releaseVersion } from "../npm/release-version.ts";
import {
  emitRustTheme,
  rustMoreContrastConstant,
  rustThemeConstant,
} from "../tools/design-build/src/emit.ts";
import { loadModel } from "../tools/design-build/src/model.ts";
import { listThemes } from "../tools/design-build/src/themes.ts";

/** The crates, in the order a release publishes them: each before the crates that need it. */
export const CRATES = ["xds-tokens", "xds-ui"] as const;
const COMPONENTS = componentCount("desktop-gpui");
export type Crate = (typeof CRATES)[number];

export const DOCS = `${DOCS_SITE}/libraries/gpui/`;
export const CRATE_CATEGORIES = ["gui", "accessibility"] as const;

const COMPONENTS_DOCS = `${DOCS_SITE}/components/`;
const OVERVIEW_DOCS = `${DOCS_SITE}/libraries/overview/`;
const BANNER = `![xds — One design system across different stacks](${SOCIAL_IMAGE})`;

/** What crates.io shows for each crate. */
export const ABOUT: Record<Crate, { description: string; keywords: string[]; readme: string }> = {
  "xds-tokens": {
    description:
      "DTCG design tokens, WCAG contrast-checked themes, and control sizes for the xds cross-platform design system as zero-dependency Rust types.",
    keywords: ["design-system", "design-tokens", "theme", "gpui", "dtcg"],
    readme: `# xds-tokens

${BANNER}

[Documentation](${DOCS}) · [Tokens reference](${DOCS_SITE}/tokens/colors/) · [All libraries](${OVERVIEW_DOCS}) · [GitHub](${REPOSITORY_URL})

The DTCG design tokens of [xds](${DOCS_SITE}) as plain, zero-dependency Rust types (MSRV 1.85):

- **\`Theme\` & \`DEFAULT_THEME\`** — light, dark, and more-contrast semantic/component color tokens, typography roles, spacing, radii, motion, shadows, and pointer/touch control sizes.
- **5 WCAG contrast-checked presets** — \`xds_tokens::themes\` ships \`INDIGO_THEME\`, \`OCEAN_THEME\`, \`FOREST_THEME\`, \`PLUM_THEME\`, and \`SUNSET_THEME\`, plus custom themes via \`npx @xds/cli export-theme --format gpui\`.
- **Zero dependencies** — convert plain sRGB \`Color\` and token structs into GPUI or any other Rust UI layer.

The GPUI components in [\`xds-ui\`](https://crates.io/crates/xds-ui) draw with a \`Theme\` and re-export this crate as \`xds_ui::tokens\`. See [GPUI (crates.io)](${DOCS}).
`,
  },
  "xds-ui": {
    description: `${COMPONENTS} accessible GPUI desktop components for the xds cross-platform design system, styled with DTCG tokens and WCAG contrast-checked themes.`,
    keywords: ["gpui", "design-system", "ui", "components", "desktop"],
    readme: `# xds-ui

${BANNER}

[Documentation](${DOCS}) · [Components](${COMPONENTS_DOCS}) · [All libraries](${OVERVIEW_DOCS}) · [GitHub](${REPOSITORY_URL})

${COMPONENTS} accessible desktop components for [xds](${DOCS_SITE}) built on GPUI and GPUI Component — sharing DTCG design tokens, WCAG contrast checks, and the same component contract as xds's web (React, Solid, Vue, Svelte), React Native, Compose Multiplatform, Flutter, and SwiftUI libraries.

## Highlights

- **${COMPONENTS} components on one contract** — buttons, fields, selects, comboboxes, date/time pickers, dialogs, menus, popovers, tables, sidebars, tooltips, and toast queues.
- **WCAG contrast-checked themes** — 5 built-in presets (\`xds_ui::tokens::themes\`) across light, dark, and more-contrast modes, plus custom themes via \`npx @xds/cli export-theme --format gpui\`.
- **Runtime customization** — configure default component options (\`set_defaults\`), localized UI strings (\`set_labels\`), and RTL layout at runtime.
- **Re-exports included** — exposes \`xds_ui::tokens\` and the exact \`xds_ui::gpui_kit\` it was built against.

## Quick start

\`\`\`rust
use xds_ui::gpui_kit::{self, AppContext as _, Context, IntoElement, ParentElement as _, Render, Window};
use xds_ui::{ButtonVariant, TextVariant, button, text};

struct Home;

impl Render for Home {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        gpui_kit::div()
            .child(text("Welcome").variant(TextVariant::Title))
            .child(button("save", "Save").variant(ButtonVariant::Primary))
    }
}

fn main() {
    gpui_kit::application()
        .with_assets(gpui_kit::assets::Assets)
        .run(|cx| {
            xds_ui::init(cx);
            xds_ui::set_theme(&xds_ui::tokens::themes::OCEAN_THEME, cx);
            // Open a window rendering Home...
        });
}
\`\`\`

GPUI keeps no compatibility between releases, so each release of \`xds-ui\` pins an exact \`gpui-kit\` version. See [GPUI (crates.io)](${DOCS}) for the pinned \`gpui-kit\` version, Cargo.toml setup, custom themes, and the off-screen design preview.
`,
  },
};

/**
 * What runs cargo outside this repository: the toolchain this repository pins, called by its
 * path. mise's shims would read the project's own mise.toml, which mise does not trust. All the
 * projects share one target directory, so GPUI is compiled once for all of them.
 */
export function cargo(): { command: string; env: NodeJS.ProcessEnv } {
  const sysroot = execFileSync("rustc", ["--print", "sysroot"], { cwd: root, encoding: "utf8" });
  const bin = join(sysroot.trim(), "bin");
  return {
    command: join(bin, "cargo"),
    env: {
      PATH: `${bin}:${process.env.PATH ?? ""}`,
      RUSTC: join(bin, "rustc"),
      // Share the repository's root target directory by default so GPUI's opt-level=3 dependencies
      // compile once and Swatinem/rust-cache never double-archives a nested target subdirectory.
      CARGO_TARGET_DIR: process.env.CARGO_TARGET_DIR ?? join(root, "target"),
      CARGO_TERM_COLOR: "always",
    },
  };
}

/**
 * Has cargo build the crates.io dependencies of every project under `directory` as it builds this
 * repository's, so that the projects find them compiled in the target directory they share. What
 * sets them apart is the optimization that this template's Cargo.toml asks for single crates of
 * its own CLI (`serde_json`, `miniz_oxide`), which a scaffolded project leaves out: GPUI is built
 * on them, and one crate built otherwise has cargo compile all that depend on it again.
 */
export async function shareProfile(directory: string) {
  const manifest = await readFile(join(root, "Cargo.toml"), "utf8");
  const profiles = [
    ...manifest.matchAll(/^\[profile\.dev\.package\.([^\]]+)\]\nopt-level = \d+\n/gm),
  ].filter(([, name]) => name !== "xds");
  if (!profiles.some(([, name]) => name === "gpui-pre")) {
    throw new Error("Cargo.toml no longer optimizes GPUI in a development build");
  }
  await mkdir(join(directory, ".cargo"), { recursive: true });
  await writeFile(
    join(directory, ".cargo/config.toml"),
    profiles.map(([profile]) => profile).join("\n"),
  );
}

/**
 * A GPUI project that `xds create` makes from this repository, named as the library. It takes
 * this repository's Cargo.lock, so it is built with the dependencies the repository is checked
 * with; cargo drops what the project does not use.
 */
export async function scaffold(xds: string, directory: string) {
  await rm(directory, { recursive: true, force: true });
  run(xds, ["create", directory, "--name", "xds", "--targets", "desktop-gpui", "--yes"], root);
  const lock = await readFile(join(root, "Cargo.lock"), "utf8");
  await writeFile(join(directory, "Cargo.lock"), lock.replaceAll('"acme-', '"xds-'));
}

/** The GPUI Kit this repository pins, as its workspace manifest writes the requirement. */
export async function gpuiKit(): Promise<string> {
  const manifest = await readFile(join(root, "Cargo.toml"), "utf8");
  const requirement = manifest.match(/^gpui-kit = "(=[^"]+)"$/m)?.[1];
  if (!requirement)
    throw new Error('Cargo.toml no longer pins gpui-kit as `gpui-kit = "=<version>"`');
  return requirement;
}

async function replaceIn(file: string, pairs: [from: string | RegExp, to: string][]) {
  let text = await readFile(file, "utf8");
  for (const [from, to] of pairs) {
    if (typeof from === "string" ? !text.includes(from) : !from.test(text)) {
      throw new Error(`${file} no longer contains ${String(from)}`);
    }
    text = text.replace(from, to);
  }
  await writeFile(file, text);
}

async function files(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true, recursive: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
}

/** The presets, as `xds export-theme --format gpui` writes a theme file, in `xds_tokens::themes`. */
async function addPresets(project: string) {
  const directory = join(project, "crates/xds-tokens/src/themes");
  await mkdir(directory, { recursive: true });
  const names = (await listThemes(project)).map((theme) => theme.name);
  for (const name of names) {
    const model = await loadModel(
      join(project, "design/tokens"),
      join(project, "design/themes", `${name}.json`),
    );
    const source = emitRustTheme(model, {
      name,
      source: `${name}.json`,
      tokensPath: "crate",
    }).replace(
      /^\/\/ Generated by xds from .*$/m,
      `// The ${name} preset, generated by crates-io/build.ts from design/themes/${name}.json.`,
    );
    await writeFile(join(directory, `${name.replaceAll("-", "_")}.rs`), source);
  }
  await writeFile(
    join(directory, "mod.rs"),
    [
      "//! The preset themes: what `xds export-theme --format gpui` writes for each theme file the",
      "//! library ships. Register one with the components, with its colors at more contrast:",
      "//! `set_theme(&OCEAN_THEME, cx)`, then `set_more_contrast(&OCEAN_MORE_CONTRAST, cx)`.",
      "",
      ...names.map((name) => `mod ${name.replaceAll("-", "_")};`),
      "",
      ...names.map(
        (name) =>
          `pub use ${name.replaceAll("-", "_")}::{${rustMoreContrastConstant(name)}, ${rustThemeConstant(name)}};`,
      ),
      "",
    ].join("\n"),
  );
  await replaceIn(join(project, "crates/xds-tokens/src/lib.rs"), [
    [
      "pub use generated::*;\n",
      "pub use generated::*;\n\n// Generated code is laid out by its generator, not by rustfmt.\n#[rustfmt::skip]\npub mod themes;\n",
    ],
  ]);
}

/**
 * The manifests as crates.io takes them: the release version, the metadata it shows, and an
 * exact requirement from `xds-ui` on the `xds-tokens` of the same release. The examples, the
 * design preview's off-screen renderer among them, and the dev-dependencies they need stay out.
 */
async function prepareManifests(project: string, version: string) {
  await replaceIn(join(project, "Cargo.toml"), [
    [/^version = "[^"]+"$/m, `version = "${version}"`],
    [
      "publish = false\n",
      `license = "MIT"\nrepository = "${REPOSITORY_URL}"\nhomepage = "${DOCS}"\n`,
    ],
    [
      'xds-tokens = { path = "crates/xds-tokens" }',
      `xds-tokens = { path = "crates/xds-tokens", version = "=${version}" }`,
    ],
  ]);
  // The app beside the crates is not published.
  await replaceIn(join(project, "apps/desktop/Cargo.toml"), [
    ["publish.workspace = true\n", "publish = false\n"],
  ]);
  for (const name of CRATES) {
    const about = ABOUT[name];
    const directory = join(project, "crates", name);
    await writeFile(join(directory, "README.md"), about.readme);
    await replaceIn(join(directory, "Cargo.toml"), [
      [/^description = ".*"$/m, `description = "${about.description}"`],
      [
        "publish.workspace = true\n",
        [
          "license.workspace = true",
          "repository.workspace = true",
          "homepage.workspace = true",
          'readme = "README.md"',
          `keywords = [${about.keywords.map((keyword) => JSON.stringify(keyword)).join(", ")}]`,
          `categories = [${CRATE_CATEGORIES.map((category) => JSON.stringify(category)).join(", ")}]`,
          "",
        ].join("\n"),
      ],
    ]);
    const excluded: string[] = [];
    if (existsSync(join(directory, "examples"))) excluded.push("examples");
    if (existsSync(join(directory, "tests"))) excluded.push("tests");
    if (excluded.length > 0) {
      const extras = [
        `exclude = [${excluded.map((dir) => JSON.stringify(dir)).join(", ")}]`,
        ...(excluded.includes("examples") ? ["autoexamples = false"] : []),
        ...(excluded.includes("tests") ? ["autotests = false"] : []),
      ].join("\n");
      await replaceIn(join(directory, "Cargo.toml"), [
        ['readme = "README.md"\n', `readme = "README.md"\n${extras}\n`],
      ]);
    }
    const manifest = join(directory, "Cargo.toml");
    const text = await readFile(manifest, "utf8");
    await writeFile(
      manifest,
      text
        .replace(/\[dev-dependencies\]\n[\s\S]*?\n\n(?=\[)/, "")
        .replace(/(?:#[^\n]*\n)*\[\[test\]\]\n[\s\S]*?\n\n(?=\[)/g, ""),
    );
  }
}

/** Fails if the placeholder is left in a packaged file. */
async function checkRenamed(directory: string) {
  const left: string[] = [];
  for (const file of await files(directory)) {
    const content = await readFile(file);
    if (["acme", "Acme", "ACME"].some((word) => content.includes(word))) left.push(file);
  }
  if (left.length > 0) {
    throw new Error(`The placeholder name is left in:\n  ${left.join("\n  ")}`);
  }
}

/**
 * Fails unless the packaged `xds-ui` asks for exactly the GPUI Kit this repository pins, and
 * docs/gpui-library.md names that requirement in what it tells an app to write.
 */
async function checkGpuiKit(unpacked: string) {
  const pinned = await gpuiKit();
  const manifest = await readFile(join(unpacked, "Cargo.toml"), "utf8");
  const asked = manifest.match(/^\[dependencies\.gpui-kit\]\nversion = "([^"]+)"$/m)?.[1];
  if (asked !== pinned) {
    throw new Error(`xds-ui asks for gpui-kit ${asked ?? "(nothing)"}, not exactly ${pinned}`);
  }
  const docs = await readFile(join(root, "docs/gpui-library.md"), "utf8");
  if (!docs.includes(`gpui-kit = "${pinned}"`)) {
    throw new Error(`docs/gpui-library.md does not tell an app to write gpui-kit = "${pinned}"`);
  }
}

/**
 * Builds the crates into `out`: `<crate>-<version>.crate` for each, and its contents unpacked in
 * `out/unpacked/<crate>-<version>`. Returns the unpacked directories. Without `verify`, cargo
 * packages the crates without building them, for a caller that builds what it unpacks.
 */
export async function buildCrates(
  out: string,
  xds: string,
  { verify = true }: { verify?: boolean } = {},
): Promise<Record<Crate, string>> {
  const version = await releaseVersion(root);
  const project = join(out, ".work/project");
  await scaffold(xds, project);
  await addPresets(project);
  await prepareManifests(project, version);

  const { command, env } = cargo();
  const packages = CRATES.flatMap((name) => ["--package", name]);
  // Each crate is built from its packaged sources, against the other one as packaged.
  run(command, ["package", ...(verify ? [] : ["--no-verify"]), ...packages], project, env);

  const packaged = join(env.CARGO_TARGET_DIR ?? "", "package");
  const unpacked = join(out, "unpacked");
  await rm(unpacked, { recursive: true, force: true });
  await mkdir(unpacked, { recursive: true });
  const directories = {} as Record<Crate, string>;
  for (const name of CRATES) {
    const file = `${name}-${version}.crate`;
    await copyFile(join(packaged, file), join(out, file));
    // Crates normalize source timestamps. Give the extracted files fresh mtimes so a
    // second consumer build at the same version recompiles the newly packaged sources.
    execFileSync("tar", ["-xmzf", join(out, file), "-C", unpacked]);
    directories[name] = join(unpacked, `${name}-${version}`);
  }
  await checkRenamed(unpacked);
  await checkGpuiKit(directories["xds-ui"]);
  return directories;
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      out: { type: "string", default: join(root, "crates-io/dist") },
      xds: { type: "string" },
      "no-verify": { type: "boolean", default: false },
    },
  });
  const out = resolve(values.out);
  await mkdir(out, { recursive: true });
  const built = await buildCrates(out, xdsBinary(values.xds), { verify: !values["no-verify"] });
  console.log(`Built ${Object.keys(built).join(", ")} into ${out}`);
}
