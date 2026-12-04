# Contributing

## Setup

Install [mise](https://mise.jdx.dev) to set up the toolchain and run the test suite:

```sh
mise install
mise run setup
mise run check
```

`mise run setup` has git remember how you resolved a conflict and resolve it the same way when it comes back, as it does in each step of a rebase (`git rerere`).

`mise run check` runs the same checks as CI, so make sure it passes locally before opening a pull request. The GPUI desktop checks require macOS, the Kotlin checks download Gradle and the required Android SDK components on their first run, and the web components' behavior tests run in the installed Google Chrome. The libraries' consumer checks run last (`mise run check:libraries`): they install the built packages in new apps, which take the rest of their dependencies from the npm registry and Maven repositories, so they need the network and take several minutes.

## Guidelines for changes

- After editing tokens, run `mise run tokens` and commit the generated files along with your changes. CI fails if the generated output is out of date.
- Keep the component set in sync across all clients. If you add a component, variant, or tone, add it under the same name to every library (`packages/ui`, `packages/ui-solid`, `packages/ui-vue`, `packages/ui-svelte`, `packages/ui-native`, `crates/acme-ui`, `kotlin/ui`, and `flutter/ui`) as well as each client's design preview. TopBar, TabBar, and BottomSheet are only implemented on the three touch clients, and Tooltip and Sidebar only on the pointer clients (the four web clients and GPUI).
- The web apps share one design preview, written as typed data in `packages/ui-core/src/preview` and drawn by a small renderer in each web library. Show a web component there once, not in each app, and add it to each renderer's `COMPONENTS`; [its README](packages/ui-core/src/preview/README.md) explains the data and what a renderer for another framework needs.
- On the web, the libraries share `packages/ui-core` and must look and behave the same. The React, Solid, Vue, and Svelte libraries take their classes and CSS from `packages/ui-core`, which imports no framework so that a library for another framework can reuse it. Their overlays and composite controls take their behavior from Zag.js; their selection controls and fields are native inputs. Change the look of a web component in `packages/ui-core`, and compare the design previews of every web library in light and dark mode.
- Define component colors as tokens rather than hardcoding values. Each component reads its colors from a dedicated group in `color.light.json` and `color.dark.json`, and every foreground/background pairing it renders must be registered in `tools/design-build/src/contrast.ts`.
- Do not edit theme color values by hand. `design/themes/indigo.json` is the reference theme, and the other themes are generated from it by `tools/design-build/src/make-theme.ts`. The script preserves the relative luminance of each step so that all contrast ratios hold. To add a new theme, run that script with a target hue; the test suite checks every file in `design/themes` against all contrast pairings.
- Mark files and code blocks that apply only to specific clients. `template.json` maps paths to clients, and shared files wrap client-specific lines in `@if <names>` and `@endif` comments, where a name is a target or a shared unit such as `js-workspace`. `xds create` relies on both mechanisms (see [docs/cli.md](docs/cli.md) for details), and `cargo test --package xds` scaffolds a project for each client to verify that no unexpected files or markers remain.
- Check the design preview manually. Open the preview in both light and dark modes on every client you touch. Flutter CI compares Linux goldens. Record updated images with `mise run //flutter:goldens`. For Compose, `mise run //kotlin:render` renders preview images to `kotlin/build/preview`. On the web, `mise run compare:previews` compares the previews of every web app in the project pixel by pixel, every section and every open overlay, in both modes.
- Test how an interactive web component behaves. The files of `packages/ui-core/test/behavior/` check the keyboard, focus, and ARIA state of each one in headless Chrome, against the screens of `scenarios/`, which are written as data like the design preview, and every web library draws those screens with its own components and runs the checks from its `test/behavior.test.tsx` (`.ts` in Vue and Svelte). When you add or change one, add its screen and its checks as files of their own there, and a sorted line for each to `scenarios.ts` and `behavior.ts`.
- The documentation site's component pages open with a live example of the real components: the web ones from `packages/ui`, and the touch-only ones from `packages/ui-native`, drawn in the browser by react-native-web in a phone-shaped frame. When you change a touch-only component, check its page with `mise run //docs:dev` in both color modes; `pnpm --filter @acme/docs test` checks the keyboard, roles and focus of those examples in headless Chrome. [Hosting this site](apps/docs/src/content/docs/hosting.md) describes how they are built.
- Upgrade TypeScript and tsrs together. Type checking on the command line (`mise run check:js` and each package's `typecheck` script) and oxlint's type-aware rules run on tsrs, an experimental Rust port of TypeScript 7.1 built from one TypeScript commit. Editors keep TypeScript's own language server; the root `typescript` package is the version to point them at. Both are exact pins in the catalog in `pnpm-workspace.yaml`: when you move `typescript`, move `tsrs` to the release that ports the same version (`pnpm view tsrs@<release> tsrs.typescriptVersion` shows the version a release ports). `mise run check:js` fails while the two differ. The Vue packages are the exception: vue-tsc checks their `.vue` files, on the TypeScript 6 API that typescript-native-bridge keeps over the TypeScript 7 checker, which those packages take from the `vue` catalog.
- Keep the Expo app on its SDK's versions. Add a native package with `pnpm exec expo install <package>` in `apps/mobile`, not `pnpm add`, so that it gets the version the Expo SDK expects. `mise run check:js` fails when one differs from that version, and bundles the app for iOS and Android with Metro. To move to a newer patch or to the next SDK, follow "Moving to the next Expo SDK" in [AGENTS.md](AGENTS.md).

- Add the changelog entry of a change that a library user, a CLI user or a release would notice as a new file in `changes/`, never in `CHANGELOG.md`: [changes/README.md](changes/README.md) says how. Two pull requests open at once then never edit the same lines for it.
- Keep a list that every new component extends in alphabetical order, one entry a line, between `keep-sorted start` and `keep-sorted end` comments, unless its order is what it draws: `mise run check:sorted` fails on one out of order, and `mise run fmt` sorts it. Additions from two pull requests then land on different lines, and git merges them.
- When a rebase or a merge stops on conflicts, resolve the ones in the sources by hand and run `mise run resolve`, which writes the generated files again from the merged sources (the tokens, the A2UI catalogs, the READMEs' lists of components, and with Docker Flutter's reference images), stages them, and lists what is left.

## Style

Run `mise run fmt` to format the codebase: it applies oxlint's fixes, then formats with oxfmt and rustfmt. Keep code comments focused on why something is done a certain way rather than restating what the code does.
