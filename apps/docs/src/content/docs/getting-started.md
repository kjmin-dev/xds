---
title: Getting started
description: Use xds as published component libraries or scaffold a standalone project with the xds CLI.
---

You can adopt xds in two ways:

- **As a library** — Install the published component packages for an existing app on [Web](/libraries/web/), [React Native](/libraries/react-native/), [Compose Multiplatform](/libraries/compose/), [GPUI](/libraries/gpui/), or [Flutter](/libraries/flutter/) (plus [`@xds/a2ui-react`](/libraries/a2ui-react/) for [A2UI](https://a2ui.org/) agent surfaces on React). On the four web libraries, `xds eject` can also copy individual components into your source tree while keeping the rest on the package. See [xds as a library](/libraries/overview/) for customization layers and versioning.
- **As a project template** — Run `xds create` to copy the design tokens, component libraries, and starter apps for your chosen targets into a repository you own and edit directly.

## Create a project

Install the `xds` CLI on macOS or Linux with the installer script (see [Install xds](/cli/install/) for source builds and checksums):

```sh
curl -fsSL https://raw.githubusercontent.com/kjmin-dev/xds/main/install.sh | sh
```

On Windows, in PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -c "irm https://raw.githubusercontent.com/kjmin-dev/xds/main/install.ps1 | iex"
```

Then scaffold a new project:

```sh
xds create my-app
```

By default, `xds` prompts for a project name, the targets to include, and a color theme, starting from the defaults (the directory name, `web-react`, and `indigo`). Pass flags to skip the prompts (including `--theme-file` to start from a custom theme file), or pass `--yes` to accept all defaults:

```sh
xds create my-app --name orbit --targets web-react,kotlin-compose --theme ocean
xds create my-app --name orbit --targets web-react --theme-file brand.json
xds create my-app --yes
```

Available targets:

| Target | Runs on | Stack |
| --- | --- | --- |
| `web-react` | Browsers | React 19, Vite, Tailwind v4, Zag.js |
| `web-solid` | Browsers | SolidJS 2 (release candidate), Vite, Tailwind v4, Zag.js |
| `web-vue` | Browsers | Vue 3, Vite, Tailwind v4, Zag.js |
| `web-svelte` | Browsers | Svelte 5, Vite, Tailwind v4, Zag.js |
| `desktop-electron` | macOS, Windows, Linux | Electron (wraps a web target) |
| `desktop-tauri` | macOS, Windows, Linux | Tauri 2 (wraps a web target) |
| `desktop-gpui` | macOS | Rust, GPUI, GPUI Component |
| `mobile-react-native` | iOS, Android | React Native, Expo |
| `kotlin-compose` | Android, iOS, desktop | Kotlin Multiplatform, Compose Multiplatform |
| `dart-flutter` | Android, iOS | Dart, Flutter widgets |

Multiple web targets can live in the same project; each gets its own app directory, dev port, and `mise` alias.

## Run it

The project uses [mise](https://mise.jdx.dev) to pin toolchains and run tasks:

```sh
cd my-app
mise trust
mise install
mise run fmt
mise run check
```

Run `mise run fmt` once before the first `mise run check`—replacing the placeholder name changes line lengths and import order. When a web target is included, `mise run check` runs component behavior tests in Google Chrome, so Chrome needs to be installed. When `mobile-react-native` is included, it also bundles the Expo app for iOS and Android and verifies that native packages match the Expo SDK versions. `xds create` prints the dev command for each selected target (for example, `mise run //web:dev`).

Every starter app includes a design preview screen showing all tokens and components together.

## Customize the design

1. Edit the token JSON files under `design/tokens`, or switch themes with `xds theme <name>`.
2. Run `mise run tokens` to regenerate the platform files. The build fails if a token is malformed or if any color pairing drops below its WCAG contrast threshold.
3. Commit both the token sources and the generated files.

## Next steps

- [Why xds](/why-xds/) — mixed-stack use cases, alternatives, and verification boundaries.
- [xds as a library](/libraries/overview/) — install and customize published packages without scaffolding.
- [Commands](/cli/commands/) — full reference for `xds` commands and flags.
- [How it fits together](/design-system/overview/) — token tiers, platform architecture, and the component contract.
- [Colors](/tokens/colors/) — all semantic and component color tokens in light and dark modes.
