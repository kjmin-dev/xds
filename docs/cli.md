# The xds CLI

`xds` scaffolds a new project from this template. You choose a project name, the client stacks to include, and a color theme, and `xds` generates a repository containing only those stacks with the `acme` placeholder replaced by your project name.

The template files are compiled directly into the binary. `xds` requires no network access, and a given version always scaffolds the exact template snapshot from when that binary was built.

## Install

Install `xds` either from **npm** (`@xds/cli`) or with the standalone **installer scripts** (`install.sh` / `install.ps1`). Both install the same native Rust binary; everything xds publishes to npm stays under the `@xds` scope.

### npm

```sh
npm install --global @xds/cli
xds --version
```

Or run commands directly without installing globally:

```sh
npx @xds/cli create my-app
```

`@xds/cli` is a thin launcher. The native binary comes from an optional platform package that npm selects by OS and CPU: `@xds/cli-darwin-arm64`, `@xds/cli-darwin-x64`, `@xds/cli-linux-arm64`, `@xds/cli-linux-x64`, or `@xds/cli-win32-x64` (Windows on Arm runs `win32-x64` under emulation). If optional dependencies are skipped (`npm install --omit=optional`), the launcher exits with an error naming the missing platform package. Set `XDS_BINARY` to point the launcher at a locally built binary.

### Installer script (macOS and Linux)

```sh
curl -fsSL https://raw.githubusercontent.com/kjmin-dev/xds/main/install.sh | sh
```

The script downloads the prebuilt binary for your platform from the latest [GitHub release](https://github.com/kjmin-dev/xds/releases), verifies its SHA-256 checksum, and installs it to `~/.local/bin`. If that directory is not on your `PATH`, the script prints the export line to add to your shell profile.

| Variable | Meaning | Default |
| --- | --- | --- |
| `XDS_VERSION` | Specific release version to install, such as `1.9.0` | Latest release |
| `XDS_INSTALL_DIR` | Directory where the binary is installed | `$HOME/.local/bin` |
| `XDS_DOWNLOAD_BASE` | Custom URL or local directory containing the release archives, overriding GitHub Releases | |

```sh
curl -fsSL https://raw.githubusercontent.com/kjmin-dev/xds/main/install.sh | XDS_VERSION=1.9.0 XDS_INSTALL_DIR=/usr/local/bin sh
```

Prebuilt binaries are published for macOS (arm64, x86_64), statically linked Linux (arm64, x86_64), and Windows (x86_64).

### Installer script (Windows)

In PowerShell, Windows PowerShell 5.1 or PowerShell 7:

```powershell
powershell -ExecutionPolicy Bypass -c "irm https://raw.githubusercontent.com/kjmin-dev/xds/main/install.ps1 | iex"
```

The script downloads `xds-x86_64-pc-windows-msvc.tar.gz` from the latest [GitHub release](https://github.com/kjmin-dev/xds/releases), verifies its SHA-256 checksum, installs `xds.exe` to `%LOCALAPPDATA%\Programs\xds\bin`, and adds that directory to your user `PATH`, which a new terminal reads. It needs no administrator rights. Windows on Arm runs the x86_64 build under emulation. It takes the same `XDS_VERSION`, `XDS_INSTALL_DIR` and `XDS_DOWNLOAD_BASE` variables as `install.sh`, and `XDS_NO_MODIFY_PATH=1` leaves `PATH` alone and prints the line to add instead:

```powershell
$env:XDS_VERSION = '1.9.0'; irm https://raw.githubusercontent.com/kjmin-dev/xds/main/install.ps1 | iex
```

Without the script, download the archive and its `.sha256` file from the release, check one against the other, and unpack `xds.exe` (`tar -xzf xds-x86_64-pc-windows-msvc.tar.gz`) into a directory on your `PATH`.

### From source

From a local checkout of this repository with the toolchain installed via `mise install`:

```sh
cargo install --path cli        # installs xds into ~/.cargo/bin
mise run xds -- list            # or run it without installing
mise run build:cli              # the release build, at target/dist/xds
```

### Updating xds

```sh
xds self-update --check
xds self-update
xds self-update --version 1.9.0
```

For a standalone binary installed with `install.sh`, `install.ps1`, or downloaded from GitHub Releases, `xds self-update` downloads the release archive, verifies its SHA-256 checksum, checks `--version`, and swaps the binary into place atomically. For a global `@xds/cli` install, it runs the package manager's global update command (`npm install --global @xds/cli@<version>`, or the equivalent `pnpm`/`yarn`/`bun` command) rather than modifying files inside `node_modules`. For a project-local `@xds/cli` dependency or an ephemeral `npx` cache, it reports the command to run instead.

## Commands

Every command accepts `--help`. Pass `--no-color` or set the `NO_COLOR` environment variable to disable color output. Colors are also disabled automatically when stdout is not a terminal, unless `FORCE_COLOR=1` is set.

### `xds list`

Lists the available client stacks and color themes, and marks the defaults.

```console
$ xds list
Targets
  web-react            Web                             React 19, Vite, Tailwind v4, Zag.js (default)
  web-solid            Web                             SolidJS 2, Vite, Tailwind v4, Zag.js
  web-vue              Web                             Vue 3, Vite, Tailwind v4, Zag.js
  web-svelte           Web                             Svelte 5, Vite, Tailwind v4, Zag.js
  desktop-electron     Desktop (macOS, Windows, Linux) Electron, Electron Forge (wraps a web app)
  desktop-tauri        Desktop (macOS, Windows, Linux) Tauri 2 (wraps a web app)
  desktop-gpui         Desktop (macOS)                 Rust, GPUI, GPUI Component
  mobile-react-native  Mobile (iOS, Android)           React Native, Expo
  dart-flutter         Flutter (iOS, Android)            Dart, Flutter widgets
  kotlin-compose       Kotlin (Android, iOS, Desktop)  Kotlin, Compose Multiplatform

Themes
  forest  A deep green accent on sage neutrals.
  indigo  The default. An indigo accent on cool grey neutrals. (default)
  ocean   A clear blue accent on slate neutrals.
  plum    A magenta accent on mauve neutrals.
  sunset  A burnt orange accent on warm stone neutrals.
```

### `xds create <directory>`

```text
xds create <directory> [--name <name>] [--title <title>] [--targets <a,b|all>]
                       [--theme <theme> | --theme-file <file>] [--variants-file <file>]
                       [--yes] [--dry-run] [--force]
```

When run interactively in a terminal, `xds create my-app` prompts for any options not supplied via flags:

1. The project name (text input, defaulting to the target directory name).
2. The client targets to include (multi-select list: Up and Down or `k` and `j` to move, Space to toggle, `a` to toggle all, Enter to confirm). The default targets start out selected.
3. The color theme (select list with a live preview rendered below it; see [Themes](#themes)).

Pressing Enter at every prompt creates the same project as `--yes`. Pressing Esc or Ctrl-C cancels the prompt at any point. No files are written until the final prompt is confirmed.

When all options are supplied via flags, `xds` runs without prompting:

```console
$ xds create orbit --name orbit --targets web-react,desktop-gpui --theme ocean
Created Orbit in orbit
  name     orbit
  targets  web-react, desktop-gpui
  theme    ocean
  files    85

Regenerated the token files for the ocean theme.

Next steps
  cd orbit
  mise trust
  mise install
  mise run fmt  once: the new name changes line lengths and import order
  mise run check

Run
  mise run //web:dev      Start the web app on http://localhost:5173
  mise run //desktop:dev  Start the desktop app
```

| Flag | Meaning |
| --- | --- |
| `--name` | Lowercase ASCII letters and digits, starting with a letter, up to 40 characters. Replaces `acme` across the project: crate names (`orbit-ui`), the npm scope (`@orbit/ui`), CSS custom properties (`--orbit-color-*`), and the Kotlin package (`orbit.tokens`). Kotlin and Java reserved keywords are rejected |
| `--title` | Display name used to replace `Acme`. Accepts letters, digits, spaces, and `-`, `_`, `.`. Defaults to the project name with an uppercase first letter |
| `--wrap` | Web target to include and run in the selected desktop shells |
| `--targets` | Comma-separated target IDs, or `all` for every target |
| `--theme` | Theme name. Defaults to `indigo` |
| `--theme-file` | A [theme file](#xds-check-theme-file) to start the project with, in place of `--theme`. See below |
| `--variants-file` | A [visual variant manifest](#xds-check-variants-file) validated against the project's theme and written to `design/variants.json` |
| `--yes`, `-y` | Skip interactive prompts and use defaults for any omitted flags: the project name comes from the directory name, the targets are the default targets (`web-react`, marked `(default)` in `xds list`), and the theme defaults to `indigo` |
| `--dry-run` | Print the file paths that would be written without writing anything to disk |
| `--force` | Allow scaffolding into a non-empty directory. Existing files at matching paths are overwritten, while unrelated files are left untouched |

When stdout is not a terminal (for example, in a script or CI job), there is no way to prompt interactively. In that case, `--name` and `--targets` are required unless `--yes` is passed, and the error message lists any missing flags.

What a scaffolded project contains:

- The files for the selected targets along with shared project files: `design/`, `tools/design-build/`, `mise.toml`, the CI workflow, and `docs/design-system.md`. Selecting any JavaScript target also includes the pnpm workspace configuration and `packages/tokens`. Selecting a web target also includes `packages/ui-core`. Selecting GPUI or Tauri includes the Cargo workspace configuration.
- Only the generated token files consumed by the selected targets. `design/build.json` is filtered to those outputs so `mise run tokens` does not generate files for unused stacks.
- Root configuration files trimmed to match the selection: `mise.toml` includes only the relevant tools and tasks, and the CI workflow includes only the relevant jobs.
- A project `README.md` with the run commands for the selected stacks.
- `.xds.json`, which records the creation version (`createdWith`), last writer (`xds`), project name, title, targets, theme and each selected shell’s web app for use by `xds add` and `xds theme`.

Files specific to maintaining this template repository are excluded: this repository's own README, license, contributing guide, the CLI itself, and lockfiles. Because a scaffolded project contains a custom subset of workspace packages, it needs its own lockfiles; running `mise run check` for the first time resolves dependencies and generates them.

Run `mise run fmt` once before running `mise run check` for the first time. The template source is formatted for the placeholder name `acme`; substituting a different project name can push lines past the formatter's line-length limit or change alphabetical import ordering (such as `orbit_tokens`), causing the formatting check in `mise run check` to fail until the formatter has been run. Projects that only include the Kotlin stack do not have a `fmt` task and can skip this step.

#### Starting with a theme file

`--theme-file brand.json` starts the project with the same theme file that apps using the libraries pass to `xds export-theme`, so a team that moves from the library to a scaffold keeps its brand. The file is checked as `xds check-theme` checks it against the template's tokens before anything is asked or written; if a check fails, `create` prints the failures, writes nothing and exits with 1. Checking it needs Node 22.18 or later.

- **A preset with overrides, or a full theme.** The palette takes the ramps of the file's `preset` (`indigo` when it names none), which `.xds.json` records as the project's theme. Each token the file sets is written into the token file that holds it for its section: `color.light.json` and `color.dark.json` for `light` and `dark` (a color both modes share is set in each mode's file), `size.pointer.json` and `size.touch.json`, and `base.json` for `values`. The generated files are then built from them.
- **An accent and neutral palette file.** It becomes a theme of the project's own in `design/themes/`, named after the file (`Brand Palette.json` is `brand-palette`), and the project's theme. `xds theme` can switch to a preset and back to it. A file named after a preset is refused.

`--json` adds `themeFile` and `themeTokens`, the token files the theme file changed.

When `--title` contains spaces, `Acme` inside code identifiers is replaced with the space-stripped title: `--title "Orbit Notes"` turns `AcmeTheme` into `OrbitNotesTheme` while turning `<title>Acme</title>` into `<title>Orbit Notes</title>`.

### Desktop shells

`desktop-electron` and `desktop-tauri` package a selected web app for macOS, Windows, and Linux, keeping the same routes, components, and design preview. Electron bundles Chromium; Tauri uses the OS WebView and requires the platform toolchain listed in the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/). On macOS, Tauri requires macOS 14.4 or later because the shared design preview uses `Object.groupBy` (introduced in [Safari 17.4](https://webkit.org/blog/15063/webkit-features-in-safari-17-4/)).

```sh
xds create orbit --name orbit --targets desktop-electron --wrap web-solid --yes
cd orbit
xds add desktop-tauri --wrap web-svelte
mise run //desktop-electron:dev
mise run //desktop-tauri:build
```

Each shell needs a web target. `--wrap` includes it automatically. If multiple web targets are selected, interactive creation asks which to wrap. Noninteractive creation uses the first selected web target in manifest order. Both shells may wrap the same app. The shell's `package.json` names the web workspace package in its `web` script, and `.xds.json` records that choice under `wraps`. Adding another web target preserves existing shells. To switch an existing shell, change its script and the corresponding record entry together.

The builds use Vite's production output. `mise run //desktop-electron:build` produces a Forge ZIP in the shell's `out/make`, and `mise run //desktop-tauri:build` produces the OS bundle in Cargo's release directory.

### `xds add <target>...`

Adds one or more client stacks to an existing project created with `xds create`. Run it from the project root, or pass `--project <dir>`.

```console
$ xds add kotlin-compose
Added kotlin-compose to Orbit
  59 new files
  updated: .gitattributes, .github/workflows/ci.yml, README.md, design/build.json, mise.toml

Regenerated the token files from the project's tokens.

Next steps
  mise trust
  mise install
  mise run check

Run
  mise run //kotlin:desktop  Start the Compose desktop app
  mise run //kotlin:android  Run the Compose app on Android
```

`add` compares the initial project state recorded in `.xds.json` against the template output with the new targets included, and applies the difference:

- Files belonging exclusively to the new targets are written to disk.
- Shared files affected by the new targets (such as `mise.toml` or the CI workflow) are updated in place if the project's copy still matches what `xds` originally wrote byte for byte.
- If a shared file has been modified locally, `xds` leaves it untouched, writes the updated version alongside it as `<file>.xds-new`, and lists the path under "Needs a manual merge". Reconcile the changes manually and delete the `.xds-new` file.
- `design/build.json` is merged at the JSON level rather than overwritten: any existing output paths you customized are preserved, and the new target's outputs are appended.
- Files unaffected by the new targets are never modified.
- `.xds.json` is updated with the new target list.

Because the template embeds generated token files for the default theme, `add` runs the token generator after writing the new files so that the newly added stack matches the project's current tokens and theme. If Node is not available, it notes this, and `mise run tokens` can be used to regenerate them later.

`--dry-run` reports the same comparison and writes nothing.

If a project was created with an older version of `xds`, shared files may differ from what the current version writes even without local edits. In that case, `add` flags those files for manual merge and notes which version originally created the project.

### `xds remove <target>...`

Takes one or more client stacks out of a project: the inverse of `xds add`. Run it from the project root, or pass `--project <dir>`, and pass `--dry-run` to see what it would do first.

```console
$ xds remove kotlin-compose
Removed kotlin-compose from Orbit
  95 files deleted
  updated: .gitattributes, .github/workflows/ci.yml, AGENTS.md, README.md, design/build.json, design/components.json, mise.toml
```

It compares the template's output with and without the targets, as `add` does:

- A file only the removed targets had is deleted if the project's copy is still what `xds` wrote, and the directories it leaves empty go with it. A file the project changed stays, and is listed under "Left for you to delete" (`kept` in the JSON output), since it may hold the project's own work.
- A generated token file of the removed targets is deleted whatever it holds, since `mise run tokens` writes it from the project's tokens.
- A shared file the targets had lines in is rewritten without them if the project's copy is still what `xds` wrote; otherwise the version without them is written beside it as `<file>.xds-new`. The removed targets' outputs are taken out of `design/build.json` and the rest of it stays as it is.
- Files `xds` did not write, such as `node_modules` and build output, are left in place. Run `mise install` and `pnpm install` afterwards to bring the lockfiles in line.

A project keeps at least one target, and a web target cannot go while a desktop shell runs it: remove the shell with it, or point the shell at another web app first. Removing a target and then adding it again gives the files `create` would have.

### `xds upgrade` and `xds diff`

`xds upgrade` brings a project to the template of this version of `xds`, and `xds diff` shows, file by file, what it would change. Run them from the project root, or pass `--project <dir>`.

```console
$ xds diff --name-only
M crates/shop-ui/src/components.rs
A crates/shop-ui/src/labels.rs
C crates/shop-ui/src/lib.rs
…
$ xds upgrade
Upgraded Shop from xds 1.0.1 to 1.9.0
  6 added, 65 updated, 0 deleted

Needs a manual merge. The project changed these files, and so did xds. The new version is next to each one:
  crates/shop-ui/src/lib.rs  ->  crates/shop-ui/src/lib.rs.xds-new
```

A project holds what `xds` wrote and what the project has made of it since, and the record only says which version wrote it last (`xds` in `.xds.json`). So both commands make two projects the way the record says this one was made (its name, title, targets, desktop shells and theme), one with that version and one with this one, and compare the project's files with them:

- A file the project left as that version wrote it takes this version's (`M`), and a file this version no longer writes is deleted (`D`). A file new in this version is added (`A`).
- A file the project changed keeps the project's. When this version changed it too, this version's is written beside it as `<file>.xds-new` (`C`, `conflicts` in the JSON output), as `add` and `remove` do. A file this version no longer writes, but which the project changed, stays (`K`, `kept`). A file the project deleted stays deleted unless this version changed it.
- The files the project changed and this version did not are left as they are, and counted (`own`).
- `.xds.json` then names this version. Files `xds` did not write, such as `node_modules`, are not looked at.

The other version's binary comes from its [GitHub release](https://github.com/kjmin-dev/xds/releases), checked against the checksum the release lists, as the installers check it, and kept in the user's cache directory (`~/Library/Caches/xds/releases` on macOS, `$XDG_CACHE_HOME/xds/releases` or `~/.cache/xds/releases` on Linux, `%LOCALAPPDATA%\xds\releases` on Windows) for the next time. Alongside `self-update`, this is one of the two commands that use the network, through `curl`. Without it, pass that version's binary with `--from <binary>`. A project last written by this version needs neither.

A project made with a preset theme and overrides is recorded by its preset alone, so the token files its overrides changed count as the project's own changes. A theme of the project's own, in `design/themes`, is made again from that file. After an upgrade, run `mise install`, `pnpm install` and `mise run tokens`, merge any `.xds-new` file and delete it, and run `mise run check`.

`xds diff` prints each difference from the project's file to what `upgrade` would leave, in the unified format of `diff -u`; for a conflict, it is the difference from the project's file to this version's. `--name-only` prints a letter and a path per file. With `--json`, each file has its `path`, `change` (`add`, `update`, `delete`, `conflict` or `kept`) and `diff`.

### `xds themes [name]`

Renders a terminal preview of all available themes, or of a single named theme. See [Themes](#themes).

### `xds theme [name]`

Applies a color theme to an existing project. Run it from the project root, or pass `--project <dir>`.

```console
$ xds theme sunset
Applied the sunset theme and regenerated the token files.
```

When run in a terminal without a theme name, it opens the same interactive selector and live preview used by `create`, preselecting the project's active theme.

`--dry-run` checks whether applying the theme would change any files without writing to disk.

`theme` loads theme definitions and token files from the project directory rather than the embedded binary assets. Any custom themes added to `design/themes` appear in the selector, and the preview reflects any local edits to the project's semantic color tokens. The command works in any directory containing `design/tokens/palette.json` and `design/themes`, including a checkout of this template repository.

### `xds tokens [query]`

Lists the design tokens and their resolved values: per color mode for colors, and per input device for sizes.

```sh
xds tokens                      # every token
xds tokens button.primary       # tokens whose path contains this
xds tokens --tier semantic      # palette, semantic, component, base, or extension
xds tokens --tier extension --variants xds.variants.json
```

```text
color.button.primary.background  light #4f46e5 (color.accent.default)   dark #5b5ef0 (color.accent.default)
```

Aliases are resolved to their final values, with the referenced token shown in parentheses. With `--json`, each token entry includes `path`, `type`, `tier`, `description`, `values`, and `aliases`.

When run inside a project or a checkout of this repository, `tokens` reads the local files in `design/tokens`. Elsewhere, it reads the template embedded in the binary, or you can pass `--project <dir>` to point to a project directory explicitly. `components` and `contrast` work the same way; in JSON output, the `source` field indicates `project` or `template`.

### `xds components [name]`

Lists all components and the clients that implement them, or shows the details of a single component. The list marks a component that only touch or only pointer clients have (`touch only`, `pointer only`), and the details include each way the clients differ.

```sh
xds components                              # all of them
xds components --json                       # compact summary (name, purpose, clients, reach)
xds components --full --json                # full contract for every component
xds components Button                       # options, states, tokens, and the source file per client
xds components Button --client web-react    # one client only
xds components Button --code                # with the source code
xds components Button --variants xds.variants.json  # attach project variants under extensions.variants
```

Without a component name, `--json` returns compact summary entries (`name`, `purpose`, `clients`, and optional `reach`) so agent sessions do not pull the entire component contract into context. Pass `--full` for the complete contract array, or name a single component (`xds components Button --json`) for all of its fields.

This information comes from `design/components.json`, the component contract, which records each component's purpose, options, states, accessibility notes, and the source file and symbol that implement it on each client. In a project created with `xds create`, the contract is filtered down to that project's clients.

When clients differ in ways not captured by the shared contract names, the component includes a `differences` array. Each entry specifies either explicit `clients` or an `input` (`pointer` or `touch` from `template.json`), along with a `kind`: `only` (an option or `value` present only on those clients), `system` (a part rendered by the OS outside token control), or `adapts` (input-specific presentation or behavior). Optional `option` and `value` fields narrow the scope, `behavior` names an entry of the component's `behaviors` that those clients leave to their platform and so do not test, `status: "planned"` flags unimplemented entries, and `note` explains the difference. Both `--json` and the MCP server return these entries verbatim.

### `xds contrast <foreground> <background>`

Computes the WCAG 2 contrast ratio between two colors. Each argument can be a hex color or a color token path (the leading `color.` prefix is optional).

```sh
xds contrast text.secondary background.surface
xds contrast '#84848f' '#ffffff' --min 4.5
xds contrast color.promo.text color.promo.background --variants xds.variants.json
```

```text
color.text.secondary on color.background.surface
  light #5c5c66  #ffffff  6.60:1   text 4.5 pass   large text and UI 3 pass   AAA text 7 fail
```

Color tokens are evaluated in both light and dark modes. With `--min <ratio>`, the command exits with code 1 if either mode falls below the threshold. Translucent tokens are rejected; composite the color over its background first and pass the resulting hex value.

### `xds check-theme <file>`

Checks a custom theme before applying it. It uses the same DTCG value parser, alias resolution, contrast thresholds and layered backgrounds as the token build. The checker in the binary reads local design data in an xds project or checkout, and uses the embedded release elsewhere. A versioned project requires a CLI of the same version. Use `--project <dir>` to select a project explicitly. The check runs offline with Node 22.18 or later and leaves the project and input file untouched.

For example, save this as `brand.json`. It inherits the ocean preset, uses the primary text color for light-mode field text and changes the touch control height.

```json
{
  "version": "1.9.0",
  "preset": "ocean",
  "light": { "color.field.text": "{color.text.primary}" },
  "touch": { "size.control.md": { "value": 48, "unit": "px" } }
}
```

```sh
xds check-theme brand.json
xds check-theme brand.json --variants xds.variants.json
xds check-theme brand.json --json
xds check-theme design/themes/forest.json
```

Use the version and dotted token names from `design/theme-contract.json`, generated by `mise run tokens`. Each section maps a path to its DTCG `$value` (including aliases). Set colors under `light` and `dark`, dimensions that depend on input under `pointer` and `touch`, and shared foundation tokens under `values`. An optional `react-native` section names the fonts a React Native app loaded (`"react-native": { "fonts": { "regular": "Inter_400Regular", "bold": "Inter_700Bold" } }`); only `--format react-native` reads it. With a named `preset`, any section or token can be omitted. A full theme omits `preset` and supplies every token in all five sections. Existing generated accent-and-neutral ramp files can be checked directly.

Exit code 0 means every pair passed in both modes. To see a failure, set the light field text to `"{color.field.background}"`. The command exits with 1 and reports the foreground, layered background, mode, ratio and required minimum. With `--json`, contrast failures produce `ok: false` and a `failures` list on stdout. Malformed JSON, unknown tokens or presets, invalid values and version mismatches produce an error on stderr. For older scaffolds without a versioned contract, xds derives the paths and types from their tokens and uses the running CLI version.

### `xds export-theme <file>`

Validates a theme file using the same checks as `check-theme` and, if all contrast pairings pass, exports it for a target client. The default format emits a CSS stylesheet defining custom properties scoped to the theme attribute (on the root element or any subtree). Pass `--format compose` for a Kotlin `Theme` value, `--format react-native` for a TypeScript `Theme` module, `--format gpui` for a Rust `Theme` constant, or `--format flutter` for a Dart `ThemeTokens` constant.

```sh
xds export-theme brand.json -o brand.css
xds export-theme brand.json --name checkout
xds export-theme brand.json --format compose --package com.example.app.theme -o BrandTheme.kt
xds export-theme brand.json --format react-native -o brand.ts
xds export-theme brand.json --format gpui -o src/brand.rs
xds export-theme brand.json --format flutter -o lib/brand.dart
```

The theme name defaults to the slugified filename (`Brand Theme.json` -> `brand-theme`) unless `--name` is passed. Without `--out`, output is written to stdout (or into the `css`, `kotlin`, `typescript`, `rust`, or `dart` field when `--json` is passed).

- **CSS (default):** Outside a scaffolded project, targets [the web library](web-library.md) using `--xds-*` properties, `data-xds-theme="<name>"`, and the `xds.theme` cascade layer. Inside a project, uses the project prefix (`--orbit-*`, `data-orbit-theme`) with no layer.
- **Compose (`--format compose`):** Declares `val <Name>Theme: Theme` (for example, `BrandTheme`) in `--package` (defaulting to `xds.themes`, or `<name>.themes` in a project). References `xds.tokens` from [the Compose library](compose-library.md) outside a project (`XdsTheme(theme = BrandTheme)`), or `<name>.tokens` inside a project.
- **React Native (`--format react-native`):** Exports `const <name>Theme: Theme` (for example, `brandTheme`). Imports `Theme` from [the React Native library](react-native-library.md) outside a project (`<XdsTheme theme={brandTheme}>`), or from `@<name>/tokens` inside a project. When the file has a `react-native` section, it also exports `<name>Fonts` (`brandFonts`), its `fonts`, for the provider's `fonts` prop: `<XdsTheme theme={brandTheme} fonts={brandFonts}>`.
- **GPUI (`--format gpui`):** Declares `pub const <NAME>_THEME: Theme` (for example, `BRAND_THEME`) and its colors at more contrast, `pub const <NAME>_MORE_CONTRAST: MoreContrast`. References `xds_ui::tokens` from [the GPUI library](gpui-library.md) outside a project (`xds_ui::set_theme(&brand::BRAND_THEME, cx)`, then `xds_ui::set_more_contrast(&brand::BRAND_MORE_CONTRAST, cx)`), or `<name>_ui::tokens` inside a project.
- **Flutter (`--format flutter`):** Declares `const <name>Theme = ThemeTokens(…)` (for example, `brandTheme`). Imports `package:xds_ui/tokens.dart` from [the Flutter library](flutter-library.md) outside a project (`XdsTheme(theme: brandTheme)`), or `package:<name>_ui/tokens.dart` inside a project.

If any contrast check fails, nothing is written; the command exits with code 1 and prints the same failure report as `check-theme`. Pass `--variants <file>` (or keep `design/variants.json` in a scaffolded project) to verify that the theme preserves contrast for project-defined visual variants as well.

### `xds check-variants <file>`

Validates a project-defined visual variant manifest (`design/variants.json` in a scaffolded project, or `xds.variants.json` in an app using published libraries) against the token contract and WCAG contrast requirements across light, dark, and more-contrast modes.

```sh
xds check-variants xds.variants.json
xds check-variants xds.variants.json --preset ocean
xds check-variants xds.variants.json --theme brand.json
xds check-variants xds.variants.json --all-presets --strict
```

| Flag | Meaning |
| --- | --- |
| `--theme <file>` | Check against a custom theme file instead of the project or default theme |
| `--preset <name>` | Check against a named built-in theme preset |
| `--all-presets` | Check against every built-in theme preset |
| `--strict` | Fail on warnings (such as overriding `rest.background` without overriding `hover`/`pressed` backgrounds) |
| `--project <dir>` | Project directory to read tokens from |

A manifest sets `"schemaVersion": 1`, `"contractVersion"` (matching the release train's SemVer major), optional `"extensionId"`, optional `"tokens"` (`light`, `dark`, and optional `lightContrast` / `darkContrast` for custom `color.*` DTCG tokens or `{color.*}` contract aliases — never colliding with built-in tokens or referencing `{palette.*}`), and `"components"` entries (`Button.variants` applying to both `Button` and `IconButton`, `Badge.tones`, `Banner.tones`, `Text.variants`, `Card.variants`, `Chip.variants`, and pointer-only `Tooltip.variants`), each extending a built-in or earlier custom entry. If a `Button`, `Card`, or `Chip` variant overrides `rest.background` without specifying `states.hover.background` or `states.pressed.background`, those states safely fall back to the new `rest.background` and emit a warning (failing under `--strict`).

### `xds export-variants <file>`

Validates a variant manifest as `xds check-variants` does and emits typed custom variant/tone definitions (`CustomButtonVariant`, `CustomBadgeTone`, `CustomBannerTone`, `CustomTextVariant`, `CustomCardVariant`, `CustomChipVariant`, and pointer-only `CustomTooltipVariant`) for any client or an opt-in extended A2UI catalog.

```sh
xds export-variants xds.variants.json --format web --library react -o src/variants.ts
xds export-variants xds.variants.json --format css -o src/variants.css
xds export-variants xds.variants.json --format react-native -o src/variants.ts
xds export-variants xds.variants.json --format compose --package com.example.shop -o ShopVariants.kt
xds export-variants xds.variants.json --format flutter -o lib/variants.dart
xds export-variants xds.variants.json --format gpui -o src/variants.rs
xds export-variants xds.variants.json --format swift -o ShopVariants.swift
xds export-variants xds.variants.json --format a2ui --catalog-id https://shop.example.com/a2ui/v1/catalog.json -o catalog.json
```

| Flag | Meaning |
| --- | --- |
| `--format` | `web` (default), `css`, `react-native`, `compose`, `flutter`, `gpui`, `swift`, or `a2ui` |
| `--name` | Prefix for generated wrapper types (`<Name>Variants` in Kotlin, Dart, and Swift) |
| `--library` | Web library package with `--format web`: `react` (default outside a project), `solid`, `vue`, `svelte`, or `core` |
| `--package` | Kotlin package name with `--format compose` |
| `--catalog-id` | Application-owned A2UI catalog URI, required with `--format a2ui` (must not use `https://xds.studiocyf.app/a2ui/`) |
| `--theme`, `--preset`, `--strict` | Validate against a custom theme, preset, or strict warning policy before writing |
| `--out`, `-o` | Output file path (defaults to stdout, or JSON payload field with `--json`) |

When a manifest declares custom color tokens (`needsCss: true` in `--json`), also export `--format css` on the web (`@layer xds.variants` outside a project) and import it once so `--xds-ext-color-*` custom properties respond to light, dark, and more-contrast modes.

### `xds init-variants`

Interactively (or non-interactively with `--yes`) scaffolds a WCAG-checked visual variant manifest (`design/variants.json` inside a scaffolded project, or `xds.variants.json` in a library app) and validates it against `--strict` contrast checks before writing:

```sh
xds init-variants
xds init-variants --yes --components button,badge,banner,text,card,chip,tooltip --preset emerald
xds init-variants --yes --dry-run --json
```

| Flag | Meaning |
| --- | --- |
| `--out`, `-o` | Output manifest path (defaults to `design/variants.json` in a scaffolded project, or `xds.variants.json`) |
| `--extension-id` | Extension identifier recorded in the manifest (defaults to the project directory name) |
| `--components` | Comma-separated or repeated component families to scaffold: `button`, `badge`, `banner`, `text`, `card`, `chip`, `tooltip` |
| `--preset` | Starter promotional palette preset: `amber` (default), `emerald`, `crimson`, or `cobalt` |
| `--yes`, `-y` | Skip interactive prompts and use defaults for any omitted options |
| `--force` | Overwrite an existing manifest file |
| `--dry-run` | Render and validate the manifest without writing it to disk |
| `--no-check` | Skip running the WCAG contrast validator on the generated manifest |
| `--project <dir>` | Target project directory |

The MCP server also exposes `init_variants` (dry run unless `write: true`).

### `xds doctor`

Runs a set of health checks on a project and reports each one as `ok`, `warning`, `failed`, or `skipped`:

| Check | What it verifies |
| --- | --- |
| `record` | `.xds.json` is valid and references known targets |
| `tokens` | All token files parse cleanly and every alias resolves |
| `theme` | The palette matches one of the themes in `design/themes`, and it matches the theme named in the project record |
| `components` | Every component source file listed in `design/components.json` exists on disk, and every `differences` entry names known clients, a known kind, and clients or an input |
| `api` | Every component's `api` block (`props`, `events`, types, and per-client `names`) in `design/components.json` is complete and matches its `options` |
| `node` | A Node version capable of running the token generator is available on `PATH` |
| `generated` | The generated platform token files are up to date with the token sources |
| `variants` | `design/variants.json`, when present, passes schema and WCAG contrast validation |
| `nsh` | In a project with an NSH client, the `nsh` command line tool on `PATH` is the release `Cargo.toml` pins the NSH crates at, since it builds the apps around them. Without the tool it is a warning: a Rust app needs none on the desktop, and an app in TSX needs it everywhere |

The command exits with code 1 if any check fails. Warnings do not affect the exit code.

### `xds eject <component>...`

Copies components from an installed xds library into the app as its own sources: JS/TS (`@xds/react`, `@xds/solid`, `@xds/vue`, `@xds/svelte`, `@xds/react-native`) and native channels (`swift` / `XdsUI`, `flutter` / `xds_ui`, `compose` / `io.github.kjmin-dev:xds-ui`, `gpui` / `xds-ui`). See [Eject a component (web)](web-library.md#eject-a-component) and [Eject a component (React Native)](react-native-library.md#eject-a-component). Run it from the app's directory (the one with `package.json`, `Package.swift`, `pubspec.yaml`, `build.gradle.kts`, or `Cargo.toml`), or pass `--project <dir>`.

```console
$ xds eject Dialog
Ejected from @xds/react 1.9.0 into src/components/xds
  Dialog
  3 files, their class names starting shop-

Next steps
  npm install @zag-js/dialog@2.0.0-next.4 @zag-js/react@2.0.0-next.4
  Import src/components/xds/styles.css once, after Tailwind CSS. From a stylesheet in src/:
    @import "@xds/react/tailwind.css";
    @import "tailwindcss";
    @import "./components/xds/styles.css";
  Import the components from src/components/xds instead of @xds/react.
```

Native channel examples:

```sh
xds eject Badge --library swift                         # Sources/Components/Xds/Badge.swift
xds eject Breadcrumb --library flutter                  # lib/components/xds/breadcrumb.dart + components.dart
xds eject Card --library compose --package com.app.ui   # src/commonMain/kotlin/components/xds/Card.kt, to adapt (below)
xds eject Breadcrumb --library gpui                     # src/components/xds/breadcrumb.rs + mod.rs, to adapt (below)
```

| Flag | Meaning |
| --- | --- |
| `--all` | Eject every component |
| `--list` | List the ejected components, the version each came from, and the files that differ from what was copied |
| `--dir` | Where the copies go, relative to the app. Defaults to the channel's standard directory (`src/components/xds`, `Sources/Components/Xds`, `lib/components/xds`, or `src/commonMain/kotlin/components/xds`), then to the directory recorded in `xds-eject.json` |
| `--prefix` | What the copies' class names start with in place of `xds` (web libraries only). Defaults to the app's package name, in lowercase letters and digits, then to the recorded prefix |
| `--package` | Target Kotlin package for ejected Compose files (`compose` only). Defaults to the segments after `kotlin/` in `--dir` |
| `--force` | Copy a component again and replace files in the way. The shared files the app changed stay |
| `--library` | The library to copy from (`react`, `solid`, `vue`, `svelte`, `react-native`, `swift`, `flutter`, `compose`, or `gpui`), when auto-detection is ambiguous or omitted. An app ejects from one, which `xds-eject.json` records |
| `--dry-run` | Print what would be written and write nothing |

For JS/TS libraries, the copies come from the installed package in `node_modules`, so the CLI's version does not have to match the library's. For native channels, the copies come from the CLI's embedded template at the CLI's release version with `acme` placeholders renamed to `xds` and channel-idiomatic import/package rewrites applied. Components that share a source are ejected together, and the command names them. `xds eject` never runs a package manager: it prints the install command for any npm packages the copies import that the app lacks.

Whether the copy of a native component compiles as it is depends on what it needs from its library:

| Channel | Copies |
| --- | --- |
| `flutter` | Every component's copy compiles, alone and with the others, which `mise run check:library-flutter` checks. The types of the options that `Defaults` uses, such as `ButtonVariant`, stay in the package, so an app's defaults reach its copies |
| `swift` | All but those of Card, Chip, ColorPicker, IconButton, NumberField, PinInput and SearchField, which use a type that is internal to the library |
| `compose`, `gpui` | Most do not. They use names that are `internal` to the Compose library or private to the crate, which you replace by hand |

`xds eject` says so after it writes such a copy, and `--json` has it as `caveat`.

### `xds eject diff` and `xds eject upgrade`

Compares and upgrades ejected copies recorded in `xds-eject.json` against the currently installed library (or CLI version for native channels), completely offline using the per-file SHA-256 hashes recorded when each file was ejected:

```sh
xds eject diff [--project <dir>] [--name-only] [--json]
xds eject upgrade [--project <dir>] [--dry-run] [--force] [--json]
```

- Files left unchanged locally (`M`) update automatically.
- Files edited locally whose upstream source did not change (`own`) stay untouched.
- Files edited both locally and upstream (`C`) keep the app's version and write the new upstream file beside it as `<file>.xds-new` (or overwrite in place with `--force`).
- Removed upstream files are deleted if unchanged locally (`D`), or kept if modified locally (`K`).

The MCP server exposes `eject`, `ejected`, `eject_diff`, and `eject_upgrade` (all write operations default to dry run unless `write: true`).

### `xds a2ui catalog [name]`

Describes one of the [A2UI](https://a2ui.org/) catalogs, the documents an agent writes A2UI messages from to have an app draw the xds components: `core` (the components every client has, the default), `pointer` or `touch`. It prints the catalog's ID and its components; `--json` prints the document itself, to give an agent.

```sh
xds a2ui catalog
xds a2ui catalog pointer --json > pointer.json
xds a2ui catalog --only Card,Text,Button --json > approval.json
xds a2ui catalog --variants xds.variants.json --catalog-id https://shop.example.com/a2ui/v1/catalog.json --json > catalog.json
```

The built-in catalogs are compiled into `xds` and are the documents served at their IDs, so without `--variants` the command reads no project and needs no network. Passing `--only <COMPONENT,...>` narrows `components` and trims the `## Accessibility` bullets in `instructions` to the selected components, recording `x-xds-subset` metadata (and accepts an optional application-owned `--catalog-id`). Passing `--variants` and `--catalog-id` extends visual variants on the `core` or `pointer` catalog under your application's own catalog URI (rejecting any URI under `https://xds.studiocyf.app/a2ui/`). [A2UI for React](a2ui-react.md) says how an app draws what an agent sends.

### `xds a2ui validate [file]`

Checks the A2UI messages an agent wrote, before an app draws them: a JSON list of messages, a message a line, or `-` for standard input. A renderer checks a message as it takes it; this is the same question from a terminal, for an agent that is being written or a model that is being tried against a catalog.

```sh
xds a2ui validate surface.json
my-agent --dry-run | xds a2ui validate - --json
xds a2ui validate surface.json --catalog approval.json --strict
```

It holds a stream to three things, in the order an agent gets them wrong:

| Held to | Findings | Severity |
| --- | --- | --- |
| The messages | `envelope` (not one of A2UI 1.0's messages), `unknown-surface`, `duplicate-surface`, `unknown-catalog`, `unknown-component` (with the catalog that has it), `component-id` (not an identifier), `schema` (a prop the catalog does not give the component, or a value of the wrong kind) | error |
| The surface | `missing-root`, `missing-child`, `cycle`, `unknown-function` (with the catalog that has it); `unreachable` | error; warning |
| The design system | `rule` (what a component's purpose asks: one `primary` Button a view, two to five choices in a SegmentedControl, no action on a Menu's trigger), `literal-value` (a value a person changes, given as a literal with no action either, so that nobody can change it), `unread-value` (an action whose event has a value, such as which item was chosen, with no path for it, so that the agent is not told) | warning |

Each finding has a JSON pointer into the messages and says what to write instead. The command exits with 1 when it finds an error, and with `--strict` when it finds a warning; `--json` prints `{ "valid", "errors", "warnings", "findings": [{ "severity", "code", "path", "surfaceId", "componentId", "component", "message" }] }` either way.

The built-in catalogs, A2UI's basic catalog and its common types are compiled into `xds`, so the command reads no project and needs no network. `--catalog <file>` adds a catalog the surfaces may name beside them: the document of an extended or a narrowed catalog, as `xds a2ui catalog --json` prints it. The rules come from the `a2ui` entries of the component contract (`rules`, `view`, `value`, `shows` and `carries`), so a component's purpose and its check are written in one place.

### `xds a2ui examples [name]`

Lists the example streams: the recorded cases of the A2UI extension, each one a list of messages that A2UI's renderer draws and `xds a2ui validate` passes. `--json` prints them, to put beside a catalog in an agent's prompt.

```sh
xds a2ui examples
xds a2ui examples --only Table,Select --json
xds a2ui examples booking --json
```

`--only <COMPONENT,...>` keeps the examples that draw at least one of the components.

### `xds a2ui mcp-app`

Writes the page a server serves as an MCP App (`text/html;profile=mcp-app`) to draw A2UI surfaces with xds. It is the one page `@xds/a2ui-react` publishes (`mcp-app.html`), from the package the project installs, with the app's options written into it: the app and its stylesheets are in the document itself, since a host draws an MCP App in a sandbox and fetches nothing the page names. [A2UI for React](a2ui-react.md#an-mcp-app) says what the app does there.

```sh
xds a2ui mcp-app --out mcp-app.html
xds a2ui mcp-app --only Card,Text,Button --title "Approval" --out approval.html
xds a2ui mcp-app --template --out src/mcp-app.html
```

| Flag | Meaning |
| --- | --- |
| `--name <catalog>` | The catalog whose components the page draws (`core`, `pointer`, or `touch`; defaults to `core`) |
| `--only <COMPONENT,...>` | Draw only these components: the app registers the narrowed catalog, as `subsetXdsCatalog` makes it |
| `--catalog-id <uri>` | The application's own ID for the catalog narrowed with `--only` |
| `--actions <how>` | How a press on a surface reaches the agent: `auto` (the default: a tool call where the host passes them on, a message where it does not), `tool` or `message` |
| `--title <title>` | HTML document `<title>` (defaults to `xds MCP App`) |
| `--resource-uri <uri>` | Resource URI recorded in `--json` metadata (defaults to `ui://xds/app`) |
| `--project <dir>` | The project that installs `@xds/a2ui-react` (defaults to the current directory). The package is found as Node finds it, there or above |
| `--template` | Write a page that imports `@xds/a2ui-react/mcp-app` instead, for an app that bundles its own. A host cannot draw it until it is bundled into one file |
| `--out <path>` | Write the page to a file instead of printing it to stdout |

The page is the whole app, over a megabyte: with `--out`, `--json` describes it (`package`, `bytes`, `options`, `file`) without printing it again.

### `xds self-update`

Checks for a newer release of the `xds` CLI (and its embedded MCP server) and updates it in place.

```sh
xds self-update --check
xds self-update --dry-run
xds self-update
xds self-update --version 1.9.0
```

| Flag | Meaning |
| --- | --- |
| `--check` | Only check whether a newer release is available, without updating |
| `--dry-run` | Print what would change (the install method, target version, and path or command) and change nothing |
| `--version <version>` | Install a specific release version instead of the latest release |

Standalone binaries are downloaded from GitHub Releases (or from `XDS_DOWNLOAD_BASE`, a URL or local directory), verified against their `.sha256` checksum and `--version` output, and replaced atomically (on Windows, the running `xds.exe` is renamed to `xds.exe.old` before moving the new binary into place). Installations launched through `@xds/cli` are detected automatically: a global install updates through its package manager, while a project-local dependency or ephemeral `npx` run never mutates `node_modules` and reports the exact command to run instead.

### `xds mcp`

Starts a [Model Context Protocol](https://modelcontextprotocol.io) server communicating over stdin and stdout. See [For scripts and agents](#for-scripts-and-agents).

## For scripts and agents

### JSON output

Every command accepts `--json`. When passed, the command writes a single JSON document to stdout with no other output and never prompts interactively (`create` behaves the same as when stdout is not a terminal).

```sh
xds list --json
xds create my-app --name orbit --targets web-react --dry-run --json
xds tokens color.text --json
```

Errors are written to stderr as a single JSON document:

```json
{ "error": { "kind": "error", "message": "There is no theme \"nope\". Themes: forest, indigo, ocean, plum, sunset" } }
```

`kind` is `error`, `usage` (for invalid arguments), or `cancelled`. A failing check (`doctor`, `check-theme`, `export-theme`, `check-variants`, `export-variants` or `contrast --min`) is treated as a normal result rather than an error: it is written to stdout with `"ok": false`.

### Exit codes

| Code | Meaning |
| --- | --- |
| 0 | The command succeeded |
| 1 | The command failed, or a check did not pass |
| 2 | Invalid command-line arguments |
| 130 | An interactive prompt was cancelled with Esc or Ctrl-C |

### AGENTS.md

This repository includes an `AGENTS.md` file that documents the design system rules for coding agents, along with a `CLAUDE.md` file that imports it. `xds create` writes both files into each generated project, tailoring `AGENTS.md` to list only the clients included in that project.

### Agent skill

`skills/xds` provides a skill in the [Agent Skills](https://agentskills.io) format. It shows coding agents how to use the CLI commands above and includes task-specific guides for scaffolding and themes, tokens, components, and verifying UI changes.

```sh
npx skills add kjmin-dev/xds
```

In Claude Code, this repository can also be added directly as a plugin marketplace:

```text
/plugin install xds --marketplace kjmin-dev/xds
```

### MCP server

`xds mcp` exposes the CLI commands as MCP tools for agents that cannot run shell commands directly. It communicates over stdio and is built on `rmcp`, the official Rust SDK.

With the `xds` CLI installed:

```sh
claude mcp add xds -- xds mcp
```

```json
{ "mcpServers": { "xds": { "command": "xds", "args": ["mcp"] } } }
```

Or without installing first, via npm (`@xds/cli@latest` always picks up the latest published release):

```sh
claude mcp add xds -- npx -y @xds/cli@latest mcp
```

```json
{ "mcpServers": { "xds": { "command": "npx", "args": ["-y", "@xds/cli@latest", "mcp"] } } }
```

| Tool | Description |
| --- | --- |
| `list` | Lists the available targets and themes |
| `tokens` | Lists design tokens, optionally filtered by `query` and `tier` |
| `components` | Lists all components as compact summaries (`name`, `purpose`, `clients`, `reach`), or full contracts when `full` is true |
| `component` | Returns the details for a single component, including source code when `code` is true |
| `contrast` | Computes the contrast ratio between two colors or color tokens |
| `doctor` | Runs project health checks |
| `create`, `add`, `remove`, `theme` | Scaffolds a project, adds or removes targets, or applies a theme |
| `upgrade` | Brings a project to the server's version of xds, as `xds upgrade` does; its report lists what would change |
| `eject`, `ejected` | Copies components from an app's `@xds/react`, `@xds/solid`, `@xds/vue`, `@xds/svelte`, or `@xds/react-native` into the app, or lists what was ejected |
| `check_theme` | Checks a theme file against the token contract and every contrast pairing, as `xds check-theme` does (accepts optional `variants`) |
| `export_theme` | Checks a theme file and returns it for a client, in `format` `css`, `compose`, `react-native`, `gpui`, `flutter` or `swift`, as `xds export-theme` does; writes to `out` only with `"write": true` |
| `check_variants` | Checks a visual variant manifest against the token contract and WCAG contrast rules, as `xds check-variants` does |
| `export_variants` | Checks a visual variant manifest and exports `web`, `css`, `react-native`, `compose`, `flutter`, `gpui`, `swift`, or `a2ui`, as `xds export-variants` does; writes to `out` only with `"write": true` |
| `a2ui_catalog` | Returns an A2UI catalog of the components (`core`, `pointer` or `touch`), optionally narrowed with `only` or extended when `variants` and `catalog_id` are supplied |
| `a2ui_validate` | Checks A2UI `messages` (a list, or the text an agent wrote) against the catalogs, the surface's tree and the design system's rules, as `xds a2ui validate` does, with any `catalogs` given beside the built-in ones; returns the findings, each with a path and what to write instead |
| `a2ui_examples` | Returns the example A2UI streams, each one valid, by `name` or for `only` some components |
| `a2ui_mcp_app` | Describes the page a server serves as an MCP App, from the `@xds/a2ui-react` that `project` installs, with `only`, `catalog_id` and `actions` as its options; writes it to `out` only with `"write": true`, since the page is over a megabyte. With `template`, returns a page for the app's own bundler |
| `self_update` | Checks whether a newer release of the `xds` CLI and MCP server is available, and updates it when `"write": true` (setting `restartRequired: true` so the client knows to restart the server) |

Each tool returns the same JSON payload as the corresponding CLI command with `--json`. `create`, `add`, `remove`, `upgrade`, `theme`, `eject`, `export_theme`, `export_variants` and `self_update` run in dry-run mode unless `"write": true` is passed. The read-only tools accept an optional `project` directory; when omitted, they inspect the server's working directory, or fall back to the embedded template if the working directory is not a project.

Agents with shell access do not need the MCP server; running the CLI commands with `--json` produces identical output.

## Targets

| Id | Runs on | Stack | Paths |
| --- | --- | --- | --- |
| `web-react` | Web | React 19, Vite, Tailwind v4, Zag.js | `apps/web`, `packages/ui`, and the shared `packages/ui-core` |
| `web-solid` | Web | SolidJS 2, Vite, Tailwind v4, Zag.js | `apps/web-solid`, `packages/ui-solid`, and the shared `packages/ui-core` |
| `web-vue` | Web | Vue 3, Vite, Tailwind v4, Zag.js | `apps/web-vue`, `packages/ui-vue`, and the shared `packages/ui-core` |
| `web-svelte` | Web | Svelte 5, Vite, Tailwind v4, Zag.js | `apps/web-svelte`, `packages/ui-svelte`, `.pnpmfile.cjs`, and the shared `packages/ui-core` |
| `desktop-electron` | macOS, Windows, Linux | Electron and the selected web app | `apps/desktop-electron` |
| `desktop-tauri` | macOS, Windows, Linux | Tauri 2 and the selected web app | `apps/desktop-tauri` |
| `desktop-gpui` | macOS | Rust, GPUI, GPUI Component | `apps/desktop`, `crates/acme-ui`, `crates/acme-tokens` |
| `mobile-react-native` | iOS, Android | React Native, Expo | `apps/mobile`, `packages/ui-native` |
| `kotlin-compose` | Android, iOS, desktop | Kotlin, Compose Multiplatform | `kotlin` |
| `dart-flutter` | Android, iOS | Dart, Flutter widgets | `flutter` |

The JavaScript targets share `packages/tokens` and the root pnpm workspace configuration. Their packages type-check with tsrs, an experimental Rust port of TypeScript 7.1 that also runs oxlint's type-aware rules, while editors keep TypeScript's own language server, pointed at the root `typescript` package. The two are exact pins that move together: `tools/check-tsrs.ts`, which comes with the workspace configuration, fails `mise run check:js` while they differ. The Vue packages check their `.vue` files with vue-tsc instead, on typescript-native-bridge from the `vue` catalog, which keeps the TypeScript 6 API that vue-tsc and Vite's compiler for `.vue` files need. The Svelte packages type-check with svelte-check instead, on the same TypeScript 7 under the catalog's `@typescript/native` alias; `web-svelte` brings `.pnpmfile.cjs`, which gives svelte-check the TypeScript 6 it still reads `.svelte` files with. The web targets also require the shared group `ui-core`, which is `packages/ui-core`: the prop types, class recipes, and stylesheet that the web libraries share, and the behavior tests that every web library runs. The web libraries take their behavior from Zag.js 2, a prerelease, so every `@zag-js` package is pinned to the same exact version. Every project must include at least one target. A desktop shell requires one of the four web targets.

The web targets can be combined in one project. Each has its own app directory, dev server port (5173 for `web-react`, 5174 for `web-solid`, 5175 for `web-vue`, 5176 for `web-svelte`), and `mise` alias (`//web`, `//web-solid`, `//web-vue`, `//web-svelte`), so `--targets all` creates the web apps side by side. `mise run compare:previews` compares the design previews of every web app in a project with each other, and has nothing to compare with one.

`web-react` is the default target: `xds create --yes` without `--targets` creates a project with it alone, and the interactive list starts with it selected. `xds list` marks it `(default)`, and `xds list --json` gives each target a `default` field.

## Themes

A theme is a JSON file in `design/themes` defining an accent color ramp and a neutral color ramp. Applying a theme replaces those two ramps in `design/tokens/palette.json`. Because semantic and component color tokens reference palette steps via aliases (`{palette.accent.600}`), they pick up the new colors automatically without being edited.

`xds themes` renders a side-by-side light and dark UI preview in the terminal for each theme, showing a sample page with a card, primary and secondary text, primary and secondary buttons, a link, an accent badge, the four status colors, and color swatches for the accent and neutral ramps. `xds` resolves the token alias chain itself (from component tokens to semantic tokens to palette steps), so rendering the preview does not require running the Node token generator.

In the interactive theme selector used by `xds create` and `xds theme`, the preview updates immediately as you move through the list.

- The preview uses 24-bit truecolor ANSI escapes by default. In macOS Terminal.app, it falls back to the 256-color palette unless `COLORTERM=truecolor` is set.
- In terminals narrower than 80 columns, the light and dark previews stack vertically. In short terminal windows, the preview compacts to a single line per mode plus the two color ramps.
- When color output is disabled (`--no-color`, `NO_COLOR`, or non-TTY stdout), the command prints a plain-text table of hex color values.
- To capture the colored ANSI preview to a file, run `FORCE_COLOR=1 xds themes > themes.ansi`.

When applying a theme that differs from the one currently in the palette, `xds`:

1. Updates `design/tokens/palette.json` using the same layout produced by `tools/design-build`. `xds theme ocean` and `mise run theme ocean` produce identical files.
2. Regenerates the platform token files by running `node tools/design-build/src/build.ts`, if `node` 22.18 or newer is on `PATH`.

If a compatible Node version is not available, step 2 is skipped and `xds` notes that the generated files are out of date. Running `mise run tokens` in the project regenerates them. This also happens when `node` points to a mise shim and the project's `mise.toml` has not been trusted yet; run `mise trust` first.

If the token generator rejects a theme (for example, because a color pairing falls below its contrast threshold), `xds theme` restores the previous palette and leaves the project unchanged.

## How the template is filtered

`template.json` at the repository root defines which paths belong to which client stack:

| Key | Meaning |
| --- | --- |
| `placeholder` | Placeholder project name used in the template (`acme`, `Acme`). Its uppercase form (`ACME`) is also replaced |
| `defaultTheme` | Theme whose color ramps are stored in `design/tokens/palette.json` in the template repository |
| `exclude` | Repository paths that stay in this template repository and are never embedded in the binary |
| `common` | Paths included in every generated project |
| `shared` | Named groups of paths shared by multiple targets, such as `js-workspace` |
| `targets` | Per-stack definitions: `id`, `default` (`true` for a target that `create --yes` includes and the interactive list starts with selected; at least one target is a default), `title`, `stack`, `platforms`, `input` (`pointer` or `touch`: the input its components are designed for, which `differences` in the component contract can name), `paths`, `requires` (names of `shared` groups), `outputs` (kinds of generated token files the stack reads, matching the keys of `design/build.json`), `format` (the command that formats its code, if any), and `run` (commands shown after `create`) |

Shared configuration files use conditional comment blocks to include lines only when specific targets are selected. A comment line `@if <names>` opens a block and `@endif` closes it. Each name is a target ID or the name of a `shared` group:

```toml
[tools]
node = "26.13.1"
# @if js-workspace
pnpm = "12.19.0"
# @endif
# @if desktop-gpui
rust = { version = "1.100.0", components = "rustfmt,clippy" }
# @endif
```

- A conditional block is kept when any of its listed targets is selected, or when any selected target lists one of its `shared` groups in `requires`. The marker lines themselves are stripped from the generated project.
- Name the `shared` group when a block serves everything that uses the group, such as the pnpm version for `js-workspace`, so that a new target requiring the group gets the block without the marker being changed. Name targets when a block is about those targets themselves. No name may be both a target ID and a `shared` group.
- Blocks can be nested and can wrap individual elements inside multi-line arrays.
- Each marker must occupy its own full comment line. `#`, `//`, `<!-- -->`, and `/* */` comment styles are supported; `cli/src/markers.rs` lists them.
- `@if template` marks lines needed only in this repository, such as the `cli` workspace member and the CLI's CI job. `template` is never selected in generated projects.
- A marker that references an unknown target ID or `shared` group is an error, and the test suite renders every combination of targets so a typo cannot silently drop a block.

Within this repository, marker lines act as ordinary comments so every block remains active.

Files under `cli/overlay` are written over the generated project root with the same conditional block filtering and placeholder renaming. That is where the generated project's `README.md`, `AGENTS.md`, and `CLAUDE.md` come from.

`design/components.json` is cut down like `design/build.json`: a project gets the components its clients have, each with the source files of those clients only, only the `differences` that concern one of them, and without the template's `a2ui` catalog metadata.

Binary files (detected by a NUL byte within the first 8 KB) are copied verbatim.

## Adding a client stack

1. Add the client code, using the `acme` placeholder for names in both file contents and file paths.
2. If the stack consumes a new format of generated token file, add an emitter to `tools/design-build` and an entry to `design/build.json`.
3. Add a target entry to `template.json`: its `input`, its `paths`, the `shared` groups it `requires`, the `outputs` it reads, and its `run` commands. Include a `format` command if the stack has a formatter enforced by `mise run check`.
4. Wrap any stack-specific additions to the shared root files (`mise.toml`, `.github/workflows/ci.yml`, `.gitignore`, `.gitattributes`, `Cargo.toml`, `pnpm-workspace.yaml`, `cli/overlay/README.md`) in `@if <id>` blocks. Blocks marked with a `shared` group the stack requires, such as `@if js-workspace`, already include it.
5. List the stack's components in `design/components.json`, with the source file and the symbol of each.
6. Run `cargo test -p xds`. The tests fail if any repository file belongs to no target, shared group, `common`, or `exclude`; if any conditional marker is unbalanced or references an unknown target or shared group; or if `mise.toml` or `Cargo.toml` is not valid TOML for any combination of targets. Add the new target's expectations to `shared_files_are_valid_for_every_combination_of_targets` in `cli/src/tests.rs`.

No Rust code changes are needed when adding a stack that follows this structure.

## Releasing

The release train uses the version in `cli/Cargo.toml` for the CLI, the generated theme contract and every library package. Run `mise run tokens` after changing that version: it writes the version into the theme contract, into `npm/web/consumer/brand.json`, the theme file of the consumer checks (a theme file names the contract version it was written for), and into the versions the guides tell an app to install (`npm/release-docs.ts` lists the places), and `mise run check:generated` fails while one of them names another. Each change that lands adds its channel-labelled entry as a file of its own in `changes/` ([changes/README.md](../changes/README.md)), never in `CHANGELOG.md`, so that pull requests open at the same time do not conflict over it. Before tagging, `mise run release:changelog` writes those entries into the root `CHANGELOG.md` under a heading with the version of `cli/Cargo.toml`, such as `## 1.2.0`, ordered by topic, and deletes their files; commit that with what `mise run tokens` wrote. The tag workflow requires one nonempty section with the exact version and publishes that section as its release notes. A prerelease tag produces a GitHub prerelease and uses npm’s `next` tag.

Push the matching tag when the release is ready.

```sh
git tag v1.2.0
git push origin v1.2.0
```

`.github/workflows/release.yml` builds release binaries for five targets (`aarch64-apple-darwin`, `x86_64-apple-darwin`, `x86_64-unknown-linux-musl`, `aarch64-unknown-linux-musl`, `x86_64-pc-windows-msvc`), attaches `xds-<target>.tar.gz` plus its `.sha256` checksum to the GitHub release, and packages them as `@xds/cli` with its five optional platform packages (`@xds/cli-darwin-arm64`, `@xds/cli-darwin-x64`, `@xds/cli-linux-arm64`, `@xds/cli-linux-x64`, `@xds/cli-win32-x64`) in the `cli-npm` job.

Once the consumer checks pass, the same workflow publishes the CLI npm packages and the platform libraries:

- **npm (trusted publishing, or `NPM_TOKEN`):** CLI (`@xds/cli` and its five platform packages), web and React Native packages under `@xds`, and the A2UI extension for React, published in dependency order by `npm/publish.ts`, with provenance, by [trusted publishing](#trusted-publishing-on-npm). A package npm does not yet let the workflow publish, as one npm does not have yet, publishes with `NPM_TOKEN` (a token that can publish without OTP), which npm stops taking for publishing in January 2027.
- **Maven Central (`MAVEN_CENTRAL_USERNAME`, `MAVEN_CENTRAL_PASSWORD`, `SIGNING_KEY`, `SIGNING_PASSWORD`):** Compose library under `io.github.kjmin-dev`, uploaded by `maven/upload.ts`. `SIGNING_KEY` is an ASCII-armored PGP private key whose public half is uploaded to a public key server.
- **crates.io (`CARGO_REGISTRY_TOKEN`):** GPUI crates, published by `crates-io/publish.ts` (requires a token scoped to `publish-new` and `publish-update`).
- **pub.dev (no secret):** Flutter package `xds_ui`, published by `pub-dev/publish.ts` with the token GitHub issues the job for pub.dev (automated publishing, which the package's admin page allows for this repository and the tag pattern `v{{version}}`). pub.dev creates a package only for a person, so the first version is published by hand ([the Flutter library](flutter-library.md#how-the-package-is-published)).

Each publisher skips versions already present in its registry, so a partially failed release can be safely retried.

### Trusted publishing on npm

npm publishes a package from this repository's release workflow when the package's settings name the workflow as a trusted publisher. In a job with the `id-token: write` permission, GitHub issues an ID token for npm that names the repository and the workflow file; `npm/publish.ts` exchanges it with npm for a token that may publish that one package for an hour, and publishes it with provenance. No secret is involved. npm stops taking `NPM_TOKEN` for publishing in January 2027, so every package moves to trusted publishing before then.

npm sets a trusted publisher only on a package it has, so a new package's first version publishes with `NPM_TOKEN`, and the rehearsal warns for each package that still does. To set one up, a maintainer with two-factor authentication, on each package's **Settings > Trusted publishing** page on npmjs.com, or with npm 11.15 or later:

```sh
for name in cli cli-darwin-arm64 cli-darwin-x64 cli-linux-arm64 cli-linux-x64 cli-win32-x64 tokens core react solid vue svelte react-native a2ui-react; do
  npm trust github "@xds/$name" --repository kjmin-dev/xds --file release.yml --allow-publish --yes
  sleep 2
done
```

The organization or user is `kjmin-dev`, the repository `xds`, the workflow `release.yml`, with no environment, and the configuration allows `npm publish`: one that allows only `npm stage publish` would hold every release until someone approves it. npm drops a configuration that has not published within two days, so set it up just before pushing a release's tag, and check it first with a rehearsal. Once every package has published by trusted publishing, set each one's **Settings > Publishing access** to **Require two-factor authentication and disallow tokens**, and delete the `NPM_TOKEN` secret.

### Rehearsing a release

Trigger the release workflow manually before tagging a release or after rotating secrets:

```sh
gh workflow run release.yml --ref main
```

A manual dispatch (or **Actions > Release > Run workflow**) rehearses the release at the version in `cli/Cargo.toml`. Every job runs end to end—building all five CLI binaries and running the full consumer checks (including Android emulator and iOS)—without creating or publishing anything:

- npm packs every package, and each must have a way to be published: npm exchanges the job's ID token for a token that may publish it, which is never used, or else accepts `NPM_TOKEN`. A package that still needs `NPM_TOKEN` is shown as a warning.
- The Compose bundle is signed with `SIGNING_KEY`, validated by Maven Central (namespace and PGP key server lookup), and then dropped.
- Cargo packages the GPUI crates and verifies publish permissions for `CARGO_REGISTRY_TOKEN`.
- pub validates the Flutter package, pub.dev must already have it, and GitHub must issue the job a token for pub.dev. pub.dev accepts that token only from a tag's push, so the rehearsal cannot have it accepted.
- The GitHub release job summary previews the release notes and artifacts that a tag push would publish.

The dry run fails if any required secret is missing or rejected, listing each failure. Without a section for the version in `CHANGELOG.md`, the rehearsal warns and previews the entries in `changes/` instead.
