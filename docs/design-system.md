# The design system

A single set of token files serves as the source of truth, and each platform renders the same set of components using code generated from those files.

- Platforms share design decisions rather than component code. Token names and values are shared across targets, along with each component's variants, sizes, and tones, while each platform implements the rendering natively in its own stack.
- Color tokens are organized into three tiers: a raw palette, semantic colors tied to UI roles, and component-specific colors. Application screens never reference the raw palette directly.
- Accessibility contrast is verified at build time. Every token build checks 468 color pairings across both light and dark modes.
- Control heights scale with the input device (mouse pointer vs. touch) rather than screen width.
- Applications import only the design system package, never the underlying UI libraries directly (Zag.js on the web clients, GPUI Component on desktop, React Native primitives on mobile, Compose foundation in Kotlin, and Flutter widgets in Dart).
- Accent and neutral colors are defined as themes. Five themes ship with the template, and switching between them swaps two color ramps in the palette without changing anything else.

## How it fits together

```mermaid
flowchart TD
  SRC["design/tokens<br/>DTCG JSON"]
  BUILD["tools/design-build<br/>validate, check contrast, generate"]
  SRC --> BUILD

  BUILD --> CSS["theme.css<br/>CSS custom properties"]
  BUILD --> TW["tailwind.css<br/>Tailwind theme"]
  BUILD --> TS["tokens.ts<br/>TypeScript constants"]
  BUILD --> RS["generated.rs<br/>Rust constants"]
  BUILD --> DART["tokens.g.dart<br/>Flutter values"]
  DART --> FLUTTER["flutter/ui<br/>Flutter widgets"]
  BUILD --> KT["Tokens.kt<br/>Compose values"]
  BUILD --> SWIFT["Tokens.swift<br/>Swift values"]

  CSS --> CORE["@acme/ui-core<br/>classes and CSS of the web components"]
  TW --> CORE
  CORE --> WEB["@acme/ui<br/>web components (React)"]
  CORE --> SOLID["@acme/ui-solid<br/>web components (Solid)"]
  CORE --> VUE["@acme/ui-vue<br/>web components (Vue)"]
  CORE --> SVELTE["@acme/ui-svelte<br/>web components (Svelte)"]
  TS --> RN["@acme/ui-native<br/>React Native components"]
  RS --> UI["acme-ui<br/>GPUI components"]
  KT --> CMP["kotlin/ui<br/>Compose components"]
  SWIFT --> SWUI["swift/ui<br/>SwiftUI / UIKit components"]
```

`design/build.json` configures which output files the generator writes and where they are placed. A project scaffolded with a subset of clients lists only the outputs it needs.

The generator has no dependencies beyond Node itself: `node tools/design-build/src/build.ts` runs it directly, which is what `mise run tokens` invokes.

Generated files are committed to the repository. CI runs `mise run check:generated` to rebuild them and fails if the output differs from the committed files.

## Standards

| Standard | How it is enforced |
| --- | --- |
| Text has 4.5:1 contrast with its background (WCAG 2.2, 1.4.3) | Verified during the token build. Placeholder text is held to the same 4.5:1 threshold |
| Control boundaries and focus indicators have 3:1 (1.4.11) | Field borders and the focus ring color have dedicated tokens included in the contrast check |
| Color is never the only signal (1.4.1) | Badges carry text labels and banners use distinct mark shapes per tone. Invalid fields combine a thicker border with an error message |
| A pressable area is at least 24px (2.5.8); touch follows iOS 44pt and Android 48dp | Size tokens are separated by input device. Touch uses 48, satisfying both platform guidelines |
| A focus indicator is at least 2px thick (2.4.13) | Focus ring width and offset are defined as tokens |
| People can enlarge text (1.4.4) | Mobile respects the system text size setting, and controls set a minimum height rather than a fixed height |
| A person's request for more contrast is respected | Each client switches to the more-contrast colors on the platform's setting, and the token build checks every pairing at both contrasts. The web also draws with the system's own colors in forced-colors mode. See [More contrast](#more-contrast) |
| Reduced-motion settings are respected | When reduced motion is active, the spinner pulses slowly instead of rotating, and presses, switches, and sheets change state without animating. The Compose desktop app is the exception, since the JVM cannot read the OS setting |

The three-tier token structure follows the same model used in Material Design 3 (reference, system, component) and GitHub Primer (base, functional, component).

### Desktop accessibility

Each desktop client is verified automatically in CI against its accessibility tree or browser engine across the components it has (including `AlertDialog`, `CodeBlock`, `Collapsible`, `CommandPalette`, `CopyButton`, `DateTimePicker`, `Fieldset`, `FormField`, `TagInput`, `NumberField`, `PinInput`, `Steps`, `CheckboxGroup`, `Drawer`, `ToggleGroup`, `FileUpload`, `ProgressRing`, `NavigationRail`, `Kbd`, `HoverCard`, context `Menu`, `TreeView`, `Splitter`, `Rating`, `Carousel`, and `ColorPicker`):

| Client | Automated verification | Known upstream platform limits |
| --- | --- | --- |
| GPUI (`acme-ui`) | Off-screen `DesignPreview`, overlay, and keyboard flows validated against `accesskit_consumer::Tree` (`crates/acme-ui/tests/accesskit.rs`), including modal `Dialog`/`Drawer`, single-dialog `Popover`, direct `expanded`/`has_popup` attributes on `Menu`/`Popover` trigger buttons, and off-screen `AccessibleAction::Click` activation on `Button` | `gpui-base` inputs omit `disabled`, `read_only`, `invalid`, and `description`; deferred overlays sit under the root node (no `Combobox` active-descendant link); `accesskit_macos` 0.26 does not map `expanded`/`has_popup` onto macOS `AXButton` properties; `Slider` omits `SetValue` (all recorded in `design/components.json` `differences`) |
| Compose desktop (`kotlin/ui`) | Full-contract semantics, collection, live-region, focus, keyboard (including `NumberField` Up/Down stepping, `ToggleGroup` and `NavigationRail` arrow focus, and `Rating` keyboard adjustment), overlay checks via `runComposeUiTest` (`AccessibilitySemanticsTest.kt`), route-aware desktop window title sync, plus JVM AWT `AccessibleContext` bridge verification (`JvmAccessibleBridgeTest.kt`, folding `StateDescription`, `Error`, and `PaneTitle` into JVM `ContentDescription`) | Compose Multiplatform 1.12's JVM AWT bridge does not yet forward `LiveRegion`, `Heading`, `CollectionInfo`/`CollectionItemInfo`, `IsDialog`, `IsPopup`, or `Role.Image` to OS screen readers (they remain in the semantics tree for Android/iOS, and live macOS `AXObserver` probes confirm no desktop live-region event fires); non-focusable `Toast` popups cannot take Tab focus (recorded in `design/components.json` `differences`) |
| Electron (`apps/desktop-electron`) | Shared web behavior suite in Chromium plus live Electron `BrowserWindow` route title sync, keyboard, focus-restoration, modal, tree, tabs, sortable table, accordion, combobox, and live-region checks (`apps/desktop-electron/test/smoke.test.ts`) | Forced-colors focus outlines rely on `@media (forced-colors: active)` |
| Tauri (`apps/desktop-tauri`) | Shared web behavior suite across all four web libraries in Playwright WebKit (`mise run check:webkit`) plus native zoom hotkeys and route-level document title sync | macOS WebKit requires Full Keyboard Access or Option+Tab to tab to buttons, links, checkboxes, and radios |

#### Live OS accessibility audit and screen reader status

Automated checks verify accessibility trees, focus management, keyboard flows, and live-region semantics on every pull request. Live macOS `NSAccessibility` (`AXUIElement` / `AXObserver` / `AXPress`) bridge audits have been completed across all four desktop clients (`tools/repo/desktop-a11y-checklist.md`), while human spoken-audio listening passes remain tracked in [#125](https://github.com/kjmin-dev/xds/issues/125):

| Check / Screen reader | GPUI | Compose desktop | Electron | Tauri |
| --- | --- | --- | --- | --- |
| macOS `NSAccessibility` (live `AXUIElement` / `AXObserver`) | Verified (macOS 26.5.2, 0 bridge anomalies) | Verified (macOS 26.5.2, 0 bridge anomalies) | Verified (macOS 26.5.2, 0 bridge anomalies) | Verified (macOS 26.5.2, 0 bridge anomalies) |
| VoiceOver (macOS human audio) | Pending human pass | Pending human pass | Pending human pass | Pending human pass |
| NVDA (Windows) | N/A (macOS target) | Pending human pass | Pending human pass | Pending human pass |
| Orca (Linux) | N/A (macOS target) | Pending human pass | Pending human pass | Pending human pass |

## Tokens

### Source files

| File | Contents |
| --- | --- |
| `palette.json` | Six raw color ramps referenced by other tokens. Excluded from generated platform code. The accent and neutral ramps come from the active theme |
| `color.light.json`, `color.dark.json` | Semantic colors and component colors. Every token name must exist in both modes |
| `color.light.contrast.json`, `color.dark.contrast.json` | The colors that more contrast changes, laid over the mode's file. See [More contrast](#more-contrast) |
| `base.json` | Space, radius, border, focus, type, motion, and shadow tokens, plus the scrim color |
| `size.pointer.json`, `size.touch.json` | Control sizes per input device (comfortable density) |
| `size.pointer.compact.json`, `size.touch.compact.json` | Compact-density overrides laid over `size.pointer.json` and `size.touch.json`. See [Density](#density) |
| `motion.reduced.json` | Reduced-motion overrides (`duration.{fast,normal,slow,pulse}` set to `0ms`, `press-scale` set to `1`). See [Reduced motion](#reduced-motion) |

Token files use the DTCG 2025.10 format, with separate files for each color mode and input device. Although DTCG specifies a Resolver module for describing multi-file sets like these, tool support is still limited, so it is not used here. Every color must be in sRGB: neither GPUI nor React Native supports wider color gamuts, so wide-gamut tokens would render inconsistently across platforms.

### Three tiers of color

```mermaid
flowchart LR
  P["palette<br/>accent.600"] --> S["semantic<br/>accent.default"] --> C["component<br/>button.primary.background"]
```

| Tier | Example | Used by |
| --- | --- | --- |
| Palette | `palette.accent.600` | Referenced only by semantic colors; omitted from generated files |
| Semantic | `text.secondary`, `border.strong`, `status.danger` | Application screens and components |
| Component | `button.primary.background-hover`, `field.border-invalid` | That specific component across every platform |

Keeping a dedicated component tier means questions like "what color is a pressed primary button?" are answered once in the token files. Without that tier, each platform ends up making its own choice in code, causing implementations to drift apart.

Semantic color groups:

| Group | Tokens | Use |
| --- | --- | --- |
| background | base, surface, raised, inverse, disabled | Page backgrounds, cards, floating surfaces, disabled controls. `inverse` is a surface that stands against the page instead of sitting on it, such as a toast or a tooltip: dark in light mode and light in dark mode |
| text | primary, secondary, tertiary, disabled, accent, on-accent, on-danger, on-inverse, accent-on-inverse | Text colors (`on-*` is used for text drawn on a colored fill). `tertiary` is used for placeholders, timestamps, and marks such as chevrons; it maintains 4.5:1 contrast on the page and on surfaces, and is not used on raised surfaces |
| border | default, control, strong, focus | Decorative dividers; outlines on controls already identified by a label; control boundaries that require 3:1 contrast; focus rings |
| accent | default, hover, pressed, subtle, subtle-hover, subtle-pressed | Primary view actions and selected states. The subtle steps tint a selected control: primary text reads on all three, secondary text on `subtle` and `subtle-hover` |
| control | default, hover, pressed | Neutral control fills |
| danger | default, hover, pressed | Destructive action fills |
| status | danger, success, warning, info, plus a subtle variant of each | Status text and its matching tinted background |
| overlay | background, text, accent | Text and marks drawn over a picture, such as a badge on an image or how much of a video was watched. The same in both modes, and the build checks them over both a white and a black picture |

Interactive state colors (hover and pressed) are defined as explicit solid values rather than alpha overlays. GPUI and React Native cannot blend colors at runtime, and explicit values allow the build script to check contrast statically.

In light mode, the page background is slightly off-white while surfaces are pure white, allowing cards to stand out with just a hairline border and a subtle shadow. Rather than simply inverting the light palette, dark mode adjusts how elevation and contrast work: floating surfaces are distinguished by a lighter background fill instead of a shadow, and accent fills shift to a ramp step that maintains 4.5:1 contrast against white text.

### Themes

A theme is a JSON file in `design/themes` containing two ramps: accent and neutral. Semantic colors reference the palette by step (`accent.600`, `neutral.100`), so swapping those two ramps recolors the entire system without touching any semantic or component tokens.

| Theme | Accent | Neutrals |
| --- | --- | --- |
| `indigo` (default) | Indigo | Cool grey |
| `ocean` | Blue | Slate |
| `forest` | Deep green | Sage |
| `sunset` | Burnt orange | Warm stone |
| `plum` | Magenta | Mauve |

```sh
mise run theme            # list the themes
mise run theme ocean      # apply one and regenerate the platform files
```

Every theme passes all contrast checks, and the test suite enforces this. `tools/design-build/src/make-theme.ts` constructs each ramp by matching the relative luminance of the corresponding step in `indigo` while changing only hue and chroma. Because WCAG contrast depends solely on relative luminance, all contrast ratios carry over unchanged.

```sh
# A new theme: an accent hue in OKLCH degrees, and optionally how vivid it is.
node tools/design-build/src/make-theme.ts coral --hue 25 --chroma 0.9 --description "A coral accent."
```

The status ramps (red, green, amber, blue) remain fixed across themes so that warnings and errors look consistent regardless of the active accent color.

### More contrast

A person who finds the standard colors hard to tell apart can ask the system for more contrast. Every client then draws a second set of colors: secondary and tertiary text as dark as body text allows, borders that stand out, and in light mode a deeper accent. `color.light.contrast.json` and `color.dark.contrast.json` hold only the tokens that change. The build lays each one over its mode's file and resolves the aliases again, so a component color that refers to one of them (a field's border, a switch's track) changes with it.

| Client | The system's setting | The app's own choice |
| --- | --- | --- |
| Web | `prefers-contrast: more`: Increase Contrast on macOS and iOS, a contrast theme on Windows | `data-contrast="more"` or `"standard"` on any element, as `data-theme` is for the mode |
| React Native | Increase Contrast on iOS, High contrast text on Android, `prefers-contrast` on the web | `<AcmeTheme contrast="more">`; `useContrast()` reads the one in effect |
| Compose | The contrast level on Android 14 and later, Increase Contrast on iOS | `AcmeTheme(contrast = Contrast.More)`; `LocalContrast` reads it |
| Flutter | Increase Contrast on iOS (`MediaQuery.highContrastOf`) | `AcmeTheme(contrast: Contrast.more)` |
| GPUI | Increase Contrast on macOS, read again whenever a window of the app becomes active | `acme_ui::set_contrast(Contrast::More, cx)` |

The design previews show it on request: `?contrast=more` on the web and in the Expo app, `--more-contrast` in the desktop app and in `render_preview`.

The token build checks every pairing in `contrast.ts` at both contrasts, and a pairing at more contrast may not have less contrast than it has at the standard one: a darker accent that would help light mode loses contrast against dark surfaces, which is why dark mode keeps its accent. These choices follow from how themes work:

- The contrast files refer to the palette by step (`neutral.700`, `accent.700`), never to colors. A theme swaps the ramps, so its more-contrast colors come from its own ramps, and since every theme matches `indigo`'s luminance step by step, every theme passes at more contrast too.
- A theme file's color applies at both contrasts. It names one value for a token, and the checker holds that value to both contrasts' pairings, so a theme cannot pass at the standard contrast and fail at more.
- Themes exported with `xds export-theme` carry the more-contrast colors beside the standard ones: `colors.more` for React Native, `lightMore` and `darkMore` for Compose and Flutter, `<NAME>_MORE_CONTRAST` for GPUI, which the app registers with `set_more_contrast`, and the `prefers-contrast` and `data-contrast` rules in CSS. A theme exported before them has none, and keeps its colors at more contrast.

Windows' contrast themes go further: in forced-colors mode the browser replaces every color with a few of the system's. Shadows disappear, and fills take the page's color. The web components keep their meaning there: a checked box, a switch that is on, a selected segment, the selected days of a date picker and the row under the keyboard take the system's highlight, tracks and thumbs take the text's color, and a tooltip and a toast are outlined, since their shadow was their edge. The rules are `forced-colors` variants and media queries in `packages/ui-core`.

### Density

Every client supports two global control densities: `comfortable` (the default) and `compact`. `size.pointer.compact.json` and `size.touch.compact.json` override the height tokens for controls, list rows, bars, badges, chips, tabs, and calendar days while keeping pointer `size.control.sm` at or above the 24px WCAG target minimum (`size.target-min`) and leaving non-overridden tokens intact.

| Client | How to set density | How to read it |
| --- | --- | --- |
| Web | `data-density="compact"` or `"comfortable"` on `<html>` or any subtree (mirrored automatically onto portaled overlays via `syncThemeScope`); `?density=compact` in design previews | CSS variables `--acme-size-*` switch automatically |
| React Native | `<AcmeTheme density="compact">` (or `"comfortable"`) | `useDensity()`, `useTheme().size` |
| GPUI | `acme_ui::set_density(Density::Compact, cx)` | `acme_ui::density(cx)`, `acme_ui::sizes(cx)` |
| Compose | `AcmeTheme(density = Density.Compact)` | `LocalDensity.current`, `LocalSizes.current` |
| Flutter | `AcmeTheme(density: Density.compact)` | `AcmeTheme.of(context).density`, `.sizes` |
| SwiftUI | `AcmeTheme(density: .compact)` / `.acmeTheme(density: .compact)` | `theme.density`, `theme.sizes` |

### Reduced motion

`motion.reduced.json` defines the reduced-motion token layer: transition durations (`fast`, `normal`, `slow`, `pulse`) become `0ms` and `press-scale` becomes `1`, while semantic timers (`tooltip-delay`, `toast`) keep their standard durations. Every client follows the OS Reduce Motion setting by default and also accepts an explicit `standard` or `reduced` override:

| Client | The system's setting | The app's own choice |
| --- | --- | --- |
| Web | `@media (prefers-reduced-motion: reduce)` | `data-motion="reduced"` or `"standard"` on `<html>` or any subtree (`prefersReducedMotion(origin)` honors the nearest attribute); `?motion=reduced` in design previews |
| React Native | `AccessibilityInfo.isReduceMotionEnabled()` | `<AcmeTheme motion="reduced">` (or `"standard"`); `useReducedMotion()`, `useMotion()` |
| GPUI | macOS `NSWorkspace.accessibilityDisplayShouldReduceMotion` | `acme_ui::set_motion(Some(MotionPreference::Reduced), cx)`; `acme_ui::reduced_motion(cx)`, `acme_ui::motion_tokens(cx)` |
| Compose | Platform setting (`systemReducedMotion`) | `AcmeTheme(motion = MotionPreference.Reduced)`; `LocalReducedMotion.current`, `LocalMotion.current` |
| Flutter | `MediaQuery.disableAnimationsOf` | `AcmeTheme(motion: MotionPreference.reduced)`; `AcmeTheme.of(context).reducedMotion`, `.motion` |
| SwiftUI | `@Environment(\.accessibilityReduceMotion)` | `AcmeTheme(motion: .reduced)` / `.acmeTheme(motion: .reduced)`; `theme.reducedMotion`, `theme.motion` |

### Typography

Screens select a typographic role rather than a raw font size. Each role bundles font size, weight, line height, and letter spacing together.

| Role | Size / line height / weight | Use |
| --- | --- | --- |
| display | 28 / 1.25 / 700 | Top-level view title, used at most once per screen |
| title | 22 / 1.25 / 700 | Section and dialog titles |
| heading | 18 / 1.4 / 600 | Card titles |
| body, body-strong | 16 / 1.5 / 400, 600 | Body copy and inline emphasis |
| label | 14 / 1.4 / 500 | Button and form field labels |
| detail | 14 / 1.5 / 400 | Helper descriptions and secondary text |
| footnote | 12 / 1.4 / 500 | Badges and timestamps |

- Body text is set at 16px, preventing iOS Safari from auto-zooming the page when a text input receives focus.
- The minimum font size is 12px, since Hangul glyphs become indistinct below that size.
- Body copy uses a 1.5 line height to give Hangul the extra vertical clearance it requires compared to Latin text at the same point size.
- Korean text wraps at word boundaries via `word-break: keep-all` on the web and `lineBreakStrategyIOS` on iOS.

The font stack lists Pretendard first, followed by the system Latin fonts and then the system Korean fonts. This order matters when Pretendard is not loaded: Latin text falls back to the system font rather than the Latin glyphs of a Korean font. Because font files are not bundled in this repository, each platform renders with the system font unless the application loads Pretendard itself. To change the typeface, update `font.family.sans` in `base.json`.

On the web, the Tailwind configuration generates utility classes for typographic roles (such as `text-acme-body`) and omits utilities for raw font sizes.

### Sizes

| Token | Pointer | Touch |
| --- | --- | --- |
| `size.control.sm` | 28 | 40 |
| `size.control.md` | 36 | 48 |
| `size.control.lg` | 44 | 56 |
| `size.target-min` | 24 | 48 |
| `size.switch.width`, `size.switch.height` | 36 × 20 | 52 × 32 |
| `size.checkbox` | 18 | 24 |
| `size.list-row` | 40 | 56 |
| `size.list-row-compact` | 32 | 44 |
| `size.bar` | 48 | 56 |
| `size.button-radius` | 10 | capsule |
| `size.icon.xs`, `sm`, `md`, `lg`, `xl` | 12, 16, 20, 24, 32 | 12, 16, 20, 24, 32 |
| `size.avatar.sm`, `md`, `lg`, `xl` | 24, 32, 40, 56 | 24, 32, 40, 56 |
| `size.spinner.sm`, `md`, `lg` | 16, 24, 32 | 16, 24, 32 |
| `size.badge` | 24 | 24 |
| `size.count-badge` | 18 | 20 |
| `size.chip` | 32 | 40 |
| `size.tab` | 40 | 48 |
| `size.dialog`, `size.toast` | 480 | 480 |
| `size.radio` | 18 | 24 |
| `size.slider-track`, `size.slider-thumb` | 4, 16 | 4, 24 |
| `size.sidebar`, `size.sidebar-rail` | 240, 72 | 240, 72 |
| `size.progress` | 8 | 8 |
| `size.calendar-day` | 36 | 48 |

On the web, `@media (pointer: coarse)` switches between the pointer and touch scales. Keying off the input device rather than viewport width avoids common edge cases: a narrow browser window on a laptop is still used with a mouse, and a large tablet is still used with touch. The GPUI desktop app always uses pointer sizes, React Native and Flutter use touch sizes, and Compose uses touch sizes on Android and iOS and pointer sizes on desktop.

Even when a control is visually smaller than `target-min`, its hit area expands to meet the minimum target size. On mobile, a small button renders at 40px tall while accepting touches across a 48px height.

### Icons

`design/icons` holds one SVG file per icon, drawn on a 24 by 24 grid with a 2px stroke and no fill. The 143 icons included with the template come from [Lucide](https://lucide.dev) (under the ISC license in `design/icons/LICENSE`). To add an icon, place its SVG file in that directory and run `mise run tokens`.

| Group | Icons |
| --- | --- |
| Navigation | `house`, `menu`, `search`, `compass`, `history`, `layout-grid`, `list`, the arrows and chevrons, `chevrons-up-down`, `chevron-first`, `chevron-last`, `ellipsis`, `ellipsis-vertical`, `external-link`, `log-out` |
| Actions | `plus`, `minus`, `x`, `check`, `pencil`, `trash`, `copy`, `share-2`, `download`, `upload`, `cloud-upload`, `link`, `list-filter`, `sliders-horizontal`, `arrow-up-down`, `rotate-cw`, `undo-2`, `pin`, `flag`, `ban`, `grip-vertical`, `circle-plus`, `circle-minus`, `circle-x`, `send`, `paperclip`, `printer` |
| Feedback | `thumbs-up`, `thumbs-down`, `heart`, `heart-off`, `star`, `star-half`, `star-off`, `bookmark`, `message-square`, `smile`, `bell`, `bell-ring`, `bell-off` |
| Status | `info`, `circle-alert`, `triangle-alert`, `circle-check`, `circle-help`, `check-check`, `square-check`, `lock`, `lock-open`, `shield`, `eye`, `eye-off`, `clock`, `calendar`, `timer`, `sparkles`, `lightbulb`, `trending-up` |
| People | `user`, `users`, `circle-user`, `user-plus`, `user-check`, `user-x` |
| Objects | `settings`, `image`, `camera`, `mic`, `mail`, `globe`, `map-pin`, `file-text`, `folder`, `keyboard`, `phone`, `smartphone`, `laptop`, `tv`, `qr-code`, `bug`, `megaphone`, `palette`, `chart-column`, `sun-moon` |
| Commerce | `shopping-cart`, `shopping-bag`, `credit-card`, `tag` |
| Media | `play`, `pause`, `square`, `skip-back`, `skip-forward`, `rewind`, `fast-forward`, `rotate-ccw`, `repeat`, `repeat-1`, `shuffle`, `volume`, `volume-1`, `volume-2`, `volume-x`, `captions`, `maximize`, `picture-in-picture-2`, `cast`, `list-video`, `list-plus`, `list-x`, `video`, `clapperboard`, `radio`, `podcast`, `music`, `scissors`, `gamepad-2`, `trophy`, `newspaper`, `graduation-cap`, `shirt` |

An icon can be drawn `filled`: the same shapes with a fill under the stroke. It marks a selected state by form, so the state does not depend on color alone: a heart that was pressed, a bookmark that is saved. Use it only for icons made of closed shapes, such as `heart`, `star`, `bookmark`, `thumbs-up`, and `bell`; an open shape such as `check` closes up into something else.

The generator converts each shape to path data and writes it into the generated platform files, so no platform parses SVG at runtime and no icon font or asset bundle is needed:

| Output | Contents |
| --- | --- |
| TypeScript | `icons`, a map from icon name to path data, and the `IconName` type. The web and React Native `Icon` components render these paths; React Native uses `react-native-svg` |
| Dart | The `IconName` enum carries SVG path data for the Flutter canvas |
| Kotlin | The `IconName` enum, where each entry carries its path data. The Compose `Icon` component strokes the paths on a canvas |
| Rust | The `Icon` enum with `name()`, `svg()`, and `filled_svg()` methods. The `icon` and `icon_filled` functions pass the SVG document to GPUI |

The build rejects any file that is not on the 24 by 24 grid, does not use a kebab-case name, or contains a shape that cannot be converted to a path.

### Other tokens

| Group | Values | Rule |
| --- | --- | --- |
| space | 2, 4, 6, 8, 10, 12, 16, 20, 24, 32, 40, 48, 64 | 4px grid; each token name corresponds to its multiple of 4. `0-5`, `1-5`, and `2-5` are half steps used inside controls |
| radius | sm 6, md 10, lg 16, xl 24, full | Inner control elements, standard controls, containers, and floating surfaces detached from screen edges (sheets) |
| border.width | thin 1, thick 2 | `thick` is reserved for states that cannot rely on color alone |
| focus | width 2, offset 2 | The 2px offset separates the focus ring from the control's fill |
| motion.duration | fast 120, normal 200, slow 320 | Press feedback, elements appearing, and large surface transitions |
| motion.easing | standard, enter, exit | On-screen movement, entering elements, and exiting elements |
| motion.press-scale | 0.97 | Scale factor applied to a button while pressed |
| motion.spring | default 700 / 0.9, fast 1400 / 0.9 | Spring stiffness and damping ratio used by React Native and Compose for presses, switches, and touch-driven motion. Web and GPUI use the duration and easing tokens instead |
| shadow | subtle, raised, overlay | Cards and outlined controls, floating bars and menus, and modal sheets. Because shadows are barely visible in dark mode, dark surfaces rely on lighter background fills to convey elevation |

### What the build rejects

- Colors outside the sRGB gamut, or colors whose hex string does not match their RGB channel values
- Dimensions not specified in `px`, durations not specified in `ms`, or inset shadows
- Tokens defined in only one color mode or only one input device file
- Color pairings that fall below their required WCAG contrast ratio (the error message reports the pairing name, color mode, and measured ratio)

## Components

### Component contract

Every platform exposes the same component names, variants, sizes, and tones.

| Component | Options | Rule |
| --- | --- | --- |
| Button | variant: primary, secondary, ghost, danger. size: sm, md, lg. iconStart, iconEnd, selected, disabled, loading | Use at most one primary button per view, with a verb for the label. Secondary buttons are outlined. Renders as a rounded rectangle for pointer input and a capsule for touch. With `selected` it is a toggle: a selected secondary or ghost button gets a tinted fill, an accent outline, and a filled start icon |
| TextField | label, description, error, leading, trailing, multiline, rows, maxLength, secure, readOnly, disabled | Always display a visible label; placeholder text is not a substitute for a label. `leading` and `trailing` are slots inside the box. `maxLength` shows a counter under the end edge. `secure` masks single-line password input across every client. `readOnly` keeps the text, which can be selected and copied |
| Text | variant: the type roles. tone: primary, secondary, accent, danger, success, warning | Choose the semantic element for the document outline and set its visual style with `variant` |
| Badge | tone: neutral, accent, success, warning, danger, overlay. dot, icon | Pill-shaped. The text label carries the meaning, while color reinforces it. `overlay` is for a badge on a picture |
| CountBadge | count, max, label, child | A count on the top end corner of an icon, an avatar, or a button. Draws nothing for zero, and `99+` above `max` |
| Banner | tone: info, success, warning, danger. title, action, onDismiss, dismissLabel | Each tone uses a distinct mark shape; warnings and errors announce immediately to screen readers. The action is a small secondary button under the message. The banner does not hide itself when dismissed: the handler decides |
| Card | title, description, actions, media, onPress, selected, flush | Separated from the page by a hairline border and subtle shadow. `flush` removes internal padding when the card wraps a list. `media` runs edge to edge at the top. With `onPress` the whole card is one button and takes no other control. A selected card has a thick accent outline |
| Divider, Spinner | | A spinner is announced to assistive technologies only when given a label |
| Switch | checked, label, disabled | Used for settings that take effect immediately. Remains clearly visible when off, with a track that holds 3:1 contrast against the page |
| CheckboxGroup | label, options, values, description, error, disabled | Independent choices under one legend. Reports unique values in option order. Web `defaultValues` supports uncontrolled forms and reset; `name` submits one entry per checked option |
| NumberField | label, nullable value, min, max, step, locale, onChange, onCommit | Keeps incomplete text while editing. Blur or Enter clamps a number to the bounds; clearing preserves an empty value. Commit events report a new settled value, and decimal steps avoid floating-point tails. Native editors retain system selection and IME |
| PinInput | label, string value, length, type: numeric or alphanumeric, mask, otp, onComplete | Preserves leading zeroes and accepts whole-code paste. Web cells have localized position labels; native clients use one real editor to retain selection and autofill. Completing a code does not submit or authenticate it. GPUI has no system OTP autofill |
| Steps | label, steps, nullable value, layout: horizontal or vertical, onChange | The app explicitly supplies completed and invalid states. Navigation requests a destination; the app owns validation and accepts it by changing `value`. Without a handler the ordered list is read-only |
| Checkbox | checked, indeterminate, label, disabled | Used for selections that are applied later when submitting a form. `indeterminate` shows a dash and reports the box as mixed, for a checkbox over a group of which some are checked; the app clears it when the box is pressed |
| SegmentedControl | options, value, full width | The active segment is raised: a hairline border, a faint shadow, and a darker label set it apart from the track |
| Avatar | name, src. size: sm, md, lg, xl | Displays a picture, or initials while it loads, when it fails, and when there is none. Assistive technologies get the full name either way |
| AvatarStack | people, max, size, label | Overlapping avatars, each ringed in the surface color, and a `+N` for those beyond `max`. One image for assistive technologies, named with every person's name |
| ProgressBar | value from 0 to 1, label | How far along something is. Without a value a part of the bar goes across it, for work of unknown length that has a place of its own; a Spinner says the same where there is none |
| Icon | name, size: xs, sm, md, lg, xl. filled, label | Inherits the surrounding text color. Treated as decorative unless given a label. `filled` marks a selected state on an icon made of closed shapes. Arrows and chevrons can mirror in right-to-left layouts |
| ListRow | title, description, leading, trailing, chevron, selected, compact, disabled | Interactive when given an action. Separate adjacent rows with a Divider. A selected row is tinted and its title is heavier. `compact` is for menus and sidebars, where many rows share little room |
| Table | label, columns (key, label, align, sortable, custom, minWidth), rows (id, cells), sort, empty, ascendingLabel, descendingLabel, renderCell, onRowPress | Rows of data under column headers. A sortable column's header asks for the rows sorted by it, ascending first and then the other way; the app sorts them, and the header they are sorted by shows an arrow and says the order. The app draws the cells of a `custom` column with `renderCell`, and the rows still give their text, which filters and names them. With `onRowPress` a press on a row says its id, and not one on a control in it. Align numbers to the end. Where the columns do not fit, the web table scrolls sideways and the other clients wrap between words |

| IconButton | icon, label. variant and size as Button. selected, disabled, loading | A square with Button's corner, colors, and states. `label` is required, since there is no visible text. Pair it with a Tooltip where a pointer is used |
| Chip | label, iconStart, selected, disabled | A pill that filters what is shown. A selected chip is tinted, outlined, and marked with a check |
| Breadcrumb | items (label, href, onPress), label | Where the current view sits: the places above it, each a Link, then the view itself, which is not a link. A navigation landmark named by `label` (`breadcrumb` from Labels). Wraps between places on a narrow screen |
| Pagination | count, value, onChange, label, previousLabel, nextLabel | Moves through a list split into pages: a step back, the first and last pages, the page shown with an ellipsis for those left out (five pages at most), and a step on. The page shown is outlined and tinted; a step at either end is unavailable but keeps the focus |
| Link | label, href, onPress, external, disabled | Text that takes the person somewhere, in a sentence or on its own. Always underlined in the accent color, so it does not depend on color alone. An external link opens outside the app and shows the external-link icon. Use a Button for an action that changes something |
| ChipBar | label, chips | One row of chips that scrolls sideways and never wraps. It holds no state |
| Tabs | items (value, label, icon), value, label, fullWidth | Switches between views inside one screen. The selected tab has a bar under it. Use SegmentedControl for two to four short modes |
| Rating | label, value, max, allowHalf, size, readOnly, disabled | A star rating from zero to max, with optional half steps |
| ColorPicker | label, value, swatches, description, error, disabled | Select an opaque sRGB color with an area, hue slider, swatches or hex field. Changes and commits return uppercase six-digit hex |
| Carousel | label, items, index, loop, showControls, showIndicators | Pages through labelled slides with controls, indicators and touch paging |
| Menu | trigger, triggerMode, items (label, icon, shortcut, danger, disabled, selected, items, or a separator), label, align | A popup under the trigger for pointer input, and a bottom sheet of rows for touch. Context mode opens on secondary click or long press. Pointer rows display shortcut hints. An item with `items` of its own opens them beside its row, and in a sheet in place of the rows, with a way back. Choosing an item closes it |
| Popover | trigger, title, children, placement, closeLabel, open | Details or a short task beside the control that opens it, for pointer input, and a bottom sheet titled with `title` for touch. A dialog that is not modal: a press outside, Escape or its close button closes it, and the focus goes back to the trigger |
| Dialog | open, title, description, body, actions, dismissible | Centered over a scrim, at most `size.dialog` wide. Escape, Back, and the scrim close it unless `dismissible` is off. It does not close itself: `open` decides |
| Toast | open, message, tone, action, duration | An inverse surface at the bottom center that leaves after `motion.duration.toast`, with the mark of its `tone` before the message. Announced politely, without taking focus |
| ToastQueue | toasts, onClose | The app's toasts one at a time, in order: the first of `toasts`, then the next `motion.duration.normal` after it has gone, each a Toast announced on its own. `queueToast` adds one, keeping at most three waiting and replacing a repeat of the last to wait |
| Skeleton | shape: text, rect, circle. width, height | Pulses between two neutral fills, and stands still with reduced motion. Hidden from assistive technologies |
| SearchField | label, value, placeholder, onSubmit, clearLabel, disabled | A pill-shaped field with a search mark and a clear control. `label` is required and not shown |
| RadioGroup | label, options (value, label, description), value, error, disabled | One choice among a few, applied later with a form. The whole row of an option is pressable, and the chosen one has a dot |
| Select | label, options, value, values, placeholder, description, error, disabled, multiple | Looks like a TextField. Its list opens with Menu's surfaces: a popup for pointer input, a bottom sheet for touch. The chosen option has a check. With `multiple`, each choice adds or takes away an option and the list stays open; the field shows the chosen labels in the options' order |
| Combobox | label, options, value, values, multiple, placeholder, description, error, emptyLabel, onCreate, disabled | A field that finds an option of a long list by part of its name. As the person types, the options whose label holds it open under the field, those that start with it first, and the first is highlighted, so Enter chooses it; accents and case do not matter. With `multiple`, chosen options appear as removable tags and toggling keeps the list open. Only an option can be chosen: leaving the field puts back the chosen label. With `onCreate` a last row offers to make an option of what was typed, where none has that name. On touch, a bottom sheet with a search field over the options. Use Select for a list short enough to read |
| DatePicker | label, value, min, max, isDateUnavailable, placeholder, description, error, previousLabel, nextLabel, disabled | Looks like a Select, with the chosen day in the language's medium form. Opens a calendar of one month on the chosen day, or on today held between `min` and `max`: a popup for pointer input, a bottom sheet for touch. Days outside them are dimmed and cannot be chosen; today has a ring and the chosen day a filled circle. One day only, without typing. A day for which `isDateUnavailable` is true, one that is booked, looks as the days outside `min` and `max` do and cannot be chosen. |
| DateRangePicker | label, value (start, end), min, max, isDateUnavailable, minLength, maxLength, placeholder, description, error, startLabel, endLabel, previousLabel, nextLabel, disabled | Looks like a DatePicker, with both days in the language's medium form, said once where they share a month or a year. Opens a calendar of two months side by side, or one where the window is narrow, under a summary of the two ends. The first day pressed starts the range and the second ends it, with a band between them that previews the range under the pointer or the keyboard; a day before the start starts again from there, and the days `minLength` and `maxLength` rule out cannot be the end. The change is reported once, with both days. On a touch screen (Compose on a phone, and React Native) the calendar opens in a tall bottom sheet of months scrolling down, with a Done button. No range holds a day for which `isDateUnavailable` is true. |
| TimePicker | label, value, min, max, step, placeholder, description, error, disabled | Looks like a Select with a clock, the chosen time on the locale's own clock ("9:30 AM", "09:30"). Opens the times from `min` to `max`, `step` minutes apart, 30 unless set, with the chosen one checked and in view; typing the hour jumps to it. The value is `HH:MM` on a 24-hour clock whatever the field shows. On touch, the times open in a bottom sheet, as a Select's options do |
| Slider | label, value, values, range, min, max, step, showValue, onChangeEnd, disabled | A track with an accent fill and an outlined thumb, or two independently named thumbs with `range`. Values snap to `step`, and each arrow key moves one step. `onChangeEnd` tells that the person let go, for what is too much to do at each step |
| ProgressRing | value, label, size: sm, md, lg, showValue | A determinate circular progress indicator from 0 to 1, for uploads and timers |
| ToggleGroup | label, options, values, multiple, size: sm, md, lg, disabled | Joined toggle buttons with roving keyboard focus, supporting single (deselectable) or multiple active items, icons, and disabled items |
| FileUpload | label, files, accept, multiple, maxFiles, maxFileSize, description, error, disabled | Drag-and-drop zone with picker button on pointer clients; picker trigger and chosen file list on touch clients, degrading cleanly without mandatory native picker plugins. A file's `status`, `progress` and `error` show its upload in its row, as the app says them |
| Thumbnail | src, alt, ratio: 16:9, 1:1, 4:3, 9:16. badge, progress | A picture in a fixed shape. While it loads or when it fails, an empty place with a picture mark. `progress` draws a bar across the bottom |
| MediaCard | layout: vertical, horizontal. thumbnail options, title, meta, leading, action, onPress | A thumbnail with its title (two lines at most) and details. Pressable as a whole without a surface at rest; its action stays a control of its own |
| SectionHeader | title, description, icon, action, level | The title row of a group of content. The title is a heading at `level` |
| EmptyState | icon, title, description, action | Centered, with an illustrative icon at `size.icon.xl` and one action at most |
| Accordion | items (value, title, description, content), expanded, multiple | Hairline-separated items whose bodies open under their titles. One at a time unless `multiple` |
| Sidebar | sections (title, items: value, label, icon, count), value, label, collapsed, header, footer | The top-level places of an app beside its content, in a window, on a tablet or on an unfolded screen; in the drawer of an AppShell on a phone. Rows are compact list rows, or as high as a touch target under a finger; the current one is selected and its icon filled. Collapsed, it is a rail of icons, each of which keeps its name for a screen reader, and shows it in a Tooltip where there is a pointer |

Four additional navigation and sheet components exist only on the touch-oriented platforms (React Native, Compose, Flutter, and SwiftUI) and on NSH, which runs on both kinds of device:

| Component | Options | Rule |
| --- | --- | --- |
| TopBar | title, back action, trailing, surface | Matches the page background with no bottom border. The back button is a circular control whose press area is as large as the minimum touch target |
| TabBar | items (label and icon), value, surface | Holds three to five top-level destinations. Floats above the bottom edge as a capsule, with the active tab enclosed in its own pill so selection does not depend on color |
| NavigationRail | items (label and icon), value, label, header, footer, surface | Vertical top-level navigation along the leading edge of tablets and unfolded foldables, between TabBar on phones and Sidebar where there is more room |
| BottomSheet | open, title, content, surface | Floats inset from the screen edges. Closes when tapping the scrim, dragging down, or pressing the back button |

All four default to `solid`. With `surface="glass"`, a navigation bar or rail uses `color.glass.tint` over the backdrop. The bottom sheet keeps its scrim and uses `tint-strong` so secondary text, links and the drag handle stay legible. Give a trailing action on a glass TopBar its own opaque fill. The back button and the selected tab already have one.

<!-- @if mobile-react-native -->
In React Native, import `GlassScene` and `GlassBackdrop` from `@acme/ui-native/glass`. Put the content to blur inside the backdrop, and place the bars and sheet beside it inside the same scene. From `apps/mobile`, `pnpm exec expo run:ios` or `pnpm exec expo run:android` builds the app with the library's native settings module. It listens for changes to power-saving and accessibility settings. iOS Liquid Glass draws the system material. For the blur tier, Expo exposes an Android blur radius and an iOS material intensity. Saturation follows the platform material. Expo Go uses the opaque fallback because its binary omits the settings module. Open `/design?section=glass` in a native build to see the available material, and append `&sheet=1` to open its sheet.

Append `&autoscroll=1` for the ten-second scroll. `&glass=native`, `blur` or `solid` selects a preview tier when the device allows it. The `XDS_GLASS_FRAMES` result includes the actual tier and UI callback gaps. For a sheet, the sampler waits for its own resolved material, the native modal to appear, and its entrance to finish. The result records those milestones and the opening phase separately. The top-level window starts when the scene is ready, `firstUpdateMs` measures the wait until the first scroll command, and `motion` starts at that command and covers ten full seconds. For a separate comparison after a two-second pause, append `&settle=1`.
<!-- @endif -->

<!-- @if nsh-ui -->
NSH is one library for the desktop and the phone, so its components decide by the input in effect, not by the platform they were built for: the input (`acme_ui_nsh::input()` in Rust) is a pointer on a desktop and a finger on iOS and Android, each with its sizes, and what opens beside its trigger under a pointer (Menu, Popover, Select, Combobox, TimePicker, ColorPicker, DateRangePicker) opens as a bottom sheet under a finger. An app pins one (`set_input` in Rust, `Theme.setInput` in TSX), which the design preview's Pointer / Touch switch does to draw either form on any machine. A glass bar or sheet uses NSH's native `glassEffect` (Apple Liquid Glass on iOS 26+/macOS 26+ and NSH's runtime-shader glass on Android 13+) with `backdropFilter` blur and saturation fallback elsewhere.
<!-- @endif -->

<!-- @if ts-nsh -->
In TSX the same library is the NSH module `@acme/ui-nsh`: `import { Button, Dialog, Theme } from "@acme/ui-nsh"`. A component takes the contract's own names for its props and events, an event's handler takes one object whose `value` is what it reports, and a component shows the value the app gives it, so the app keeps what `onChange` reports and gives it back. A container's JSX children are what it holds; a part with a name (`trigger`, `actions`, `leading`) is a prop that takes JSX; and what an item of an Accordion, Tabs, a Carousel or a Splitter shows comes from `renderItem` or `renderPanel`, since an item crosses to Rust as data. `Theme` sets what the components are drawn with (`setMode`, `setContrast`, `setDensity`, `setDirection`, `setLocale`, `setInput`), and the app's own views take the same tokens from `packages/tokens` (`apps/nsh-ts/src/theme.ts`).
<!-- @endif -->

<!-- @if dart-flutter -->
Flutter exposes the components through `package:acme_ui/acme_ui.dart` with `AcmeTheme` above the screen. Its token values are Dart values including `Color`, `TextStyle` and `Duration`, held in a `ThemeTokens` that `AcmeTheme` provides, and the components read them with `AcmeTheme.of(context)`. The mobile sample takes the touch sizes. A `GlassScene` groups the backdrop filters of its bars. An open glass sheet samples the scrimmed page separately. The Flutter preview and reference tasks are listed in [the Flutter guide](../flutter/README.md).
<!-- @endif -->

The token build checks glass text on both black and white backdrops in each color mode and theme. The foreground needs 4.5:1 contrast and the sheet handle needs 3:1. The opaque fallback uses `color.glass.fallback`. `glass.blur` is the Gaussian standard deviation in logical pixels, and `glass.saturation` multiplies the blurred backdrop's saturation before tinting.

Six components exist only on the pointer-oriented platforms (the web clients and GPUI) and on NSH:

| Component | Options | Rule |
| --- | --- | --- |
| Drawer | open, title, side: start or end, description, dismissible, closeLabel, actions | A modal side panel. Focus stays inside and returns to its opener; Escape closes inner overlays first. Logical edges follow RTL. BottomSheet is the separate touch counterpart |
| Kbd | label | Displays a keyboard shortcut with the theme’s monospace font |
| HoverCard | trigger, children, placement, open, defaultOpen, openDelay, closeDelay, onOpenChange | Interactive preview beside a hovered or focused control. Escape dismisses it |
| Splitter | label, panels, orientation, sizes, defaultSizes | Drag the separator or use the arrow keys, Home and End to resize panes |
| TreeView | label, nodes, expanded, selected, multiple | Navigate a hierarchy with arrows, Home, End and typeahead. A click or Enter on a branch selects it and opens or closes it. With `multiple` on the web, Shift selects a range from the row last chosen and Ctrl or Cmd with A selects every enabled row shown |
| Tooltip | label, shortcut, placement | Shows after `motion.duration.tooltip-delay` of hover and at once on keyboard focus. It describes a control and never holds anything pressable; the control still needs a name of its own. A touch screen has no hover |

These tables are maintained by hand as a quick overview. `design/components.json` is the source of truth for client coverage and documented `differences`; run `xds components` or see the [components index](https://xds.studiocyf.app/components/) for the full matrix.

Icons are passed as slots: a TabBar item or a ListRow accepts any element, and `Icon` is the component the design system provides.

Interactive states:

| State | Rule |
| --- | --- |
| hover, pressed | Each state steps one shade darker; touch devices do not use hover. Pressing a button also scales it down slightly, providing non-color feedback |
| focus | Focus rings appear only during keyboard navigation |
| disabled | Recolored using dedicated disabled tokens rather than reduced opacity, since a semi-transparent colored fill can still look interactive |
| loading | Preserves both its text label (keeping button width stable) and its active colors, since the action is in progress rather than unavailable |
| invalid | Switches to a thicker red border and replaces the helper description with the error message; clear the error state as soon as the user edits the field |

Clearing the error state on edit avoids a common web form trap: when an invalid state blocks form submission, leaving the field marked invalid while the user types prevents them from submitting the corrected value.

### Platform implementations

| | Web (React) | Web (Solid) | Web (Vue) | Web (Svelte) | Desktop | Mobile | Kotlin | Flutter | Swift |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Package | `@acme/ui` on `@acme/ui-core` | `@acme/ui-solid` on `@acme/ui-core` | `@acme/ui-vue` on `@acme/ui-core` | `@acme/ui-svelte` on `@acme/ui-core` | `acme-ui` | `@acme/ui-native` | `kotlin/ui` | `acme_ui` | `AcmeUI` |
| Built on | Zag.js state machines and native inputs | Zag.js state machines and native inputs | Zag.js state machines and native inputs | Zag.js state machines and native inputs | GPUI Component | React Native primitives | Compose foundation | Flutter widgets | SwiftUI and UIKit |
| Runs on | Browsers | Browsers | Browsers | Browsers | macOS | iOS, Android | Android, iOS, desktop (JVM) | iOS, Android | iOS |
| Tokens arrive as | CSS custom properties and a Tailwind theme | CSS custom properties and a Tailwind theme | CSS custom properties and a Tailwind theme | CSS custom properties and a Tailwind theme | Rust values in a `Theme` that the app registers (`set_theme`) | TypeScript values in a `Theme` that `AcmeTheme` provides | Compose values (`Color`, `Dp`, `TextStyle`) in a `Theme` that `AcmeTheme` provides | Dart values (`Color`, `TextStyle`, `Duration`) in a `ThemeTokens` that `AcmeTheme` provides | Swift values (`Color`, `CGFloat`, `Font`) in `AcmeTheme` |
| Sizes | Follow the input device | Follow the input device | Follow the input device | Follow the input device | Pointer | Touch | Touch on phones, pointer on desktop | Touch | Touch |
| Design preview | `/design` | `/design` | `/design` | `/design` | `acme --design` | `/design` | The button on the home screen | The button on the home screen or `/design` | `AcmeApp` / `mise run //swift:render` |

On the web, React (`@acme/ui`), Solid (`@acme/ui-solid`), Vue (`@acme/ui-vue`), and Svelte (`@acme/ui-svelte`) share the framework-free core `@acme/ui-core` so all four render and behave identically. `@acme/ui-core` owns shared prop types, Tailwind class recipes, pure DOM helpers (overlay exit transitions, accordion panel heights, list keyboard paging), and component stylesheets scoped to part classes, native pseudo-classes, `aria-*` attributes, and Zag.js state attributes. Interactive overlays and composite controls (`Dialog`, `Menu`, `Select`, `Slider`, `Tabs`, `Tooltip`, `Accordion`) use Zag.js state machines through each framework's adapter; selection controls and inputs (`Switch`, `Checkbox`, `RadioGroup`, `SegmentedControl`, `TextField`, `SearchField`) wrap native HTML inputs for built-in form and screen-reader support; remaining components are styled HTML elements. Additional web frameworks can be built on the same core.

On desktop, `acme_ui::init` registers the generated `DEFAULT_THEME` with the app, and the components read every token from the registered theme with `theme(cx)` and `palette(cx)`. `set_mode` and `set_theme` apply the registered theme's tokens to GPUI Component's theme as well. `button` and `switch` return GPUI Component controls configured with token values, `checkbox` draws GPUI Component's with a mixed state of the library's own, while Badge, Banner, TextField, SegmentedControl, Avatar, ProgressBar, ListRow, `card`, `divider`, and `text` are rendered directly with GPUI primitives.

On mobile, components are built directly on React Native's `Pressable` and `TextInput` without a third-party UI library, and text scales with the OS font size preference. They give their role, name, and state to VoiceOver and TalkBack with React Native's `role` and `aria-*` props, which react-native-web also renders as HTML. The older `accessibility*` props stay only where React Native has no ARIA equivalent: a hint, the `adjustable` and `text` roles, Android's drop-down list, and the modal flag of a sheet or dialog. They also stay on `ScrollView`, `ActivityIndicator`, and `react-native-svg`'s `Svg`, which pass their props to the native view without reading `aria-*`.

The Kotlin client is a single Compose Multiplatform library targeting Android, iOS, and desktop. Like the React Native implementation, it builds on Compose foundation without Material components so that all styling comes directly from the tokens.

Platform differences:

| | Difference |
| --- | --- |
| Disabled controls | Web, mobile, Compose, and GPUI buttons recolor disabled controls with dedicated tokens; on the GPUI desktop client, GPUI Component dims switches and checkboxes with opacity |
| An invalid field | Web and mobile thicken the field border; desktop draws a second outline around the field |
| The banner's mark | Web renders a shape icon; desktop and mobile render a letter inside a circle |
| Scrollbars | The browser draws them on the web, in its own colors except on a select's list, which tints them with the text color; the GPUI desktop client draws GPUI Component's, with a thumb of `border.strong` |

### The design preview

Every platform includes a design preview screen that renders all tokens and components in the same order: colors, typography, spacing/radius/sizes, buttons, text fields, selection controls, badges, banners, cards, lists, and (on touch platforms) navigation components. This makes it easy to place two platforms side by side for visual comparison. Color swatches are generated directly from the token exports, so newly added color tokens appear in the preview automatically.

The web apps share a single design preview defined as typed data in `packages/ui-core/src/preview`—covering sections, component props and children, state slots, and token specimens. Each web library supplies a thin renderer (`src/preview.tsx`, `src/preview.ts` in Vue, or `src/preview/` in Svelte, exported at `./preview`), and the behavior tests render their screens the same way. Because the preview data is checked against the shared prop types and each renderer is checked against its library, missing components or mismatched props fail type-checking immediately.

| | How to open it | Entry point | Light and dark |
| --- | --- | --- | --- |
| Web | `mise run //web:dev`, then `http://localhost:5173/design` | The button on the home screen | Follows the system. `?theme=light` and `?theme=dark` pin the mode |
| Web (Solid) | `mise run //web-solid:dev`, then `http://localhost:5174/design` | The button on the home screen | Follows the system. `?theme=light` and `?theme=dark` pin the mode |
| Web (Vue) | `mise run //web-vue:dev`, then `http://localhost:5175/design` | The button on the home screen | Follows the system. `?theme=light` and `?theme=dark` pin the mode |
| Web (Svelte) | `mise run //web-svelte:dev`, then `http://localhost:5176/design` | The button on the home screen | Follows the system. `?theme=light` and `?theme=dark` pin the mode |
| Desktop | `mise run //desktop:design` or `acme --design` | The button in the home window | Follows the system. Use the window toggle button, or pass `--light` or `--dark` |
| Mobile | The `/design` screen | The button on the home screen | Follows the system |
| Kotlin | `mise run //kotlin:design` on desktop; the home screen button elsewhere | The button on the home screen | Follows the system. Includes an in-app mode switch |
| Flutter | `mise run //flutter:ios` or `mise run //flutter:android` (`mise run //flutter:render` renders the screens off screen) | The button on the home screen, or `/design` | Follows the system. Includes an in-app mode switch, or `?theme=light` and `?theme=dark` |
| Swift | `mise run //swift:ios` (`mise run //swift:render` renders the preview PNGs in the iOS Simulator) | The button on the home screen | Follows the system. Includes an in-app mode switch |

To support automated screenshot scripts that cannot scroll or tap interactively: web sections expose URL hash anchors (`/design#buttons`) and `?open=<overlay>`, the desktop binary accepts `--scroll <pixels>` and `--open <overlay>`, and the mobile preview accepts `?section=<key>` (such as `navigation`), `?from=<section number>`, `?sheet=1`, `?menu=1`, `?popover=1`, `?select=1`, `?datepicker=1`, `?daterange=1`, `?dialog=1`, and `?toast=1`. The overlays are `menu`, `popover`, `select`, `dialog`, `toast`, and, on the pointer clients, `drawer`, `hovercard`, `colorpicker`, and `tooltip`; the web previews and the desktop binary also open `datepicker` and `daterange` (the first date range picker with its calendar).

On the web, the preview code is lazy-loaded only when navigating to `/design`. Static file hosts must be configured to serve `index.html` for `/design`.

## Design conventions

The visual design follows conventions shared across widely used open-source design systems as of late 2026, checked against their source code and documentation: [shadcn/ui](https://ui.shadcn.com/docs/theming), [Radix Themes](https://github.com/radix-ui/themes), [Primer](https://primer.style/product/primitives/size), [Material 3 Expressive](https://developer.android.com/jetpack/androidx/releases/compose-material3), and Apple's current platform design language.

| Convention | In this template |
| --- | --- |
| Cards separated by a subtle ring and soft shadow rather than a heavy border | `border.default` plus `shadow.subtle` on an off-white page background |
| A single base radius scaled across component sizes | sm 6, md 10, lg 16, xl 24 |
| Control heights of 32 to 36px with 14px labels for pointer devices, 44px and up for touch | 36 and 48 at the default size |
| Outlined secondary buttons paired with filled primary buttons | `button.secondary.border` |
| Pill-shaped badges | `Badge` |
| Slight scale-down animation on button press | `motion.press-scale` |
| Capsule buttons and floating navigation bars on touch platforms | `size.button-radius`, `TabBar`, `BottomSheet` |

Two intentional departures from those systems:

- Text field borders maintain a 3:1 contrast ratio against their background. Several of the systems above use lower-contrast borders, whereas here every input field must be identifiable by its outline alone.
- Hover and pressed states are defined as explicit solid colors rather than opacity overlays. Neither GPUI nor React Native supports runtime color blending, and explicit values allow the build script to verify contrast ratios statically.

## Keeping platforms consistent

| Area | Mechanism | Status |
| --- | --- | --- |
| Token values | Generated files are committed, and CI regenerates and diffs them | Automated |
| Contrast | The token build verifies every foreground/background pairing in both modes | Automated |
| Component APIs | `design/components.json` declares every component's props, flags, events, types, and platform naming rules; per-client tests (`packages/ui-core/src/api.test.ts`, `packages/ui-native/src/api.test.ts`, `ApiContractTest.kt`, `api_contract_test.dart`, `crates/acme-ui/src/api_contract.rs`, `ApiContractTests.swift`) verify each client's signatures in both directions and `xds doctor` validates the contract | Automated |
| Visual appearance | Compare the design preview screens visually across platforms. The web apps draw one preview from shared data, and `mise run compare:previews` compares all four web frameworks pixel by pixel automatically in CI | Automated (web); manual across platforms |

## Known limitations

| | Issue | Mitigation |
| --- | --- | --- |
| Zag.js | The web libraries run on a 2.0 prerelease, and its stylesheet selects on Zag's state attributes, which can change before 2.0 is stable | Every `@zag-js` package is pinned to the same exact version. Run the behavior tests and check the design previews when moving to another |
| GPUI Component | Still on 0.x with weekly releases | Pinned to an exact version and wrapped behind `acme-ui` |
| Mobile | Checked on the iOS simulator and Android emulator in both light and dark modes, but physical devices have not been checked | |
| Desktop accessibility | Automated AccessKit (GPUI), Compose semantics/AWT (JVM), Chromium/Electron, and Playwright WebKit (Tauri) checks run in CI, and live macOS `NSAccessibility` (`AXUIElement` / `AXObserver`) bridge audits have passed with zero anomalies; human spoken-audio listening passes with VoiceOver, NVDA, and Orca remain open | See [Desktop accessibility](#desktop-accessibility), `tools/repo/desktop-a11y-checklist.md`, and `design/components.json` `differences` for verified coverage and confirmed upstream GPUI/Compose AWT bridge limits |
| Korean line breaking on Android | React Native does not expose a word-boundary line-break option on Android | |
| Localization | No full app-level i18n framework is included; built-in component `Labels` presets (`en`, `ko`, `ja`, `zh-Hans`, `es`, `de`, `fr`, `ar` with LTR/RTL direction metadata) are generated from `design/locales.json` for every client | Pass `locale` (and optional `applyDirection`) to `Labels` (or `set_locale_tag` in GPUI), override individual keys as needed, and test RTL previews via `?locale=ar` / `?dir=rtl` / `--locale ar` |
| More contrast | Android before 14 offers apps no contrast setting, and the JVM cannot read the desktop's | High contrast text is read on React Native; elsewhere the app passes `contrast` itself |
