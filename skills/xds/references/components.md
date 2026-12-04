# Adding a component, a variant, or a tone

Client component libraries share a contract rather than implementation code. Any component, variant, size, or tone you add must be implemented on every client in the project under the same name and with the same options.

## Find what exists

```sh
xds components --json                               # compact summary (name, purpose, clients, reach)
xds components Badge --json                         # one component's contract across clients
xds components Badge --client web-react --code --json  # source for one client only
```

Prefer `--client <target>` with `--code` so you load only the stack you are editing instead of reading all eight clients or the full `design/components.json` into context. These commands read the component contract in `design/components.json`.

## Where the code is

| Client | Library | Design preview |
| --- | --- | --- |
| `web-react` | `packages/ui/src/<Name>.tsx`, re-exported from `index.ts`; its prop types, classes, and CSS in `packages/ui-core/src` | the section's file in `packages/ui-core/src/preview/sections/`, shared by every web app; drawn by `packages/ui/src/preview.tsx` |
| `web-solid` | `packages/ui-solid/src/<Name>.tsx`, re-exported from `index.ts`; its prop types, classes, and CSS in `packages/ui-core/src` | the section's file in `packages/ui-core/src/preview/sections/`, shared by every web app; drawn by `packages/ui-solid/src/preview.tsx` |
| `web-vue` | `packages/ui-vue/src/<Name>.vue`, re-exported from `index.ts`; its prop types, classes, and CSS in `packages/ui-core/src` | the section's file in `packages/ui-core/src/preview/sections/`, shared by every web app; drawn by `packages/ui-vue/src/preview.ts` |
| `web-svelte` | `packages/ui-svelte/src/<Name>.svelte`, re-exported from `index.ts`; its prop types, classes, and CSS in `packages/ui-core/src` | the section's file in `packages/ui-core/src/preview/sections/`, shared by every web app; drawn by `packages/ui-svelte/src/preview/` |
| `mobile-react-native` | `packages/ui-native/src/<Name>.tsx`, re-exported from `index.ts` | The section's file in `apps/mobile/src/design` (`ControlsSection.tsx`); a new section is listed in `apps/mobile/app/design.tsx` |
| `desktop-gpui` | `crates/acme-ui/src/components.rs` or `controls.rs`, re-exported from `lib.rs` | The section's module in `crates/acme-ui/src/preview/` (`controls.rs`), with the state it keeps in that module's `State`; a new section is also added to `preview.rs` |
| `kotlin-compose` | `kotlin/ui/src/commonMain/kotlin/acme/ui/<Name>.kt` | The section's `DesignPreview<Section>.kt` in the same directory (`DesignPreviewControls.kt`); a new section is also added to the list in `DesignPreview.kt` |
| `dart-flutter` | `flutter/ui/lib/src/<file>.dart`, exported from `acme_ui.dart` | A specimen in `flutter/ui/lib/src/preview/specimens/<component>.dart`, listed in `specimen.dart` |

## Steps

1. Define the component contract first: its name, purpose, props/options (`variant`, `size`, `tone`, boolean flags), and interactive states. Follow the naming conventions used by existing components: sizes are `sm`, `md`, `lg`; tones are `neutral`, `accent`, `success`, `warning`, `danger`.
2. Add any component-specific color tokens under a dedicated group in both light and dark color token files, along with their contrast pairings. See [tokens.md](tokens.md).
3. Implement the component on every client in the project, using the closest existing component on each client as a template:
   - Take all colors, sizes, and spacing from design tokens. Never hardcode hex values.
   - Represent hover, pressed, and disabled states with dedicated color tokens rather than opacity multipliers.
   - Ensure every interactive touch or click target measures at least `size.target-min` in both width and height.
   - Never rely on color alone to convey state; pair color changes with an icon, shape, border, or text label.
   - Provide appropriate accessibility roles and labels. On the web, components wrapping a native form input must render the real input element (visually hidden if necessary) so keyboard and screen-reader behavior stays intact. On React Native, use the `role` and `aria-*` props rather than `accessibilityRole`, `accessibilityLabel`, and `accessibilityState`, except where `docs/design-system.md` says React Native has no ARIA equivalent.
   - On the web, the libraries share `packages/ui-core` and must look and behave the same. Each web component takes its prop types and its classes from a recipe in `packages/ui-core`, which never imports a framework, and its states from a stylesheet there; write those once, then the component in every web library, and compare the design previews in both color modes.
4. Export the component from each library's entry point, and add a section or row to each client's design preview demonstrating all variants, tones, sizes, and states. The web preview is data shared by every web app: add the component's props to `packages/ui-core/src/preview/components.ts` and show it in its section's file in `sections/` there, then import it in each web library's renderer (`src/preview.tsx`) and add it to its `COMPONENTS`, which fails to typecheck until the component is there and takes every prop the data passes. For an interactive web component, also add its scenario's screen as a file of `packages/ui-core/test/scenarios/`, written the same way, and the checks of its keyboard, focus, and ARIA behavior as a file of `packages/ui-core/test/behavior/`, each with a sorted line in `scenarios.ts` and `behavior.ts`; every web library's `test/behavior.test.tsx` draws the screens with its renderer and runs the same checks.
5. Register the component in `design/components.json` with the implementing source file and symbol name for each client. Where clients differ in a way its names do not show (an option only some clients have, a part the platform draws, a different presentation for touch), add an entry to its `differences`. Automated tests verify that every listed file exists and defines the symbol, and that every export from the TypeScript libraries is documented in the contract.
6. TopBar, TabBar, and BottomSheet are implemented only on the three touch clients (React Native, Compose, and Flutter), and Tooltip and Sidebar only on the pointer clients (the web clients and GPUI). If a new component is similarly specific to one kind of input, implement it on those clients and note why in its `purpose` field.
7. Run scoped checks per stack as you work, then run `mise run check` and visually inspect the design previews on each client; see [verifying.md](verifying.md).

## Multi-client agent workflow

Implementing a component across all eight clients in one sequential agent session grows context past compaction thresholds, wiping the prompt cache and re-reading unrelated clients on every turn. Split cross-client changes into two phases:

1. **Shared contract phase (one small session)** — finalize tokens in `design/tokens`, contrast pairings in `tools/design-build/src/contrast.ts`, and the component entry in `design/components.json`, then run `mise run tokens`.
2. **Per-stack implementation phase** — handle each stack in a focused worker or subagent (web core + the four web libraries together, React Native, GPUI, Compose, Flutter) using the same model and tool set so the static prompt prefix stays cached. Each worker reads only its own reference component (`xds components <Similar> --client <target> --code --json`) and runs only its stack's verification before returning a concise summary.
