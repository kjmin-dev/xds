---
paths:
  - "packages/ui-core/**"
  - "packages/ui/**"
  - "packages/ui-solid/**"
  - "packages/ui-vue/**"
  - "packages/ui-svelte/**"
  - "apps/web/**"
  - "apps/web-solid/**"
  - "apps/web-vue/**"
  - "apps/web-svelte/**"
  - "apps/desktop-electron/**"
  - "apps/desktop-tauri/**"
  - "tools/react-compiler/**"
  - "tools/check-tsrs.ts"
  - "pnpm-workspace.yaml"
  - ".pnpmfile.cjs"
---

# Web libraries, desktop shells, and TypeScript tooling

## Shared core and framework parity

- On the web, the libraries share `packages/ui-core` and must look and behave the same. A component in any of them takes its classes and its CSS from `packages/ui-core`; the overlays and the composite controls take their behavior from Zag.js, and the selection controls and fields are native inputs. Change a component's look or a behavior that does not depend on the framework in `packages/ui-core`, then check every web library against it in both color modes. `packages/ui-core` keeps one copy of what the web libraries share, including the DOM helpers their behavior needs, so it never imports a framework, and its CSS selects on its own part classes, native pseudo-classes, `aria-*` attributes, and Zag's state attributes.
- Every web component puts its root part class (`rootPart()`, `acme-<name>`), the app's class (`className` in React), the app's style, and the `id` and `data-*` attributes the app gives (`rootAttributes()`) on its root element, and part classes start with `acme-`: the published library renames them `xds-`, and its stylesheet styles only elements with such a class and what they hold. A component with a variant, size, tone, shape, ratio or layout reads its default from the closest `Defaults` (`DEFAULT_OPTIONS` in `packages/ui-core/src/defaults.ts`), and a component drawn inside another passes every such option explicitly, so an app's defaults never change a component's own parts. A control is controlled while the app gives its `value` (`checked`), even as `undefined` (`isControlled()`), and keeps its own from `defaultValue` otherwise, back to it on its form's reset (`onFormReset()`). The shared checks for all of these are in `packages/ui-core/test`.
- On the web, a row drawn many times from one machine (a list's option, a menu's item) takes the props the machine gives its parts compared by what they draw (`sameItemProps` in `packages/ui-core/src/rows.ts`), so that a step of the highlight draws the two rows it moves between, not every row: in React a `memo` row compared with `sameRowProps`, in Solid `createItemProps` (`src/rows.ts`), and in Svelte the list's `createItemPropsCache()`; Vue patches only what changed and needs neither. Such a row takes no handler of its own. In Solid and Svelte, an effect that follows whether an overlay is open, or any one value of the machine, reads it through a memo or a `$derived`, never `api()` itself, which changes with every step of the highlight. Keep it so when you add one.
- A web component whose state is a fill keeps it visible in forced-colors mode with the system's colors (`Highlight`, `CanvasText`), and portaled overlays carry `data-contrast` as they carry `data-theme`.

## Design preview and behavior tests

- The web apps share one design preview, written once as typed data in `packages/ui-core/src/preview` and drawn by each web library's renderer (`src/preview.tsx`, `src/preview.ts` in Vue, or the `src/preview` directory in Svelte, on the library's `./preview` subpath). Add a web component to the preview there, not in an app: put its props in `components.ts`, show it in its section's file under `sections/` (`sections/controls.ts`), with any state slot it needs on a line of its own in `kit.ts` and `design.ts`, and add it to the `COMPONENTS` of each renderer, which fails to typecheck until it is there and takes every prop the data passes. Its `README.md` says how a renderer works.
- How the interactive web components behave (keyboard, focus, and ARIA state) is tested in the Google Chrome installed on the machine, with the same checks for every web library. The checks are in `packages/ui-core/test`, a file for each component in `behavior/` (what several share in `behavior/helpers.ts`), which find elements by role and name and depend on no framework, and a file for each screen they run against in `scenarios/`, written as data in the form of the design preview's; `behavior.ts` and `scenarios.ts` list them, one sorted line each. Each library's test file (`test/behavior.test.tsx` in `packages/ui` for React and `packages/ui-solid` for Solid, `test/behavior.test.ts` in `packages/ui-vue` for Vue and `packages/ui-svelte` for Svelte) draws those screens with the library's preview renderer and runs the checks. When you add or change an interactive web component, add its scenario and its checks there, each in its own file and on a line of each list; the libraries' test files do not change.
- On the web, `mise run compare:previews` starts every web app and compares their previews with each other pixel by pixel: every section and every `?open=` overlay, at 1280 and 390 px, in both modes. A difference is a library drawing a component differently, since every app draws the same data. CI runs it in the `web-previews` job on web changes (`--out /tmp/xds-web-preview-differences`).

## React Compiler and `xds eject`

- The React components (`packages/ui`, `packages/ui-native`) are compiled by React Compiler: in `apps/web` by Vite's Babel plugin, in `apps/mobile` by Expo's preset (`experiments.reactCompiler`), and in the published `@xds/react` and `@xds/react-native` by their builds, since an app's compiler leaves its dependencies alone. The compiler leaves out, silently, a component or a hook it cannot follow, so `mise run check:js` and both builds fail when it does (`tools/react-compiler`). Do not read or write a ref while a component renders: on the web, merge handlers that read a ref with `useMergedProps`. Name a ref that one of our own hooks returns `…Ref`, which is how the compiler knows it. Where a function has to stay as it is, opt it out with `"use no memo"` and a comment that says why.
- `xds eject` copies components out of `@xds/react`, `@xds/solid`, `@xds/vue` and `@xds/svelte` into an app (`docs/web-library.md`, "Eject a component"). `npm/web/eject.ts` plans the copies of each library from `design/components.json` when `npm/web/build.ts` builds its package: a component takes its file of the library, the Vue or Svelte components that draw only its parts, its module of `packages/ui-core` and every file that names its root part, and components that share a file are ejected together. What a copy imports from anywhere else comes from the library's `src/base.ts` (`@xds/react/base` and the others), which is public: removing or changing a name there is breaking. `npm/web/eject.test.ts` holds each library's plan and base to its sources, fails when a new file joins two components into one group, and runs with `pnpm --filter @acme/web-packages test`. Name a component's part classes only in its own sources: another component's file that names them joins the two into one group.

## Desktop shells

- The Electron and Tauri shells reuse the app selected by each shell’s `web` script. Changes to a shared component belong in its web library. Keep the `/` and `/design` routes working inside each shell.

## Type checking (`tsrs`, `vue-tsc`, `svelte-check`)

- On the command line, type checking (each package's `typecheck` script, `tsrs --noEmit`) and oxlint's type-aware rules (`tsrs-lint`) run on tsrs, an experimental Rust port of TypeScript 7.1. Editors keep TypeScript's own language server; the root `typescript` package is the version to point them at, and the one tsrs is held to. tsrs is built from one TypeScript commit, so the pnpm catalog pins both exactly and they move together: to upgrade TypeScript, change both, taking the tsrs release that ports the new version (`pnpm view tsrs@<release> tsrs.typescriptVersion` shows the version a release ports). `mise run check:js` fails while they differ. Build scripts do not type-check; `check:js` does it once, before the web builds. The Vue packages are the exception: `.vue` files need vue-tsc (`vue-tsc --noEmit`), which runs on the TypeScript 6 API that typescript-native-bridge keeps over the TypeScript 7 checker; those packages take that `typescript` from the `vue` catalog, and Vite's compiler for `.vue` files needs it too.
- The Svelte packages (`packages/ui-svelte`, `apps/web-svelte`) type-check with svelte-check instead, whose `--tsgo-experimental-api` checks them with TypeScript 7, found as `@typescript/native` at the catalog's `typescript` version. svelte-check still reads `.svelte` files with TypeScript 6's JavaScript API, so `.pnpmfile.cjs` gives it a TypeScript 6 of its own; delete the hook and the alias once svelte-check runs on TypeScript 7 alone. Upgrade svelte-check together with TypeScript. oxlint lints the script of a `.svelte` file, but not with its type-aware rules, and leaves unused names there to svelte-check (`noUnusedLocals`).
