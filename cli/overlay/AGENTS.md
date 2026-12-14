<!-- @if template -->
<!-- The AGENTS.md of a project made by `xds create`: what a coding agent needs to know to work -->
<!-- in it. The repository's own AGENTS.md is at the root. -->
<!-- @endif -->
# Working in Acme

Acme is built around a shared design system: a single set of design tokens and a component library for each client that consumes them.

## Where things are

| Path | Contents |
| --- | --- |
| `design/tokens` | Design tokens in DTCG format (the single source of truth) |
| `design/themes` | Color themes, each defining an accent ramp and a neutral ramp |
| `design/components.json` | Component contract: variants, sizes, tones, and the source file for each client |
| `tools/design-build` | Token compiler and WCAG contrast checker |
<!-- @if js-tokens -->
| `packages/tokens` | Generated CSS and TypeScript token files. Do not edit |
<!-- @endif -->
<!-- @if web-react -->
| `packages/ui`, `apps/web` | Web component library (React, Tailwind, Zag.js) and the web app |
<!-- @endif -->
<!-- @if web-solid -->
| `packages/ui-solid`, `apps/web-solid` | Web component library (Solid, Tailwind, Zag.js) and the Solid web app |
<!-- @endif -->
<!-- @if web-vue -->
| `packages/ui-vue`, `apps/web-vue` | Web component library (Vue, Tailwind, Zag.js) and the Vue web app |
<!-- @endif -->
<!-- @if web-svelte -->
| `packages/ui-svelte`, `apps/web-svelte` | Web component library (Svelte, Tailwind, Zag.js) and the Svelte web app |
<!-- @endif -->
<!-- @if ui-core -->
| `packages/ui-core` | What the web libraries share: the prop types, class recipes, and stylesheet of their components, the DOM helpers their behavior needs, the web design preview as data (`src/preview`), and the behavior tests that each of them runs |
<!-- @endif -->
<!-- @if mobile-react-native -->
| `packages/ui-native`, `apps/mobile` | React Native component library and the Expo app |
<!-- @endif -->
<!-- @if desktop-electron -->
| `apps/desktop-electron` | Electron wrapper for the selected web app |
<!-- @endif -->
<!-- @if desktop-tauri -->
| `apps/desktop-tauri` | Tauri wrapper for the selected web app |
<!-- @endif -->
<!-- @if rust-tokens -->
| `crates/acme-tokens` | Generated Rust token crate. Do not edit |
<!-- @endif -->
<!-- @if desktop-gpui -->
| `crates/acme-ui`, `apps/desktop` | GPUI component library and the desktop app |
<!-- @endif -->
<!-- @if rust-nsh -->
| `crates/acme-ui-nsh`, `apps/nsh` | Native Shell (NSH) component library in Rust, and the one app it draws on the desktop, iOS and Android |
<!-- @endif -->
<!-- @if ts-nsh -->
| `crates/acme-ui-nsh`, `apps/nsh-ts` | Native Shell (NSH) component library in Rust, which is also the NSH module `@acme/ui-nsh`, and the one TSX app that draws its components on the desktop, iOS and Android |
<!-- @endif -->
<!-- @if dart-flutter -->
| `flutter/ui`, `flutter/app` | Flutter components, generated tokens, and sample app for Android and iOS |
<!-- @endif -->
<!-- @if kotlin-compose -->
| `kotlin/ui`, `kotlin/shared` | Compose component library (including generated `acme.tokens`) and shared app screens |
<!-- @endif -->
<!-- @if ios-swiftui -->
| `swift/ui`, `swift/app` | SwiftUI/UIKit Swift package (`AcmeUI`, including generated `Tokens.swift`) and iOS sample app |
<!-- @endif -->

## Rules

- Build app screens from the design system's components. Application code must import the project's component library, never the UI library underneath it.
- Design tokens are the source of truth. To change a color, size, or text style, edit the files in `design/tokens`, run `mise run tokens`, and commit both the token sources and the generated files. Never edit a generated file directly.
- Do not hardcode hex colors in screens or components. Use semantic color tokens (`text.secondary`, `border.default`, `status.danger`); colors needed by a single component belong in that component's group in both `color.light.json` and `color.dark.json`.
<!-- @if react-compiler -->
- The React components and the apps that draw them are compiled by React Compiler, so a component is drawn again only when what it reads has changed. The compiler leaves out, silently, a component or a hook it cannot follow, and `mise run check:js` fails when it leaves out one of the component library's (`tools/react-compiler`). Do not read or write a ref while a component renders; where a function has to stay as it is, opt it out with a `"use no memo"` directive and a comment that says why.
<!-- @endif -->
- Every foreground and background color pair rendered together must have an entry in `tools/design-build/src/contrast.ts`. `mise run tokens` fails and reports the offending pair if any combination falls below its required contrast ratio.
- Always use a typographic role (`body`, `label`, `heading`) for text rather than a raw font size.
<!-- @if ui-core -->
- On the web, use the generated `acme` Tailwind utility classes (`text-acme-text-secondary`, `bg-acme-background-surface`, `text-acme-body`) instead of Tailwind's default palette.
<!-- @endif -->
<!-- @if ui-core -->
- `packages/ui-core` holds one copy of what the web libraries share, so it never imports a framework. Change a component's classes or CSS there, not in a library. Its CSS selects on its own part classes, native pseudo-classes, `aria-*` attributes, and Zag's state attributes.
- Every web component puts its root part class (`rootPart()`, `acme-<name>`), the app's class (`className` in React) and the app's style on its root element, and part classes start with `acme-`. A component with a variant, size, tone, shape, ratio or layout reads its default from the closest `Defaults` (`DEFAULT_OPTIONS` in `packages/ui-core/src/defaults.ts`), and a component drawn inside another passes every such option explicitly, so an app's defaults never change a component's own parts.
- A row drawn many times from one machine (a list's option, a menu's item) takes the props the machine gives its parts compared by what they draw (`sameItemProps` in `packages/ui-core/src/rows.ts`), so that a step of the highlight draws only the two rows it moves between: a `memo` row compared with `sameRowProps` in React, `createItemProps` in Solid, the list's `createItemPropsCache()` in Svelte. In Solid and Svelte, an effect that follows one value of the machine, such as whether an overlay is open, reads it through a memo or a `$derived`, never `api()` itself, which changes with every step of the highlight.
<!-- @endif -->
<!-- @if kotlin-compose -->
- In Compose, a component takes every token from the theme in effect, never from a constant: colors and sizes from `LocalColors` and `LocalSizes`, and the shared values through the group properties of `acme.tokens` (`Space.s4`, `Typography.body`), which read `LocalTheme`. Read them in composition and hand the values to drawing and layout lambdas. A component with a variant, size, tone, shape, ratio or layout takes its default from `LocalComponentDefaults` (`Defaults.kt`), and a component drawn inside another passes every such option explicitly.
<!-- @endif -->
- When adding a variant, size, or tone to a component, implement it under the same name across every client in this project, add it to each client's design preview, and record it in `design/components.json`. A difference between clients that is not in the contract's names (an option only some clients have, a part the platform draws, a different presentation for touch) is listed in that component's `differences`.
<!-- @if ui-core -->
- The web design preview is written once, as typed data in `packages/ui-core/src/preview`, and each web library's renderer (its `src/preview` module) draws it at `/design`. Show a web component there, not in an app: its props go in `components.ts`, its examples in its section's file under `sections/`, and the component into the `COMPONENTS` of each renderer, which fails to typecheck until it is there and takes every prop the data passes. The `README.md` there explains the data.
<!-- @endif -->
- Switch color themes with `mise run theme <name>`. Do not edit the accent or neutral color ramps in `design/tokens/palette.json` by hand.
<!-- @if js-workspace -->
- Fix what the linter reports. Where a rule is wrong for one deliberate line, disable it there with `// oxlint-disable-next-line <plugin>/<rule> -- <why>`; a directive that no longer suppresses anything fails `mise run check:js`.
- On the command line, type checking (each package's `typecheck` script, `tsrs --noEmit`) and oxlint's type-aware rules (`tsrs-lint`) run on tsrs, an experimental Rust port of TypeScript 7.1. Editors keep TypeScript's own language server; the root `typescript` package is the version to point them at, and the one tsrs is held to. tsrs is built from one TypeScript commit, so the pnpm catalog pins both exactly and they move together: to upgrade TypeScript, change both, taking the tsrs release that ports the new version (`pnpm view tsrs@<release> tsrs.typescriptVersion` shows the version a release ports). `mise run check:js` fails while they differ. Build scripts do not type-check; `mise run check:js` does.
<!-- @endif -->
<!-- @if web-vue -->
- The Vue packages are the exception: vue-tsc checks their `.vue` files (`vue-tsc --noEmit`), on the TypeScript 6 API that typescript-native-bridge keeps over the TypeScript 7 checker. They take that `typescript` from the `vue` catalog in `pnpm-workspace.yaml`, which Vite's compiler for `.vue` files needs too. oxlint lints only the script blocks of `.vue` files, and without its type-aware rules.
<!-- @endif -->
<!-- @if web-svelte -->
- The Svelte packages type-check with svelte-check instead (`--tsgo-experimental-api`), which reads the components with a TypeScript 6 of its own, set in `.pnpmfile.cjs`, and checks them with TypeScript 7, which it finds as `@typescript/native` at the catalog's `typescript` version. Upgrade svelte-check together with TypeScript. oxlint lints a component's script but not with its type-aware rules, and leaves unused names to svelte-check.
<!-- @endif -->
<!-- @if desktop-gpui -->
- In GPUI, a component takes every token from the theme registered with the app, never from a constant: `theme(cx)` for the shared values and sizes (`t.space.s4`, `t.pointer.control_md`) and `palette(cx)` for the colors of the mode in effect, read where the component draws and handed to what it builds. A component with a variant, size, tone, shape, ratio or layout takes its default from `defaults(cx)` (`defaults.rs`) when the app gives none, and a component drawn inside another passes every such option explicitly. Every component implements `Styled` and puts the app's style on its root element, or on its surface for an overlay, after its own; an option that would share a name with a `Styled` method is named for the component (`control_size`, `icon_size`). GPUI draws no scrollbar of its own, so a part of a component that scrolls is laid in a frame that does not, and the frame draws the scrollbar over it (`vertical_scrollbar`, as the sidebar's places do).
- In GPUI, a component that takes a list an app may make long draws its rows through `VirtualRows` (`virtual_rows.rs`) once the list has `VIRTUAL_ROWS_FROM` rows, or `VIRTUAL_PARTS_ROWS_FROM` for rows of several parts: under the limit it draws every row as before, and from it only the rows in view, with the room of the others kept. Such a row is built by a function of its index that owns what it reads, since it runs after the component's `render`, and says its place among all the rows to assistive technology (`aria_position_in_set`, `aria_row_index`). Where the keys move the focus between rows, a row's focus handle is kept with the list, not under the row's id (`focus_handles`, the tree's `Handles`): GPUI drops what an id kept once a frame passes without it, and the keys must reach a row that is not drawn. Scroll to a row with `VirtualList::reveal`, never `ScrollHandle::scroll_to_item`, which counts the children drawn. `cargo run --release --package acme-ui --example bench_large_data` measures a frame of each such component at 50, 1,000 and 10,000 rows: run it when you change one, and add a case when you add one.
<!-- @endif -->
<!-- @if rust-nsh -->
- In Native Shell (NSH), components map `acme-tokens` directly onto typed `nsh-core` `Styled` builders with zero `.class(...)` parsing, using `AdaptiveColor` for native OS light/dark switching, native `.hover`/`.active`/`.focus_visible` state modifiers, and `list(...)` virtualization for large datasets. Read tokens via `theme()`, `sizes()`, `token_color(...)`, `defaults()`, `labels()`, and `direction()`.
- The NSH components are one crate for every platform, and take the form of the device: `input()` is `Input::Pointer` on a desktop and `Input::Touch` on iOS and Android, where `sizes()` gives the touch sizes and Menu, Popover, Select, Combobox, TimePicker, ColorPicker and DateRangePicker open as a `BottomSheet` (`components/sheet.rs`) instead of beside their trigger. Decide by `input()`, never by `cfg(target_os)` or a Cargo feature, so that a headless test on any machine draws either form (`set_input`, or the environment of `tests/headless.rs`). TopBar, TabBar, NavigationRail and BottomSheet are the touch clients' own, and the design preview shows the components of the input in effect.
- `apps/nsh` is one app: `src/lib.rs` has the root that `nsh.json` names, `cargo run` (`mise run //nsh:dev`) starts it on a desktop, and the `nsh` command line tool builds the iOS and Android apps around the same root (`mise run //nsh:ios`, `//nsh:android`). The tool and the NSH crates must be one release: move the pins in `Cargo.toml` and the release in `apps/nsh/mise.toml` together (a test of the app holds them), and install the tool with `mise run //nsh:setup`. The app's `Cargo.toml` names every platform crate with `default-features = false`, iOS's and Android's too, because `nsh` gives a runner every feature of a platform crate the app leaves out. `nsh` writes its runners into `apps/nsh/.nsh`, which is not committed.
<!-- @endif -->
<!-- @if ts-nsh -->
- The NSH components reach TSX through `crates/acme-ui-nsh/src/native`: a `#[component]` for each, whose props and events are the contract's own names (`iconStart`, `onChange`, `"body-strong"`) and which makes the Rust builder of `src/components` from them, so nothing is drawn twice. A new option is a builder method first, then a field of the component's props; `cargo test --package acme-ui-nsh` holds both to `design/components.json`. `nsh` writes the TypeScript declarations from those types, with the fields' doc comments, so every field and event has one.
- A component in `src/native` is made again when a prop changes. A value the user changes inside it (a field's text, a slider's thumb) is read through `controlled`, so the value coming back from the app does not make it again; what a container holds is a slot named `children`, and an overlay's is its lazy `Children`, held across with `held`. A function of the `Theme` module takes `&mut ModuleCx`: one without it runs outside the engine, where the theme is not.
- `apps/nsh-ts` is one TSX app: `App.tsx` is the entry `nsh` runs on every platform (`mise run //nsh-ts:dev`, `//nsh-ts:ios`, `//nsh-ts:android`), `src/theme.ts` keeps the theme of the app's own views beside the components', with the tokens of `packages/tokens`, and `App.test.tsx` opens the app headless as a desktop and as a phone (`mise run //nsh-ts:test`). An event's handler takes one object, whose `value` is what it reports.
<!-- @endif -->
<!-- @if dart-flutter -->
- In Flutter, a component takes every token from the theme in effect, never from a constant: `AcmeTheme.of(context)` gives the colors of the mode and the sizes of the input device in effect (`theme.colors`, `theme.sizes`) and the shared values (`theme.space.s4`, `theme.typography.body`), read where the component builds and handed to what it draws. A component with a variant, size, tone, shape, ratio or layout takes its default from `Defaults.of(context)` (`defaults.dart`) when the app gives none, and a component drawn inside another passes every such option explicitly. An overlay pushed as a route takes the theme and the defaults of the place it opened from. The test in `flutter/ui/test/theme_test.dart` holds the options to `design/components.json`.
<!-- @endif -->
<!-- @if ios-swiftui -->
- In SwiftUI, a component takes every token from `@Environment(\.acmeTheme)`, never from a constant: `theme.colors`, `theme.sizes`, `theme.space.s4`, `theme.typography.body`. A component with a variant, size, tone, shape, ratio or layout takes its default from `@Environment(\.acmeDefaults)` when the caller passes `nil`, and a component drawn inside another passes every such option explicitly. Built-in part labels come from `@Environment(\.acmeLabels)`. Components use the `Acme<Name>` prefix so importing `AcmeUI` beside `SwiftUI` never collides with `SwiftUI.Button` or `SwiftUI.Text`. `swift/ui/Tests/AcmeUITests/ContractTests.swift` holds `Defaults` and `Labels` to `design/components.json`.
<!-- @endif -->
<!-- @if rust-workspace -->
- Rust code follows the lints in `[workspace.lints]` of `Cargo.toml`, which the project's checks deny. They are how the pinned toolchain's idioms reach the code, whoever writes it: Clippy proposes an API once `rust-version` reaches the release that stabilized it (`map_or_default`, `is_none_or`), so the workspace's `rust-version` stays at the release `mise.toml` pins. Fix what Clippy reports, with `cargo clippy --fix` where it offers one, and by hand where its fix does not compile. Where a lint is wrong for one deliberate item, write `#[expect(clippy::<lint>, reason = "<why>")]` there, never `#[allow]`; a lint that is wrong for all of this code is allowed in `Cargo.toml`, with the reason above it.
- Rust written from memory is older than the toolchain. Prefer what the pinned release has, including the idioms no lint proposes: let chains (`if let Some(a) = x && a > 0`), `if let` guards on match arms, `let ... else`, `assert_matches!` (`use std::assert_matches;`), `std::sync::LazyLock`, `Option::is_none_or`, `map_or_default` on `Option` and `Result`, `bool::ok_or`, `Vec::pop_if`, `Vec::push_mut`, `<[T]>::array_windows`, `<[T]>::as_array`, `str::strip_circumfix`, `std::fmt::from_fn`, `cfg_select!`, `Path::is_empty`, and `bit_width` on the integers. Each of these compiles on the pinned toolchain; before using anything newer, compile it there, because release notes have listed APIs a release does not have.
<!-- @endif -->
<!-- @if mobile-react-native -->
- Add a native package to the mobile app with `pnpm exec expo install <package>` in `apps/mobile`, not `pnpm add`, so that it gets the version the Expo SDK expects. See "Moving to the next Expo SDK" below.
- In React Native, a component takes every token from the theme in effect, never from a constant: `useColors()`, `useControl()` and `useTheme()`, and a style sheet built with `themed()`, once per theme. A component with a variant, size, tone, shape, ratio or layout takes its default from `useDefaults()` (`defaults.ts`), and a component drawn inside another passes every such option explicitly; its own text is `PartText`, which takes nothing from `Defaults`. Every component puts the app's `style` on its root view, or on its surface for an overlay.
<!-- @endif -->

## Commands

| Task | Command |
| --- | --- |
| Run all CI checks | `mise run check` |
| Regenerate token files | `mise run tokens` |
<!-- @if js-workspace rust-workspace dart-flutter -->
| Format code | `mise run fmt` |
<!-- @endif -->
<!-- @if web-react -->
| Start the web app | `mise run //web:dev` |
<!-- @endif -->
<!-- @if web-solid -->
| Start the Solid web app | `mise run //web-solid:dev` |
<!-- @endif -->
<!-- @if web-vue -->
| Start the Vue web app | `mise run //web-vue:dev` |
<!-- @endif -->
<!-- @if web-svelte -->
| Start the Svelte web app | `mise run //web-svelte:dev` |
<!-- @endif -->
<!-- @if desktop-electron -->
| Run the Electron shell | `mise run //desktop-electron:dev` |
<!-- @endif -->
<!-- @if desktop-tauri -->
| Run the Tauri shell | `mise run //desktop-tauri:dev` |
<!-- @endif -->
<!-- @if desktop-gpui -->
| Start the desktop app | `mise run //desktop:dev` |
<!-- @endif -->
<!-- @if rust-nsh -->
| Start the NSH app on this machine's desktop | `mise run //nsh:dev` |
| Open the NSH design preview | `mise run //nsh:design` |
| Install the `nsh` command line tool at the release of the NSH crates | `mise run //nsh:setup` |
| Run the NSH app in the iOS Simulator, or on Android | `mise run //nsh:ios`, `mise run //nsh:android` |
| Verify the NSH app and UI crate as a desktop and as a phone, and compile them for Android | `mise run check:nsh` |
| Compile the NSH app and UI crate for the iOS Simulator (macOS) | `mise run //nsh:check:ios` |
<!-- @endif -->
<!-- @if ts-nsh -->
| Install the `nsh` command line tool at the release of the NSH crates | `mise run //nsh-ts:setup` |
| Start the NSH app in TSX on this machine's desktop | `mise run //nsh-ts:dev` |
| Run the NSH app in TSX in the iOS Simulator, or on Android | `mise run //nsh-ts:ios`, `mise run //nsh-ts:android` |
| Verify the NSH UI crate, then type check the TSX app against it | `mise run check:nsh-ts` |
| Test the TSX app headless as a desktop and as a phone | `mise run //nsh-ts:test` |
<!-- @endif -->
<!-- @if mobile-react-native -->
| Start the mobile app | `mise run //mobile:ios` or `mise run //mobile:android` |
| Check the mobile app's native packages against its Expo SDK, and bundle it for iOS and Android (`mise run check:js` runs both) | `mise run //mobile:check`, `mise run //mobile:bundle` |
<!-- @endif -->
<!-- @if dart-flutter -->
| Start the Flutter app | `mise run //flutter:ios` or `mise run //flutter:android` |
| Verify Flutter or render its preview | `mise run //flutter:check`, `mise run //flutter:render` |
<!-- @endif -->
<!-- @if kotlin-compose -->
| Start the Compose desktop app | `mise run //kotlin:desktop` |
<!-- @endif -->
<!-- @if ios-swiftui -->
| Start the SwiftUI iOS app | `mise run //swift:ios` |
| Verify SwiftUI or render its preview (macOS) | `mise run check:swift`, `mise run //swift:render` |
<!-- @endif -->
<!-- @if web-react -->
| Test how the React web components behave, in headless Google Chrome | `pnpm --filter @acme/ui test` |
<!-- @endif -->
<!-- @if web-solid -->
| Test how the Solid web components behave, in headless Google Chrome | `pnpm --filter @acme/ui-solid test` |
<!-- @endif -->
<!-- @if web-vue -->
| Test how the Vue web components behave, in headless Google Chrome | `pnpm --filter @acme/ui-vue test` |
<!-- @endif -->
<!-- @if web-svelte -->
| Test how the Svelte web components behave, in headless Google Chrome | `pnpm --filter @acme/ui-svelte test` |
<!-- @endif -->
| List all available tasks | `mise tasks --all` |

If `xds` is installed, use `xds tokens`, `xds components`, `xds contrast <foreground> <background>`, and `xds doctor` to query the design system; pass `--json` for structured output. Run `xds add <target>` to add another client stack to this project.

## Checking a UI change

Inspect the design preview in both light and dark modes after making visual changes.

| Client | How to open the preview |
| --- | --- |
<!-- @if web-react -->
| Web | Open `http://localhost:5173/design#buttons` while the web dev server is running. Each section has an anchor, `?theme=light` or `?theme=dark` pins the color mode, and `?open=menu`, `popover`, `select`, `datepicker`, `daterange`, `dialog`, `toast`, or `tooltip` opens that overlay |
<!-- @endif -->
<!-- @if web-solid -->
| Web (Solid) | Open `http://localhost:5174/design#buttons` while the Solid dev server is running. Each section has an anchor, `?theme=light` or `?theme=dark` pins the color mode, and `?open=menu`, `popover`, `select`, `datepicker`, `daterange`, `dialog`, `toast`, or `tooltip` opens that overlay |
<!-- @endif -->
<!-- @if web-vue -->
| Web (Vue) | Open `http://localhost:5175/design#buttons` while the Vue dev server is running. Each section has an anchor, `?theme=light` or `?theme=dark` pins the color mode, and `?open=menu`, `popover`, `select`, `datepicker`, `daterange`, `dialog`, `toast`, or `tooltip` opens that overlay |
<!-- @endif -->
<!-- @if web-svelte -->
| Web (Svelte) | Open `http://localhost:5176/design#buttons` while the Svelte dev server is running. Each section has an anchor, `?theme=light` or `?theme=dark` pins the color mode, and `?open=menu`, `popover`, `select`, `datepicker`, `daterange`, `dialog`, `toast`, or `tooltip` opens that overlay |
<!-- @endif -->
<!-- @if desktop-electron -->
| Electron | `mise run //desktop-electron:dev -- --path '/design?theme=dark'` |
<!-- @endif -->
<!-- @if desktop-tauri -->
| Tauri | `mise run //desktop-tauri:dev -- --path '/design?theme=light'` |
<!-- @endif -->
<!-- @if desktop-gpui -->
| Desktop | Run `mise run //desktop:design`. Pass `--light` or `--dark` to pin the mode, `--scroll <pixels>` to open at a vertical offset, and `--open menu`, `popover`, `select`, `datepicker`, `daterange`, `dialog`, `toast`, or `tooltip` to open with that overlay showing. `mise run //desktop:render` draws every page of the preview and each overlay off screen into PNG files in `target/preview`, in both modes |
<!-- @endif -->
<!-- @if rust-nsh -->
| NSH | Run `mise run //nsh:design`, with `--light` or `--dark` to pin the mode, `--more-contrast` and `--rtl`. The toolbar's Pointer / Touch switch draws the touch form on a desktop, bottom sheets included; `mise run //nsh:ios` and `//nsh:android` show it on a phone, where the home screen opens the preview. |
<!-- @endif -->
<!-- @if ts-nsh -->
| NSH in TSX | Run `mise run //nsh-ts:dev` and press Open Design Preview. The toolbar switches the mode, the contrast, the density, the direction and the input: Pointer / Touch draws the touch form on a desktop, bottom sheets included. `mise run //nsh-ts:ios` and `mise run //nsh-ts:android` show it on a device, and `mise run //nsh-ts:test` presses through it headless as both. |
<!-- @endif -->
<!-- @if mobile-react-native -->
| Mobile | Tap the preview button on the home screen, or navigate to the design route with `?section=<key>` (`navigation`), `?from=<section number>`, `?sheet=1`, `?menu=1`, `?popover=1`, `?select=1`, `?datepicker=1`, `?daterange=1`, `?dialog=1`, or `?toast=1` |
<!-- @endif -->
<!-- @if kotlin-compose -->
| Compose | Run `mise run //kotlin:render` to render PNG screenshots into `kotlin/build/preview` (the whole preview, and each overlay open: `menu-*`, `popover-*`, `select-*`, `datepicker-*`, `daterange-*`, `sheet-*`, `dialog-*`, `toast-*`), or `mise run //kotlin:design` to open the interactive preview window |
<!-- @endif -->
<!-- @if ios-swiftui -->
| SwiftUI | Run `mise run //swift:render` to render PNG screenshots into `swift/build/preview` (every section, open overlay, more contrast, and glass tier in light and dark modes), or `mise run //swift:ios` to inspect the interactive preview in the iOS Simulator |
<!-- @endif -->
<!-- @if ui-core -->

`mise run check:js` also tests how the interactive web components behave (keyboard, focus, and ARIA state) in the Google Chrome installed on the machine. The checks are in `packages/ui-core/test/behavior/`, a file for each component, and the screens they run against are written as data in `scenarios/`, a file for each, the way the design preview is; `behavior.ts` and `scenarios.ts` list them, one sorted line each. Every web library runs them: its `test/behavior.test` file draws each screen with the library's preview renderer. When you add or change an interactive web component, add its scenario and its checks to `packages/ui-core/test`.

`mise run compare:previews` starts every web app in the project and compares their design previews pixel by pixel: every section and every `?open=` overlay, at 1280 and 390 px, in both modes. They draw the same data, so a difference is one library drawing a component differently. With one web app there is nothing to compare.
<!-- @endif -->
<!-- @if mobile-react-native -->

## Moving to the next Expo SDK

The mobile app stays on the versions its Expo SDK expects: `mise run //mobile:check` fails when an installed native package differs from the list in the installed `expo` package. It reads only that list, offline, so it does not fail when Expo publishes a newer patch; moving to one is a change of its own.

1. Wait until the `expo` release is a day old (pnpm's minimum release age) and, for a new SDK, until `https://api.expo.dev/v2/versions/latest` lists Expo Go for it: `mise run //mobile:ios` runs the app in Expo Go.
2. In `apps/mobile`, run `pnpm add expo@~<sdk>.0.<patch>`, then `pnpm exec expo install --fix`, which moves every native package to the SDK's version. It leaves `typescript` alone: `expo.install.exclude` in `apps/mobile/package.json` keeps the catalog's version, which moves with tsrs.
3. Give `packages/ui-native` the app's new versions in its peer and dev dependencies.
4. Compare the versions of `react` and `react-dom` the SDK pins with the catalog's in `pnpm-workspace.yaml`. If another package of the workspace cannot take the SDK's React, give the two mobile packages a named catalog of their own (`catalogs.native`) rather than versions of their own.
5. Read the breaking changes of the SDK and of its React Native release, then run `mise run check:js` and open the design preview in Expo Go on iOS and Android, in both color modes.
<!-- @endif -->
