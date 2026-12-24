# The Native Shell (NSH) app in TSX

One TSX app for the desktop (macOS, Windows, Linux), iOS and Android, drawn with the platform's own views by [Native Shell](https://nsh.dev). Its components are those of `crates/acme-ui-nsh`, the Rust library a Rust app takes as a crate: NSH takes the same library into TSX as the module `@acme/ui-nsh`, so both front ends show the same components, drawn by the same code.

## What is here

| File | What it is |
| --- | --- |
| `App.tsx` | The app: a window on a desktop, a screen under a top bar on a phone |
| `src/Home.tsx` | The starter screen |
| `src/theme.ts` | The theme of the app's own views: the design tokens (`packages/tokens`) in the mode, the contrast and the input the components are drawn with |
| `src/design/` | The design preview: `DesignPreview.tsx` keeps the order of the sections, and each section has a file in `sections/` |
| `App.test.tsx` | The app's tests, which `nsh test` runs headless as a desktop and as a phone |
| `test/Parts.tsx` | A screen only the tests open, for what the design preview does not show |
| `nsh.json` | What `nsh` reads: the app's name and id, and the UI crate as a dependency (`"dependencies"`) |
| `nsh.lock` | The release of each dependency `nsh` resolved, which is committed |
| `mise.toml` | The tasks below |

## Write a screen

```tsx
import { signal, View } from "nsh";
import { Button, Text, TextField } from "@acme/ui-nsh";
import { space } from "./src/theme.ts";

function Greeting() {
  const name = signal("");
  return (
    <View style={{ gap: space[3] }}>
      <TextField label="Name" value={name()} onChange={(event) => name.set(event.value)} />
      <Text variant="heading">{`Hello, ${name()}`}</Text>
      <Button onPress={() => name.set("")}>Clear</Button>
    </View>
  );
}
```

- **Names.** A component's props and events are the contract's own (`design/components.json`): `iconStart`, `onChange`, `"body-strong"`. `nsh` reads the Rust types and writes their TypeScript declarations into `.nsh/types/@acme/ui-nsh.d.ts`, each with its description, so the editor completes them and `nsh check` holds the app to them.
- **Events.** A handler takes one object. The value an event reports is its `value`: `onChange={(event) => name.set(event.value)}`.
- **Values the app keeps.** A component shows the value it is given, so keep what `onChange` reports in a signal and give it back, as above. A field keeps its focus and a slider its drag while the app does.
- **What a component holds.** A container's JSX children are what it holds (`<Card>…</Card>`), and so is a `Dialog`'s, a `Drawer`'s, a `Popover`'s and a `BottomSheet`'s, which are made when it opens. A part with a name is a prop that takes JSX: `trigger={<Button>Open</Button>}`, `actions={…}`. A `Button`, a `Badge`, a `Banner` and a `Text` hold a string.
- **Lists of parts.** An item is data, so an `Accordion`, `Tabs` and a `Carousel` take what an item shows from `renderItem`, and a `Splitter` from `renderPanel`. A `Menu`'s item and a `Breadcrumb`'s place hold a `value`, which `onSelect` and `onPress` report.
- **The theme.** `Theme.setMode("dark")`, `setContrast`, `setDensity`, `setDirection`, `setLocale` and `setInput` change what the components are drawn with, and they follow the system until then. `src/theme.ts` keeps the same in signals for the app's own views, with the colors of `packages/tokens`: `colors().backgroundBase`, `space[4]`. Standalone `<Icon>` components default to the adaptive primary text color and accept an explicit `color` prop (`<Icon name="heart" color={colors().textAccent} />`).
- **The form of the device.** Under a pointer the components are compact and open their menus and pickers beside the trigger; under a finger they take the touch sizes and open them as a bottom sheet. `input()` of `src/theme.ts` says which, and `setInput` pins one, as the design preview's Pointer / Touch switch does on any machine.

A Rust component of the app's own goes in a crate beside it, which `nsh.json` names as `"rust"`: see NSH's guide to native modules.

## Run it

Everything here runs through NSH's `nsh` command line tool, at the same release as the NSH crates in the workspace's `Cargo.toml`, because it builds the app around those crates:

```sh
mise run //nsh-ts:setup   # installs that release of nsh into ~/.nsh
xds doctor                # with xds installed: says whether the nsh on PATH is that release
```

| Where | Command | Needs |
| --- | --- | --- |
| This machine's desktop | `mise run //nsh-ts:dev` | A Rust toolchain; on Linux, the GTK 4 development headers (`libgtk-4-dev`) |
| The design preview | `mise run //nsh-ts:design` | The same; pass `--light`, `--dark`, `--more-contrast`, `--compact`, `--rtl`, `--touch`, `--pointer`, or `--locale <tag>` via `ACME_LAUNCH_ARGS` |
| The iOS Simulator | `mise run //nsh-ts:ios` | macOS and Xcode |
| An Android device or emulator | `mise run //nsh-ts:android` | The Android SDK with the platform `nsh` names when one is missing, and a JDK |

`nsh` builds the UI crate and a development host once, which takes several minutes, and reloads the TSX as it is saved. What it builds goes into `.nsh/` and `target/` beside this file. Neither is committed.

## Check it

| Command | What it checks |
| --- | --- |
| `mise run //nsh-ts:check` | Type checks the app, then runs `App.test.tsx` headless: the app as a desktop and as a phone, pressed and typed in as a user would. The first run builds the tests' runner, which takes several minutes |
| `mise run check:nsh-ts` | What CI runs: the lints and the tests of the UI crate, which hold what TSX takes to the contract, then the type check of the app. It leaves the headless tests to `mise run //nsh-ts:test`, whose runner takes longer to build on a clean machine than a job of CI has |

## Moving to another NSH release

NSH is pre-1.0 and keeps no compatibility between releases. Change the exact pins of the `nsh-*` crates in the workspace's `Cargo.toml` and the release in this directory's `mise.toml` (`tasks.setup`) together; a test of the UI crate fails while they differ. Then run `mise run //nsh-ts:setup`, `mise run check:nsh-ts`, `mise run //nsh-ts:test`, and each of the run commands above.
