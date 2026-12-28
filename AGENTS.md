# Working in this repository

This repository is the xds template: one design system across different frameworks and languages—a single set of design tokens and a shared component contract implemented across eleven clients (four of them for the web), shipped both as published libraries and as projects scaffolded by the `xds` CLI with a chosen subset of clients. `acme` is the placeholder name replaced by `xds create`, so keep it in all package names, identifiers, and file paths.

## Where things are

| Path | Contents |
| --- | --- |
| `design/tokens` | Design tokens in DTCG format (the single source of truth) |
| `design/themes` | Color themes, each defining an accent ramp and a neutral ramp |
| `design/components.json` | Component contract: variants, sizes, tones, and the source file for each client |
| `tools/design-build` | Token compiler and WCAG contrast checker |
| `packages/ui`, `packages/ui-solid`, `packages/ui-vue`, `packages/ui-svelte`, `packages/ui-native`, `crates/acme-ui`, `crates/acme-ui-nsh`, `kotlin/ui`, `flutter/ui`, `swift/ui` | Component libraries for the web (React, Solid, Vue, and Svelte), React Native, GPUI, Native Shell (NSH), Compose, Flutter, and SwiftUI/UIKit |
| `apps/desktop-electron`, `apps/desktop-tauri` | Desktop shells that run the selected web app and its design preview |
| `packages/ui-core` | What the web libraries share: the prop types, class recipes, and stylesheet of their components, the DOM helpers their behavior needs, the web design preview as data (`src/preview`), and the behavior tests that each of them runs. It imports no framework |
| `apps/*`, `kotlin/*App`, `flutter/app`, `swift/app` | Client apps, each with a design preview screen. `apps/nsh` (Rust) and `apps/nsh-ts` (TSX) are each one app for the desktop, iOS and Android, on the one library `crates/acme-ui-nsh` |
| `tools/react-compiler` | React Compiler as the React libraries and apps run it: the check that every component and hook of `packages/ui` and `packages/ui-native` compiles, and the step that compiles their published JavaScript |
| `cli`, `template.json` | The `xds` CLI and the manifest mapping repository paths to client targets |
| `npm` | The npm packages of a release, all under the `@xds` scope: the build and consumer check of the CLI (`npm/cli`, `@xds/cli` and its five platform packages), of the web library (`npm/web`) and of the React Native library (`npm/react-native`), and their publication (`npm/publish.ts`) |
| `maven` | The Compose library of a release: its build into a Maven repository, its consumer check on the desktop and Android, and its upload to Maven Central (`maven/upload.ts`) |
| `crates-io` | The GPUI library's crates: their packaging for crates.io, their consumer check on macOS and Linux, and their publication (`crates-io/publish.ts`) |
| `pub-dev` | The Flutter library's package: its build for pub.dev, its consumer check, and its publication (`pub-dev/publish.ts`) |
| `swift-pm` | The SwiftUI/UIKit library's Swift package: its build for Swift Package Manager, its consumer check on macOS, and its publication (`swift-pm/publish.ts`) |
| `changes` | The changelog's entries that no release has yet, a file each (`changes/README.md`) |
| `tools/repo` | What keeps this repository's pull requests mergeable with each other: the changelog's entries (`changelog.ts`), the READMEs' component lists (`readme.ts`), the resolver of conflicts in generated files (`resolve.ts`), and the tests that hold the contract's JSON in order |
| `a2ui`, `packages/a2ui-react` | The A2UI extension (`docs/a2ui.md`): the generator of the A2UI catalogs and the catalogs it writes (`a2ui/generated/v1`), its recorded cases (`a2ui/cases`), and the React package that draws them with `@acme/ui`, also as an MCP App. `xds a2ui validate` (`cli/src/a2ui_validate.rs`) checks an agent's messages against them. Both stay in this repository; `xds create` copies neither |

## Scoped rules

Stack-specific rules and upgrade runbooks live under `.claude/rules/` with `paths` frontmatter so path-aware agents (such as Claude Code) load them automatically without bloating or invalidating the root prompt prefix. Before editing files in any stack below, you **MUST** read the matching rule file if your agent did not already auto-load it into context:

| Guide | Applies to |
| --- | --- |
| [`.claude/rules/web.md`](.claude/rules/web.md) | Web libraries (`ui-core`, React, Solid, Vue, Svelte), preview/behavior tests, React Compiler, `xds eject`, Electron/Tauri, `tsrs`/`vue-tsc`/`svelte-check` |
| [`.claude/rules/react-native.md`](.claude/rules/react-native.md) | `packages/ui-native`, `apps/mobile`, React Compiler, Gesture Handler sheets, Expo SDK upgrade runbook |
| [`.claude/rules/gpui-rust.md`](.claude/rules/gpui-rust.md) | `crates/*`, `apps/desktop`, `apps/nsh`, `apps/nsh-ts`, `cli`, GPUI/NSH conventions (Rust and TSX), Rust lints & toolchain idioms, Rust release runbook |
| [`.claude/rules/compose.md`](.claude/rules/compose.md) | `kotlin/**`, Compose theme/defaults and split preview files |
| [`.claude/rules/flutter.md`](.claude/rules/flutter.md) | `flutter/**`, Flutter theme/defaults, split specimens, Linux widget goldens |
| [`.claude/rules/swift.md`](.claude/rules/swift.md) | `swift/**`, SwiftUI/UIKit `Acme<Name>` conventions, theme/defaults/labels, Simulator preview render |
| [`.claude/rules/libraries-release.md`](.claude/rules/libraries-release.md) | `npm/`, `maven/`, `crates-io/`, `pub-dev/`, `swift-pm/`, `tools/ci/`, `.github/workflows/` |
| [`.claude/rules/a2ui.md`](.claude/rules/a2ui.md) | `a2ui/`, `packages/a2ui-react/` |

When a PR also updates rules, batch edits to `AGENTS.md` or `.claude/rules/` at the end of the session to avoid mid-session prompt-cache invalidation.

## Core rules

- Design tokens are the source of truth. Never edit generated files (`packages/tokens/src/generated`, `crates/acme-tokens/src/generated.rs`, `kotlin/ui/src/commonMain/kotlin/acme/tokens/Tokens.kt`, `flutter/ui/lib/src/tokens/tokens.g.dart`, `swift/ui/Sources/AcmeUI/Tokens/Tokens.swift`). Edit the JSON files in `design/tokens`, run `mise run tokens`, and commit both the token sources and the generated files.
- Components must take all colors, sizes, and spacing from tokens. Do not hardcode hex colors in components, and prefer tokens over raw pixel values. Component-specific colors belong in that component's group in both `color.light.json` and `color.dark.json`.
- Every foreground and background color pair rendered together by a component must have an entry in `tools/design-build/src/contrast.ts`, under the component's color group in `COMPONENT_PAIRS`. The token build fails if any pairing falls below its required contrast ratio, at the standard contrast or at more contrast (`color.<mode>.contrast.json`, which may also not lower a pair's contrast).
- Every component, variant, size, and tone must exist across all clients under the same name and appear in each client's design preview. BottomSheet, Fab, NavigationRail, PullToRefresh, SwipeableRow, TabBar, TopBar, and WheelPicker are touch-only exceptions and exist only on React Native, Compose, Flutter, and SwiftUI. CommandPalette, Drawer, HoverCard, Kbd, Menubar, ScrollArea, Sidebar, Splitter, Toolbar, Tooltip, and TreeView are pointer-only exceptions and exist only on the web targets (React, Solid, Vue, and Svelte) and GPUI. NSH is designed for both inputs (`"input": ["pointer", "touch"]` in `template.json`), so it has both sets, and a difference the contract keys by `input` holds for it on the devices of that input. Update `design/components.json` in the same change, including its `api` block (typed `props`, `events`, and any non-rule per-client `names`). A difference between clients that is not in the contract's names (an option only some clients have, a part the platform draws, a different presentation for touch) is listed in that component's `differences`; each client's API contract test (`packages/ui-core/src/api.test.ts`, `packages/ui-native/src/api.test.ts`, `ApiContractTest.kt`, `api_contract_test.dart`, `crates/acme-ui/src/api_contract.rs`, `crates/acme-ui-nsh/src/api_contract.rs` for the Rust builders and for what TSX takes of them, `ApiContractTests.swift`) fails in both directions on missing or undocumented public options.
- Those tests read names, so an option that is taken and dropped passes them. What a component does is listed under its `behaviors` in the contract, and every client that has it proves each one with a test that carries the comment `behavior: <Component>.<key>` (the four web libraries once, in `packages/ui-core/test`; TSX through the Rust builders). The fields of an item type are under `api.types`. `tools/repo/src/behaviors.test.ts` and `item-types.test.ts` hold the clients to both. `unread-options.test.ts` refuses an option that a native client takes and never reads, unless its `UNREAD` list says why. Mark only a test that fails without the behavior.
- A name a component gives one of its own parts (a sheet's close action, a banner's dismiss button, a calendar's month buttons) is a label: its prop wins, and without one the component takes the label of the same key from the closest `Labels` provider of its client (`useLabels()` on the web and React Native, `LocalLabels` in Compose, `Labels.of(context)` in Flutter, `labels(cx)` in GPUI, `labels()` in NSH, `@Environment(\.acmeLabels)` in SwiftUI), never an English string of its own. `labels` in `design/components.json` lists the keys, their English defaults and the components that use them, and each client's tests hold its `Labels` to it; a new label is added there and on every client in the same change. `tools/repo/src/english-text.test.ts` refuses English text in a component, unless its `KEPT` list says why.
- Do not edit theme color ramps by hand. `design/themes/indigo.json` is the reference theme; generate new themes with `node tools/design-build/src/make-theme.ts <name> --hue <0-360>`.
- Every top-level path in the repository must be accounted for in `template.json` (under a target, a shared group, `common`, or `exclude`), and every excluded path needs a rule in `tools/ci/src/affected.ts`. Target-specific lines in shared files must be wrapped in `@if <names>` and `@endif` comments. A name is a target id or a shared unit from `template.json`; use the unit (`@if js-workspace`) when the lines serve every target that requires it, and `@if template` for lines needed only in this template repository.
- Machine-written JSON files under `design/` must be formatted with `JSON.stringify(value, null, 2)` followed by a trailing newline.
- Write comments that explain why, not what.
- Fix what the linter reports. Where a rule is wrong for one deliberate line, disable it there with `// oxlint-disable-next-line <plugin>/<rule> -- <why>`; a directive that no longer suppresses anything fails `mise run check:js`.
- Pull requests that are open at the same time must merge without conflicts where they need not conflict:
  - A change a user of the libraries, the CLI or a release would notice gets its changelog entry as a file of its own in `changes/` (`changes/README.md` says how), never in `CHANGELOG.md`, which only `mise run release:changelog` writes.
  - A list that every new component extends and whose order has no effect (a library's exports, a preview's specimens, a state's keys, the label keys, the component pairs of `contrast.ts`) keeps one entry a line in alphabetical order, between `keep-sorted start` and `keep-sorted end` comments (`tools/keep-sorted.ts`). `mise run check:sorted` fails while one is out of order, and `mise run fmt` sorts them. JSON has no comments, so `tools/repo/src/order.test.ts` holds the components of `design/components.json` and the components' color groups in alphabetical order.
  - A client's design preview has a file for each section, or for each component, which holds what it shows and the state it keeps; the entry file keeps only the order of the sections and what they share (`packages/ui-core/src/preview/sections/`, `apps/mobile/src/design/`, `crates/acme-ui/src/preview/`, `apps/nsh-ts/src/design/sections/`, `DesignPreview<Section>.kt`, `flutter/ui/lib/src/preview/specimens/`, `swift/ui/Sources/AcmeUIPreview/Sections/`). The web's behavior checks and scenarios (`packages/ui-core/test/behavior/`, `test/scenarios/`) and the docs' live examples (`apps/docs/src/demos/<Name>Demo.tsx`) are one file per component too.
  - The READMEs' lists of components are written by `mise run tokens` from the contract.
  - When a merge or a rebase stops on conflicts, resolve those in the sources by hand, then run `mise run resolve`: it writes the generated files again from the merged sources and stages them, and lists what is still in conflict. `mise run setup` enables `git rerere`.

## Commands

Prefer the fast scoped checks (`check:affected`, `check:js:changed`) during inner-loop iteration to stay fast and avoid LLM prompt-cache TTL expiry; both automatically switch to compact one-line `PASS` output under coding agents (`-- --verbose` restores streaming, `-- --budget 240` stops before a 5-minute TTL boundary). Avoid blocking shell polling loops (`until`/`while ... sleep`) and unpaginated full reads of large files—`.claude/settings.json` enforces these guardrails in Claude Code.

| Task | Command |
| --- | --- |
| Run only checks affected by local changes (`-- --libraries`, `-- --fast-js`, `-- --quiet\|--verbose`, `-- --budget <sec>`, `-- --dry-run`) | `mise run check:affected` |
| Fast JS loop for changed packages only (format, type-aware lint, typecheck, tests) | `mise run check:js:changed` |
| Audit local agent logs for prompt-cache hit rates and miss causes (`-- --days <n>`, `-- --json`) | `mise run audit:cache` |
| Run all CI checks | `mise run check` |
| See which CI jobs a change runs, and why | `node tools/ci/src/affected.ts --base main` |
| Run only the libraries' consumer checks as CI does, without an emulator or iOS | `mise run check:libraries` |
| Rehearse a release on GitHub without publishing | `gh workflow run release.yml --ref <branch>` |
| Regenerate or verify generated token/catalog/README files | `mise run tokens`, `mise run check:generated` |
| Verify `AGENTS.md` size cap, `.claude/rules/` index, and `.claude/settings.json` hooks | `mise run check:agents` |
| Regenerate & stage generated files after conflict resolution | `mise run resolve` (`-- --no-goldens` skips Docker goldens) |
| Enable `git rerere` in this clone (once) | `mise run setup` |
| Check or sort keep-sorted lists, or format everything | `mise run check:sorted`, `mise run fmt` |
| Write `changes/` entries into `CHANGELOG.md` before tagging | `mise run release:changelog` |
| Full TypeScript check (lint, typecheck, React Compiler, tests, web builds, Expo check & bundle) | `mise run check:js` |
| Check React Compiler coverage on React libraries | `node tools/react-compiler/src/check.ts packages/ui/src packages/ui-native/src` |
| Web component behavior tests in headless Chrome | `pnpm --filter @acme/ui test` (and `@acme/ui-solid`, `@acme/ui-vue`, `@acme/ui-svelte`) |
| Pixel-compare web apps' design previews in headless Chrome | `mise run compare:previews` |
| Build or check published libraries | `mise run build:packages`, `mise run check:library-web`, `mise run check:a2ui-react`, `mise run check:library-react-native` (`-- --skip-android`), `mise run check:library-compose` (`-- --platforms desktop`), `mise run check:library-gpui`, `mise run check:library-flutter` (`-- --platforms render`), `mise run check:library-swift` (macOS) |
| Test A2UI catalogs & recorded cases, or score them as a model's answers (no model is called) | `pnpm --filter @acme/a2ui test`, `pnpm --filter @acme/a2ui-react test`, `mise run a2ui:eval` |
| Rust lint and tests | `mise run check:rust`, `mise run check:desktop` (macOS or Linux), `mise run check:nsh` (and `mise run //nsh:check:ios` on macOS), `mise run check:nsh-ts` and `mise run //nsh-ts:test` (after `mise run //nsh-ts:setup`), `mise run check:cli` |
| Flutter checks and Linux reference goldens | `mise run //flutter:check`, `mise run //flutter:goldens` |
| Kotlin tests and builds | `mise run //kotlin:check` |
| SwiftUI tests, sample app build, and Simulator preview render (macOS) | `mise run check:swift` |
| Expo SDK package check and iOS/Android Metro bundle | `mise run //mobile:check`, `mise run //mobile:bundle` |
| Run CLI from source, or list/apply themes | `mise run xds -- list`, `mise run theme`, `mise run theme ocean` |
| Capture docs screenshots for iOS, Android, and Compose | `mise run docs:capture -- all`, `mise run docs:capture -- sheet --platform compose` |

Use `xds tokens <query> --json`, `xds components <Name> --json`, `xds contrast`, and `xds doctor` to inspect the design system instead of reading large JSON files (`design/components.json`, `design/tokens/color.*.json`) by hand. See `docs/cli.md`.

## Checking a UI change

Inspect the design preview in both light and dark modes on every client you modify (see `.claude/rules/web.md` for `compare:previews` and web behavior tests).

| Client | How to open or render a specific section |
| --- | --- |
| Web (React / Solid / Vue / Svelte) | `mise run //web:dev` (`:5173`), `//web-solid:dev` (`:5174`), `//web-vue:dev` (`:5175`), `//web-svelte:dev` (`:5176`) → `/design#buttons` with `?theme=light\|dark`, `?contrast=more`, `?open=menu\|popover\|select\|datepicker\|daterange\|dialog\|drawer\|lightbox\|toast\|tooltip\|tour` |
| GPUI desktop | `cargo run --package acme-desktop -- --design --dark --scroll 800` (`--more-contrast`, `--rtl`, `--open <overlay>`); `mise run //desktop:render` draws PNGs into `target/preview` |
| NSH | `cargo run --package acme-nsh -- --design --dark` (`--more-contrast`, `--rtl`); the toolbar's Pointer / Touch switch draws the touch form on a desktop; `mise run //nsh:ios` and `//nsh:android` run it on a phone (after `mise run //nsh:setup`) |
| NSH in TSX | `mise run //nsh-ts:design` (pass `--dark`, `--more-contrast`, `--compact`, `--rtl`, `--touch` via `ACME_LAUNCH_ARGS`) or `mise run //nsh-ts:dev`; `mise run //nsh-ts:test` presses through it headless as a desktop and as a phone |
| React Native | `/design?section=<key>` (`?from=<n>`, `?contrast=more`, `?sheet=1`, `?menu=1`, `?popover=1`, `?select=1`, `?datepicker=1`, `?daterange=1`, `?dialog=1`, `?toast=1`); `/bench?case=rerender\|accordion\|select\|calendar\|table` measures render cost |
| Flutter | `mise run //flutter:render` renders phone screens; open `/design` to interact; Linux goldens run in CI |
| Compose | `mise run //kotlin:render` writes preview & overlay PNGs to `kotlin/build/preview` |
| SwiftUI | `mise run //swift:render` writes preview, overlay, and glass PNGs to `swift/build/preview`; `mise run //swift:ios` launches `AcmeApp` in the iOS Simulator |
