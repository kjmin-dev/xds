# Why xds

One design system across different stacks.

A product family often ends up with more than one framework or language: a React administration app on the web, a Flutter or Compose Multiplatform customer app on mobile, and a Rust GPUI tool on the desktop—or a web migration moving between React, Solid, Vue, and Svelte. Each stack has good reasons to exist, yet teams still need one brand, one set of design tokens, and components with the same names, options, and accessibility guarantees.

xds lets each team keep its framework and language while sharing design decisions, a declared component contract, and automated checks that keep the implementations aligned. Teams can install the published libraries into existing apps from each platform's registry or scaffold a standalone repository containing only the clients they need.

## A mixed-stack product family

Consider a product family built by three teams:

- **Web console (`web-react` or `web-vue`)** — installs `@xds/react` (or `@xds/vue`) and `@xds/tokens` from npm, or wraps the web app in Electron or Tauri for desktop distribution.
- **Mobile app (`dart-flutter`, `kotlin-compose`, or `mobile-react-native`)** — installs `xds_ui` from pub.dev, `io.github.kjmin-dev:xds-ui` from Maven Central, or `@xds/react-native` from npm.
- **Desktop tool (`desktop-gpui`)** — depends on `xds-ui` and `xds-tokens` from crates.io.

All three apps start from one theme file checked by `xds check-theme` and exported for each runtime with `xds export-theme`. A designer or engineer refers to `Button` (`variant="primary"`, `size="md"`), `DatePicker`, or `text.secondary` once, and every team finds the same token name, component option, and state semantics in its own language.

## What is shared, and what each app keeps

| Shared across stacks | Kept by each application |
| --- | --- |
| DTCG design tokens (`design/tokens`), semantic and component color tiers, and themes | Framework, programming language, and runtime |
| WCAG contrast checks across light, dark, and more-contrast modes | Application screens, layouts, and navigation architecture |
| The component contract (`design/components.json`): component names, variants, sizes, tones, labels, and documented platform differences | Routing, state management, data fetching, and business logic |
| Runtime theme files (`xds check-theme`, `xds export-theme`), CLI and MCP inspection (`xds`), and A2UI catalogs | Build tooling, native platform integrations, and app-specific wrappers |

Shared design decisions and a declared component contract do **not** mean shared application screens or business logic. Each client renders through its own toolkit rather than a single cross-platform runtime. Note also that xds ships **ten component implementations**—React, Solid, Vue, and Svelte on the web; GPUI on macOS; React Native; Compose Multiplatform; Flutter; SwiftUI/UIKit on iOS; and Native Shell, from Rust or TSX, on the desktop and phones—which is distinct from OS counts. Electron and Tauri reuse a selected web client rather than introducing another component library, and rendering through a platform's stack does not mean every component wraps an OS-native widget (for example, React Native, Compose, and Flutter components draw directly from tokens on foundation primitives so styling stays consistent).

## Two ways to adopt xds

- **Install as published libraries** — Existing apps install packages directly from npm, Maven Central, crates.io, pub.dev, or Swift Package Manager, pass a preset or custom theme at runtime, configure component `Defaults`, `Labels`, and project-defined visual variants (`xds check-variants` / `xds export-variants`), and receive bug and accessibility fixes through normal version upgrades. On the four web libraries, `xds eject` copies individual components into your repository when you need to own their source while keeping the rest on the package. See [xds as a library](library.md).
- **Scaffold a repository you own** — Run `xds create` to copy only the selected clients, tokens, and sample apps into a standalone repository whose sources you edit freely. You can start from the same custom theme file (`xds create --theme-file brand.json`) and add or remove targets later. See the [CLI guide](cli.md).

## When a different tool is a better fit

xds is built for teams that intentionally maintain multiple UI stacks. Other tools fit better when the constraints are different:

| Situation | Better fit |
| --- | --- |
| One team wants to write screens and business logic once across mobile, web, and desktop | A code-sharing UI framework such as Flutter, Compose Multiplatform, or React Native with Expo Web |
| A desktop app can be built with web technologies and needs no separate native UI stack | One web client wrapped in Electron or Tauri (xds supports this too, without adding another component library) |
| A single-stack app only ever targets one framework and wants deep framework-specific styling primitives | A library dedicated to that ecosystem |
| Multiple apps use different frameworks or languages and must share tokens, brand themes, and component rules | **xds**, as published libraries or as a scaffolded design-system repo |

## What the checks actually prove

Every consistency claim in xds maps to a concrete check—and each check has an explicit boundary.

| Area | Check | What it proves | Boundary |
| --- | --- | --- | --- |
| Tokens and contrast | `mise run tokens`, `mise run check:generated`, `xds check-theme` | Generated platform files match `design/tokens`, and all 468 foreground/background pairings meet WCAG contrast in light, dark, and more-contrast modes (across all built-in themes and any checked custom theme) | Passing color-contrast checks is not a full accessibility audit |
| Component contract | `design/components.json`, per-client API contract, Defaults, and Labels tests, and the behavior marks in each client's tests | Every client implements the components declared for it—props, flags, events, enumerated options (`variant`, `size`, `tone`, `shape`, `ratio`, `layout`), and `Labels` keys—checked bidirectionally with platform adaptations recorded in `differences`, and has a test for each of the contract's `behaviors` | Only the behaviors the contract lists are held to a test on every client; for the rest, API signature checks do not replace runtime interaction testing |
| Web interaction behavior | `packages/ui-core` shared behavior suite in headless Chrome and Playwright WebKit (`mise run check:webkit`) | Keyboard navigation, focus handling, and ARIA state match across React, Solid, Vue, and Svelte using the same typed preview data and Zag.js state machines | Covers the four web libraries across Chromium and WebKit; native desktop trees and live macOS `NSAccessibility` bridges are verified separately (GPUI AccessKit, Compose JVM AWT, Electron, Tauri), while human spoken-audio screen-reader listening passes remain open |
| Web visual parity | `mise run compare:previews` (CI runs it on changes to the web packages and apps) | React, Solid, Vue, and Svelte render the shared web design preview identically pixel by pixel across sections, overlays, widths, and color modes | Separate from package-consumer checks, and does **not** prove pixel equality across the clients (native clients adapt to touch/pointer input and platform conventions) |
| Package vs. scaffold parity | `mise run check:library-*` (CI runs `--quick` on PRs; full on `main` and releases) | Each published library package installed into a fresh external app renders its design preview identically pixel by pixel to a scaffolded app | Proves a channel's package matches its own scaffolded source, not pixel identity across different toolkits |
| Release synchronization | Single release train (`npm/channels.ts`, `npm/release-train.test.ts`) | Every registry channel and the CLI ship under one version number when all consumer checks pass | Channels remain at `preview` stability while upstream peers or behavior dependencies are prerelease or 0.x (see [Stability levels](library.md#stability-levels)) |

### Current verification limits

- **Screen readers:** Automated AccessKit (GPUI), Compose semantics/AWT (JVM), Electron, and Playwright WebKit (Tauri) checks run in CI, and live macOS `NSAccessibility` (`AXUIElement` / `AXObserver`) bridge audits have been completed across all four desktop clients with confirmed upstream limits recorded in `design/components.json`; human spoken-audio listening passes with VoiceOver, NVDA, and Orca remain tracked in [#125](https://github.com/kjmin-dev/xds/issues/125).
- **Mobile hardware:** Mobile previews have been verified on the iOS simulator and Android emulator, not on physical devices.
- **Channel stability:** All published library channels are currently `preview` because underlying dependencies (Zag.js 2.0 prerelease, GPUI Component 0.x, React Native 0.x, `kotlinx-datetime` 0.x, and Flutter's `intl` 0.x) are still 0.x or prerelease.

See [How it fits together](design-system.md#how-it-fits-together), [Standards](design-system.md#standards), [Known limitations](design-system.md#known-limitations), and [xds as a library](library.md) for the technical details behind each check.
