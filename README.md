# xds

[한국어](README.ko.md)

[![npm](https://img.shields.io/npm/v/@xds/cli?label=npm)](https://www.npmjs.com/org/xds)
[![@xds/tokens downloads](https://img.shields.io/npm/dm/@xds/tokens?label=%40xds%2Ftokens)](https://www.npmjs.com/package/@xds/tokens)
[![pub.dev](https://img.shields.io/pub/v/xds_ui?label=pub.dev)](https://pub.dev/packages/xds_ui)
[![pub.dev downloads](https://img.shields.io/pub/dm/xds_ui?label=pub.dev)](https://pub.dev/packages/xds_ui)
[![pub points](https://img.shields.io/pub/points/xds_ui)](https://pub.dev/packages/xds_ui/score)
[![Maven Central](https://img.shields.io/maven-central/v/io.github.kjmin-dev/xds-ui?label=Maven%20Central)](https://central.sonatype.com/artifact/io.github.kjmin-dev/xds-ui)
[![crates.io](https://img.shields.io/crates/v/xds-ui?label=crates.io)](https://crates.io/crates/xds-ui)
[![SwiftPM](https://img.shields.io/github/v/tag/kjmin-dev/xds-swift?label=SwiftPM)](https://github.com/kjmin-dev/xds-swift)

**One design system across different stacks.** Keep your frameworks and languages while sharing design tokens, component options, and brand decisions across React, Solid, Vue, Svelte, React Native, Compose Multiplatform, Flutter, and GPUI. Install the published libraries from npm, Maven Central, crates.io, and pub.dev into existing apps, or scaffold a standalone repository containing only the clients you choose with the `xds` CLI. See [Why xds](docs/why-xds.md) for what is shared, what each app keeps, and what the automated checks prove.

![The web and desktop design previews](docs/images/overview.png)

![The React Native and Compose Multiplatform design previews](docs/images/mobile.png)

| Client | Runs on | Stack | Components | App |
| --- | --- | --- | --- | --- |
| `web-react` | Browsers | React 19, Vite, Tailwind v4, Zag.js | `packages/ui`, `packages/ui-core` | `apps/web` |
| `web-solid` | Browsers | SolidJS 2, Vite, Tailwind v4, Zag.js | `packages/ui-solid`, `packages/ui-core` | `apps/web-solid` |
| `web-vue` | Browsers | Vue 3, Vite, Tailwind v4, Zag.js | `packages/ui-vue`, `packages/ui-core` | `apps/web-vue` |
| `web-svelte` | Browsers | Svelte 5, Vite, Tailwind v4, Zag.js | `packages/ui-svelte`, `packages/ui-core` | `apps/web-svelte` |
| `desktop-electron` | macOS, Windows, Linux | Electron, Chromium | Selected web app | `apps/desktop-electron` |
| `desktop-tauri` | macOS, Windows, Linux | Tauri 2, WebView | Selected web app | `apps/desktop-tauri` |
| `desktop-gpui` | macOS | Rust, GPUI, GPUI Component | `crates/acme-ui` | `apps/desktop` |
| `rust-nsh` | macOS, Windows, Linux, iOS, Android | Rust, Native Shell (NSH) | `crates/acme-ui-nsh` | `apps/nsh` |
| `ts-nsh` | macOS, Windows, Linux, iOS, Android | TypeScript (TSX), Native Shell (NSH) | `crates/acme-ui-nsh` | `apps/nsh-ts` |
| `mobile-react-native` | iOS, Android | React Native, Expo | `packages/ui-native` | `apps/mobile` |
| `kotlin-compose` | Android, iOS, desktop | Kotlin Multiplatform, Compose Multiplatform | `kotlin/ui` | `kotlin/androidApp`, `kotlin/iosApp`, `kotlin/desktopApp` |
| `dart-flutter` | Android, iOS | Dart, Flutter widgets | `flutter/ui` | `flutter/app` |
| `ios-swiftui` | iOS | Swift, SwiftUI, UIKit | `swift/ui` | `swift/app` |

The web clients can be combined in one project: each has its own directory, port, and `mise` alias. `packages/ui-core` holds what the web libraries share (prop types, class recipes, and the stylesheet), so that each framework's library adds only its components, and the web clients look and behave the same.

`acme` is a placeholder name that `xds create` replaces with your project name.

## Getting started

Use xds in two ways: install the [published libraries](docs/library.md) into existing apps from each platform's registry, or scaffold a standalone project with the `xds` CLI:

```sh
xds create my-app
```

`xds` prompts for a project name, the clients to include, and a color theme, then generates a repository containing only those clients. As you move through the theme list, it renders a preview of each theme in the terminal. Each prompt starts at its default (the directory name, the React web client, and the indigo theme), and `--yes` takes those defaults without asking.

```sh
# Or without questions:
xds create my-app --name orbit --targets web-react,kotlin-compose --theme ocean
xds create orbit-desktop --name orbit --targets desktop-electron --wrap web-vue
xds add desktop-gpui          # add a client later
xds remove desktop-gpui       # or take one out
xds upgrade                   # bring the project to this version of xds (xds diff shows how)
xds theme sunset              # change the theme later
```

![Terminal theme preview rendered by xds](docs/images/themes.png)

### Installing xds

Install from npm (`@xds/cli`) or run directly with `npx`:

```sh
npm install --global @xds/cli
# or without installing globally:
npx @xds/cli create my-app
```

Or install the standalone binary with the installer script on macOS and Linux:

```sh
curl -fsSL https://raw.githubusercontent.com/kjmin-dev/xds/main/install.sh | sh
```

On Windows, in PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -c "irm https://raw.githubusercontent.com/kjmin-dev/xds/main/install.ps1 | iex"
```

Update an installed CLI (and its embedded MCP server) with `xds self-update` (`xds self-update --check` to check first).

Or build it from a local checkout:

```sh
git clone https://github.com/kjmin-dev/xds && cd xds
mise install
cargo install --path cli
```

See the [CLI documentation](docs/cli.md) for a full reference of all commands, how the template is filtered down to the selected clients, and how to add a new client stack.

## For coding agents

`xds` also includes commands for inspecting the design system, whether you are working in a terminal or running a coding agent:

```sh
xds tokens button.primary                         # token values in light and dark
xds components Button                             # options, states, and the source file on each client
xds contrast text.secondary background.surface    # WCAG contrast in both modes
xds doctor                                        # is the project in a consistent state?
```

Every command accepts `--json` for structured output. The repository also integrates with coding agents in three ways:

- `AGENTS.md` documents the design system rules and conventions. `xds create` generates a tailored copy for each new project covering only the selected clients.
- `skills/xds` is an [Agent Skill](https://agentskills.io). Install it with `npx skills add kjmin-dev/xds`, or in Claude Code with `/plugin install xds --marketplace kjmin-dev/xds`.
- `xds mcp` runs a Model Context Protocol server over stdio that exposes the same commands as MCP tools (including `self_update`): `claude mcp add xds -- xds mcp`, or without installing first via npm: `claude mcp add xds -- npx -y @xds/cli@latest mcp`.

See the [CLI documentation](docs/cli.md#for-scripts-and-agents) for details on the JSON output format and exit codes.

## What's included

- `design/tokens` contains the design tokens in DTCG format: a color palette, light and dark semantic colors, component-specific colors, typographic roles, spacing, border radius, motion, shadows, and control sizes for pointer and touch input.
- `design/themes` provides five color themes: `indigo` (the default), `ocean`, `forest`, `sunset`, and `plum`. Each theme defines an accent ramp and a neutral ramp, and every theme passes all contrast checks.
- `tools/design-build` compiles the tokens into CSS custom properties, a Tailwind theme, TypeScript constants, Rust constants, Compose values, Dart constants, and Swift constants. It runs on plain Node with no external dependencies, and fails the build if any color pairing falls below its required WCAG contrast ratio.
- Every client implements the same set of components with matching names and options: <!-- components: written by `mise run tokens` from design/components.json -->
  Accordion,
  AgentApproval,
  AlertDialog,
  AppShell,
  AspectRatio,
  Avatar,
  AvatarStack,
  Badge,
  Banner,
  BarList,
  Breadcrumb,
  Button,
  ButtonGroup,
  Calendar,
  Card,
  Carousel,
  Chart,
  Checkbox,
  CheckboxGroup,
  Chip,
  ChipBar,
  CodeBlock,
  Collapsible,
  ColorPicker,
  Combobox,
  Conversation,
  CopyButton,
  CountBadge,
  DatePicker,
  DateRangePicker,
  DateTimePicker,
  DescriptionList,
  Dialog,
  DiffView,
  Divider,
  EmptyState,
  Fieldset,
  FileUpload,
  FormField,
  FormWizard,
  Icon,
  IconButton,
  InputGroup,
  Lightbox,
  Link,
  ListRow,
  MediaCard,
  Menu,
  Message,
  Meter,
  NativeSelect,
  NumberField,
  Pagination,
  PinInput,
  Popover,
  ProgressBar,
  ProgressRing,
  PromptInput,
  RadioGroup,
  Rating,
  Reasoning,
  SearchField,
  SectionHeader,
  SegmentedControl,
  Select,
  Sidebar,
  Skeleton,
  Slider,
  SortableList,
  Sources,
  Sparkline,
  Spinner,
  SplitButton,
  Spoiler,
  Stack,
  StatCard,
  StatusDot,
  Steps,
  Switch,
  Table,
  Tabs,
  TagInput,
  Text,
  TextField,
  Thumbnail,
  Timeline,
  TimePicker,
  Toast,
  ToastQueue,
  ToggleGroup,
  ToolCall,
  Tour,
  and Tracker. <!-- /components -->
  The four touch clients (React Native, Compose, Flutter, and SwiftUI) also provide TopBar, TabBar, NavigationRail, and BottomSheet, and the pointer clients (the four web clients and GPUI) provide Drawer, HoverCard, Kbd, Splitter, Tooltip, and TreeView. NSH runs on both kinds of device from one library, so it provides both sets, and its components take the form of the device they run on: compact and opening beside their trigger under a pointer, at touch sizes and opening as a bottom sheet under a finger.
- Each app includes a design preview screen that renders every token and component in a single view. The web apps share one, defined once as typed data in `packages/ui-core` and drawn by a small renderer in each web library.

See the [design system documentation](docs/design-system.md) for the rationale behind this structure and the conventions it adopts from current open-source design systems.

xds reaches an app in two ways: by scaffolding, or as packages that an existing app installs from its platform's registry. Each release publishes the web and React Native components to npm ([the web library](docs/web-library.md), [the React Native library](docs/react-native-library.md)) and the Compose components to Maven Central ([the Compose library](docs/compose-library.md)), the GPUI components to crates.io ([the GPUI library](docs/gpui-library.md)) and the Flutter components to pub.dev ([the Flutter library](docs/flutter-library.md)). [xds as a library](docs/library.md) is the design for every registry: the names, the customization model, the version policy, and the order of work. [The A2UI extension](docs/a2ui.md) is the component contract as a catalog an agent can draw from; its React package, `@xds/a2ui-react`, joins each release on npm as a `preview` extension of the web library, and draws A2UI's basic catalog with the xds components too. [A2UI for React](docs/a2ui-react.md) says how an app uses it.

## Working in this repository

Install [mise](https://mise.jdx.dev) to set up the pinned versions of Node, pnpm, Rust, and Java:

```sh
mise install
mise run check          # everything CI runs
```

| Task | Command |
| --- | --- |
| Start the web app | `mise run //web:dev`, then open `http://localhost:5173` |
| Open the web design preview | Visit `http://localhost:5173/design` |
| Start the Solid web app | `mise run //web-solid:dev`, then open `http://localhost:5174` |
| Open the Solid design preview | Visit `http://localhost:5174/design` |
| Start the Vue web app | `mise run //web-vue:dev`, then open `http://localhost:5175` |
| Open the Vue design preview | Visit `http://localhost:5175/design` |
| Start the Svelte web app | `mise run //web-svelte:dev`, then open `http://localhost:5176` |
| Open the Svelte design preview | Visit `http://localhost:5176/design` |
| Start the GPUI desktop app | `mise run //desktop:dev` |
| Open the GPUI design preview | `mise run //desktop:design` |
| Start the NSH app on this machine's desktop | `mise run //nsh:dev` |
| Open the NSH design preview | `mise run //nsh:design` |
| Run the NSH app in the iOS Simulator, or on Android | `mise run //nsh:ios`, `mise run //nsh:android` (after `mise run //nsh:setup`) |
| Start the NSH app in TSX on this machine's desktop | `mise run //nsh-ts:dev` (after `mise run //nsh-ts:setup`) |
| Run the NSH app in TSX in the iOS Simulator, or on Android | `mise run //nsh-ts:ios`, `mise run //nsh-ts:android` |
| Start the React Native app | `mise run //mobile:ios` or `mise run //mobile:android` |
| Check the React Native app against its Expo SDK | `mise run //mobile:check`, `mise run //mobile:bundle` |
| Run the Flutter sample on a phone | `mise run //flutter:ios`, `mise run //flutter:android` |
| Test Flutter and render its light and dark previews | `mise run //flutter:check`, `mise run //flutter:render` |
| Start the Compose desktop app | `mise run //kotlin:desktop` |
| Open the Compose design preview | `mise run //kotlin:design` |
| Install the Compose app on Android | `mise run //kotlin:android` |
| Regenerate token files | `mise run tokens` |
| List or apply a theme | `mise run theme`, `mise run theme ocean` |
| Run the CLI from source | `mise run xds -- list` |
| Run the documentation site | `mise run //docs:dev`, then open `http://localhost:4321` |
| Format the codebase | `mise run fmt` |

The tests of the web components run in Google Chrome, which `mise run check` needs installed. The GPUI desktop app requires macOS. Building the Compose app requires the Android SDK for Android and Xcode for iOS; see [kotlin/README.md](kotlin/README.md) for details. In the mobile apps, use the button on the home screen to open the design preview.

On the command line, `mise run check:js` type-checks and runs oxlint's type-aware rules with [tsrs](https://github.com/oxc-project/tsrs), an experimental Rust port of TypeScript 7.1, pinned to an exact release. Editors keep TypeScript's own language server; point them at the root `typescript` package, the version tsrs is held to. tsrs is built from one TypeScript commit, so upgrade the two together in the catalog in `pnpm-workspace.yaml`: move `typescript`, and move `tsrs` to the release that ports the same version (`pnpm view tsrs@<release> tsrs.typescriptVersion` shows the version a release ports). `mise run check:js` fails while they differ. The Vue packages check their `.vue` files with vue-tsc instead, on [typescript-native-bridge](https://www.npmjs.com/package/typescript-native-bridge), which keeps the TypeScript 6 API that vue-tsc and Vite's compiler for `.vue` files need over the TypeScript 7 checker. The Svelte packages type-check with svelte-check on the same TypeScript 7, under the catalog's `@typescript/native` alias; `.pnpmfile.cjs` gives svelte-check the TypeScript 6 it still reads `.svelte` files with.

`mise run check:js` also checks the React Native app against its Expo SDK: `mise run //mobile:check` fails when a native package is not at the version the installed SDK expects, and `mise run //mobile:bundle` bundles the app for iOS and Android. Add native packages with `pnpm exec expo install` in `apps/mobile`; [CONTRIBUTING.md](CONTRIBUTING.md) explains how to move to the next SDK.

## Changing the design

1. Edit the token JSON files in `design/tokens`, or switch themes with `mise run theme <name>`.
2. Run `mise run tokens` to regenerate the platform files. The build fails if a token is malformed or if any color pairing falls below its contrast threshold.
3. Commit both the updated token JSON files and the generated output.

## Repository layout

```text
design/tokens/          the source of truth
design/themes/          color themes
design/icons/           icons, as SVG files
tools/design-build/     tokens to platform files, plus the contrast check
packages/tokens/        generated CSS and TypeScript
packages/ui/            React web components
packages/ui-core/       prop types, classes, and CSS shared by the web components
packages/ui-solid/      Solid web components
packages/ui-vue/        Vue web components
packages/ui-svelte/     Svelte web components
packages/ui-native/     React Native components
crates/acme-tokens/     generated Rust
crates/acme-ui/         GPUI components
crates/acme-ui-nsh/     Native Shell (NSH) components, for the desktop and the phone
flutter/                Flutter widgets and the Android/iOS app (one pub workspace)
kotlin/                 Compose components and apps (a Gradle build of its own)
apps/web/               React app
apps/web-solid/         Solid app
apps/web-vue/           Vue app
apps/web-svelte/        Svelte app
apps/desktop/           GPUI app
apps/nsh/               NSH app (desktop, iOS, and Android from one crate)
apps/nsh-ts/            NSH app in TSX (desktop, iOS, and Android), on the same components
apps/mobile/            Expo app
apps/docs/              the documentation site (not copied into projects)
cli/                    the xds command-line tool
npm/                    @xds npm packages (CLI, web, React Native, A2UI) and publishing scripts
install.sh              the installer script
template.json           which paths belong to which client
```

## What has been checked

| | Status |
| --- | --- |
| Web | The React, Solid, Vue, and Svelte design previews checked in headless Chrome in both light and dark modes, and compared with each other screenshot by screenshot, every section and each open overlay. The four libraries draw one preview, defined once as data, from one stylesheet, and take their behavior from the same Zag.js machines |
| GPUI desktop | Run on macOS; design preview checked in both light and dark modes |
| NSH | The components tested headless as a desktop and as iOS and Android phones, and compiled for Linux, Android, Windows, and the iOS Simulator. The app run on macOS, in the iOS Simulator and on an Android emulator, with the design preview in light and dark modes. Windows, Linux and physical devices have not been run interactively. See [apps/nsh/README.md](apps/nsh/README.md) |
| NSH in TSX | Every prop and event TSX takes held to the contract. The app type checked and tested headless as a desktop and as a phone, pressed and typed in. The app run on macOS, in the iOS Simulator and on an Android emulator, with the design preview in light and dark modes. Windows, Linux and real devices have not been run. See [apps/nsh-ts/README.md](apps/nsh-ts/README.md) |
| React Native | Run on the iOS simulator in light and dark modes, including the bottom sheet. Android and physical devices have not been checked |
| Flutter | Linux widget goldens, Android APK and unsigned iOS simulator build. See [the Flutter tasks](flutter/README.md) |
| Compose | Checked on desktop, an Android emulator, and the iOS simulator; see [kotlin/README.md](kotlin/README.md) for details |
| `xds` | Generated projects for each client other than `web-solid`, `web-vue`, and `web-svelte` alone and for those four combined; each passed its own `mise run check` on macOS. Projects with `web-solid` alone, with `web-vue` alone, with `web-svelte` alone, and with two to four web clients passed their install, `check:js`, and the web builds. The Linux and Windows binaries and the release workflow have not been run |
| Accessibility | Contrast is verified by the build. The keyboard, focus, and ARIA behavior of the interactive web components is tested in headless Chrome, with the same checks for the React, Solid, Vue, and Svelte libraries. No client has been tested with a screen reader |

## License

[MIT](LICENSE)
