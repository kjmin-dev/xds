# The React Native library

The xds components for React Native and Expo apps are published on npm as `@xds/react-native`. They are the same components and tokens that `xds create` copies into a project, built and renamed for apps that do not use the scaffold. The design behind them is in [xds as a library](library.md).

| Package | Contents |
| --- | --- |
| `@xds/react-native` | The components, the theme provider and `Defaults`, the tokens (`@xds/react-native/tokens`), the preset themes (`@xds/react-native/themes`), and the native module the glass surfaces read the system's settings with |

The React Native channel has `preview` stability while React Native is 0.x, whose minor releases change its APIs. Its packages are published under `latest`, as every release is.

### Expo

```sh
npx expo install @xds/react-native react-native-gesture-handler react-native-safe-area-context react-native-svg
```

### Bare React Native

```sh
npm install @xds/react-native react-native-gesture-handler react-native-safe-area-context react-native-svg
cd ios && pod install
```

Android links native peers automatically via Gradle.

## What the app needs

| Peer | Range | |
| --- | --- | --- |
| React Native | 0.86 to 0.89 | The oldest minor release the React Native team supports, to the newest. The release is checked at both ends, and in between on the one the template's Expo SDK runs |
| React | 19.2.3 or later 19 | What React Native 0.86 asks for |
| `react-native-gesture-handler` | 3.0.0 or later 3 (`^3.0.0`); checked with 3.5.2 on React Native 0.89 | `BottomSheet`, `ColorPicker`, `Menu`, and `DateRangePicker` (and the sheet-backed components built on them) use Gesture Handler v3 APIs so a sheet's drag is recognized natively beside scrolling lists. `SortableList`, `SwipeableRow` and `WheelPicker` follow the finger with them |
| `react-native-safe-area-context` | 5.11.1 or later 5 | |
| `react-native-svg` | 15.16.0 or later 15; 15.16.1 or later on React Native 0.89, which older ones do not build with for Android | Icons are SVG paths |
| `expo`, `expo-blur`, `expo-glass-effect`, `expo-linear-gradient` | Expo SDK 58 | Optional. The glass surfaces draw with them. Without them, `surface="glass"` takes the opaque material, and every other component is the same |
| `expo-haptics` | Expo SDK 58 | Optional. `SwipeableRow`, `SortableList`, `WheelPicker`, `Fab` and `PullToRefresh` give haptic feedback with it. Without it they are silent, and the same otherwise |
| `expo-document-picker` | Expo SDK 58 | Optional. `FileUpload` calls it when no `onPick` handler is passed; without it, `FileUpload` still renders chosen files and degrades cleanly |

Nothing else from xds is required: no token build and no CLI. The package's native module is an Expo module, which Expo's autolinking links. An app without Expo leaves it out and does not build it. `@xds/react-native` embeds `GestureHandlerRootView` inside each `BottomSheet` `Modal` (required on Android because a `Modal` opens a separate native window) and inside `SwipeableRow`, `SortableList` and `WheelPicker`, so no app-level `GestureHandlerRootView` is required for xds components alone; if your app uses `react-native-gesture-handler` directly outside xds sheets, wrap your root component in `<GestureHandlerRootView style={{ flex: 1 }}>`. Do so as well for a `SortableList` in a page that scrolls on Android: a root inside the page cannot keep a drag on a row's handle from the page.

## Use the components

```tsx
import { Button, XdsTheme } from "@xds/react-native";

export default function App() {
  return (
    <XdsTheme>
      <Button variant="primary" label="Save" onPress={save} />
    </XdsTheme>
  );
}
```

Without an `XdsTheme`, the components take the default theme and the system's color scheme. Wrap the app in a `SafeAreaProvider`, as Expo Router does, for the components that keep clear of the screen's edges.

### A list in a sheet

A `BottomSheet` closes on a drag down that starts anywhere on it, a button included. A list that scrolls inside it joins that drag with `useSheetList`: draw the list with the `ScrollView` or the `FlatList` of `react-native-gesture-handler`, and spread what the hook returns on it. While the list is at its top, a drag down on it moves the sheet; a drag up scrolls the list, and once it is scrolled every drag on it is its own, while the handle and the title still move the sheet. The sheets of Select, Menu and DateRangePicker draw their lists so.

```tsx
import { BottomSheet, useSheetList } from "@xds/react-native";
import { FlatList } from "react-native-gesture-handler";

function Places({ places }: { places: Place[] }) {
  const sheetList = useSheetList();
  return <FlatList data={places} renderItem={renderPlace} {...sheetList} />;
}

<BottomSheet open={open} onClose={close} title="Places">
  <Places places={places} />
</BottomSheet>;
```

The hook is called inside the sheet, by the component that draws the list. It follows the list's scrolling through `onScroll`: a list with an `onScroll` of its own calls the hook's from it. A list that opens scrolled, on a chosen item, says so with `useSheetList(true)`, so that a drag down on it scrolls back first. React Native's own `ScrollView` is not joined to the sheet: on Android a drag down that starts on it moves the sheet even while the list is scrolled.

## Customization

The layers below follow [Customization](library.md#customization). Each one applies to the whole app or to any part of a screen, and can change while the app is running. An `XdsTheme` inside another applies to its own content only, and takes what it is not given from the one around it.

| Layer | In React Native |
| --- | --- |
| 0. Mode | `<XdsTheme scheme="dark">`. Without `scheme`, the components follow the system, or the `XdsTheme` around them |
| 1. Preset | `<XdsTheme theme={oceanTheme}>`, from `@xds/react-native/themes`. Presets: `forestTheme`, `indigoTheme` (the default), `oceanTheme`, `plumTheme`, `sunsetTheme` |
| 2 to 5. Theme file | Write a [theme file](cli.md#xds-check-theme-file), then run `xds export-theme brand.json --format react-native -o brand.ts`. It checks the file like `xds check-theme` and writes `export const brandTheme: Theme`. Pass it as `<XdsTheme theme={brandTheme}>` |
| 5b. Visual variants | Write a [variant manifest](cli.md#xds-check-variants-file), run `xds export-variants xds.variants.json --format react-native -o src/variants.ts`, and pass exported `CustomButtonVariant` objects to `Button`, `IconButton`, or `Defaults` |
| 6. Component defaults | `<Defaults value={{ Button: { variant: "primary" } }}>` gives the components inside it a variant (built-in or `CustomButtonVariant`), size, tone, shape, ratio or layout when the app passes none |
| 7. Instance | Every component puts the app's `style` on its root view, after its own style. For an overlay it is its surface: the sheet, the dialog's panel. Where an overlay is and how it moves stay its own |
| 8. Eject | Copy one component's sources into the app with `xds eject <component>`, while keeping shared theme, defaults, labels, and native glass modules in `@xds/react-native/base` |

```tsx
<XdsTheme theme={oceanTheme}>
  <Toolbar />
  <XdsTheme scheme="dark" theme={brandTheme}>
    <Panel />
  </XdsTheme>
</XdsTheme>
```

A theme is a value of the `Theme` type: the colors of both modes, the sizes of both input devices and the shared values, in the shape of `defaultTheme` from `@xds/react-native/tokens`. A theme written by `xds export-theme` sets every token, so a theme inside another inherits nothing from it. An app's own views read the theme in effect with `useTheme()` and `useColors()`, and `themed()` builds a style sheet once per theme:

```tsx
const useStyles = themed(({ space, radius }) =>
  StyleSheet.create({ card: { padding: space[4], borderRadius: radius.lg } }),
);

function Panel() {
  const styles = useStyles();
  const colors = useColors();
  return <View style={[styles.card, { backgroundColor: colors.backgroundSurface }]} />;
}
```

The font families of a theme file name fonts for the web, and React Native stops at a family it has not loaded, so the components draw with the platform's font unless the app gives them the fonts it has loaded:

```tsx
// One family for every weight: a system font, or one loaded with a face per weight under one name.
<XdsTheme theme={brandTheme} fonts="Georgia">

// A family per weight, as expo-font loads a file at a time.
const [loaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
<XdsTheme
  fonts={{
    regular: "Inter_400Regular",
    medium: "Inter_500Medium",
    semibold: "Inter_600SemiBold",
    bold: "Inter_700Bold",
  }}
>
```

Every type role is drawn in the family of its weight, and a weight left out takes `regular`, so the text inside the components (a Button's label, a ListRow's title, a sheet's title, a field's input) is in the app's typeface. A theme inside another keeps the fonts of the one around it unless it is given its own. The app loads the files: the library cannot.

A [theme file](cli.md#xds-check-theme-file) can name them too, in a section of its own beside `version` and `preset`, so that a theme and its fonts travel together. Its `fonts` take the same values as the prop: one name, or one per weight with `regular` required. They are the names the app loads the files under, which is why they are not tokens: `font.family.sans` names families as the web, GPUI and Flutter find them, and only React Native needs a name for each file. The other clients' formats leave the section out.

```json
"react-native": {
  "fonts": { "regular": "Inter_400Regular", "semibold": "Inter_600SemiBold", "bold": "Inter_700Bold" }
}
```

`xds export-theme brand.json --format react-native -o brand.ts` then writes `brandFonts` beside `brandTheme`, and the app gives both: `<XdsTheme theme={brandTheme} fonts={brandFonts}>`.

### Visual variants

Export typed `CustomButtonVariant` objects with `xds export-variants xds.variants.json --format react-native -o src/variants.ts` and pass them directly to `Button`, `IconButton`, or `Defaults`. Token references resolve live against the closest `XdsTheme` (including nested dark/more-contrast subtrees):

```tsx
import { Button, Defaults, IconButton } from "@xds/react-native";
import { ghostDangerButton, promotionButton } from "./variants";

<Defaults value={{ Button: { variant: promotionButton } }}>
  <Button label="Upgrade" onPress={upgrade} />
  <IconButton icon="trash" label="Delete" variant={ghostDangerButton} onPress={remove} />
</Defaults>;
```

### Defaults

```tsx
<Defaults value={{ Button: { size: "lg" }, Badge: { tone: "accent" } }}>
  <Toolbar />
</Defaults>
```

An option passed to the component wins over the closest `Defaults`. A `Defaults` inside another replaces only the options it names. The defaults apply to the app's own components. The parts a component draws itself, such as a card's title or a banner's action button, keep their look. The components and options are those of the web libraries: Button and IconButton (`variant`, `size`), Text (`variant`, `tone`), Badge and Banner (`tone`), Avatar, AvatarStack, Icon, ProgressRing, Spinner and ToggleGroup (`size`), Skeleton (`shape`), Thumbnail (`ratio`), and MediaCard and Steps (`layout`).

### Tours

A `Tour` points at parts of the screen by name. Wrap a part in a `TourTarget`, wherever it is drawn, and give its name to a step as `target`:

```tsx
<TourTarget name="save">
  <Button label="Save" onPress={save} />
</TourTarget>

<Tour
  open={open}
  onOpenChange={setOpen}
  currentStep={step}
  onStepChange={setStep}
  steps={[{ id: "save", title: "Save", description: "Keeps your changes.", target: "save" }]}
/>
```

The tour scrolls the part into sight and puts its card beside it. A step without a target, or whose target is not on the screen, has its card in the middle.

### Labels

```tsx
<Labels locale="ko" value={{ dismiss: "숨기기" }}>
  <App />
</Labels>
```

Built-in presets are included for `ar` (`rtl`), `de`, `en`, `es`, `fr`, `ja`, `ko`, and `zh-Hans` (generated from `design/locales.json`), along with `resolveLabelLocale()`, `labelsForLocale()`, `directionForLocale()`, `LABEL_LOCALES`, `LABELS_BY_LOCALE`, and `LOCALE_DIRECTION`. Passing `applyDirection` alongside `locale` wraps the subtree with Yoga `direction: "ltr" | "rtl"`. Project-defined visual variants exported by `xds export-variants --format react-native` also cover `CustomTextVariant`, `CustomCardVariant`, and `CustomChipVariant` alongside `CustomButtonVariant`, `CustomBadgeTone`, and `CustomBannerTone`.

`Labels` gives the components inside it the names of their own parts in the app's language: a sheet's close button (shared with Select, Menu, Combobox, and the date pickers), a TopBar's back button, a Banner's dismiss button, a SearchField's clear button, NumberField step buttons, Steps completion labels, FileUpload browse/remove labels, Combobox tag removal, DatePicker month buttons, Slider range and DateRangePicker ends and Done button, a Carousel's previous and next buttons, a ColorPicker's color area, hue control and hex field, a Breadcrumb's trail, and a Pagination's name and steps. A label passed to a component wins over the closest `Labels`, and a `Labels` inside another replaces only the labels it names. The keys, their English defaults and the components that use each are listed under `labels` in `design/components.json`, the same on every client.

## Eject a component

When a component needs structural or behavioral changes beyond theme tokens, visual variants, `Defaults`, and `style`, copy its sources into the app with `xds eject` while keeping the rest of `@xds/react-native` as a dependency:

```sh
npx @xds/cli eject Button
```

The command reads the copies shipped inside the installed `@xds/react-native` package (`eject/`), writes the component's TypeScript files into `src/components/xds` (or `--dir <path>`), and records what was copied in `xds-eject.json` beside `package.json`:

- Components that share a source or helper module are ejected together (`Card` + `Divider`, and `DatePicker` + `DateRangePicker`).
- Every copy reads the library's live theme, `Defaults`, `Labels`, motion hooks, custom button variants, and native glass surface wrapper (`GlassMaterial` / `GlassSettingsModule`) from `@xds/react-native/base`, so ejected components keep following `<XdsTheme>`, `<Defaults>`, and `<Labels>` without duplicating native modules or requiring extra dependencies.
- Relative imports between ejected files omit `.ts`/`.tsx` extensions so the copies type-check in both Expo and bare React Native projects.
- Unlike web libraries, React Native uses `StyleSheet` and runtime theme tokens rather than CSS class names, so `xds eject` writes no `styles.css` and takes no `--prefix`.
- Pass `--list` to see which ejected files the app has changed, `--all` to eject every component, or `--force` to recopy over local edits.

## How the package is built and checked

`node npm/react-native/build.ts` builds the package into `npm/dist/react-native/package`. It:

- compiles the components of `packages/ui-native` and the tokens of `packages/tokens` with tsrs, into JavaScript and declarations, with the tokens inside the package;
- compiles the components with [React Compiler](https://react.dev/learn/react-compiler), as the scaffolded app's Babel preset does, and fails if the compiler leaves a component or a hook out. The package needs nothing for it: the compiled components import `react/compiler-runtime`, which is part of React 19;
- adds the preset themes, written as `xds export-theme --format react-native` writes a theme file, the `@xds/react-native/base` entry and `eject/` manifest/sources built by `npm/react-native/eject.ts`, and the native module with its Expo module configuration;
- renames `acme` to `xds` the way `xds create` renames a project, and fails if `acme` is left anywhere;
- gives the native module the release's version in its Gradle build and its podspec, which an app's build prints beside the module, with the podspec's homepage and source pointing at this repository. The consumer check fails if either says another version than `package.json`.

`node npm/react-native/consumer.ts` (`mise run check:library-react-native`) is the external consumer check for this channel. It packs the package and installs it with npm into four new apps outside the repository:

- an Expo app on the template's Expo SDK and React Native 0.88: the scaffolded project's app, with its imports of the project's packages turned into imports of the library, plus a second Expo app that runs `xds eject --all` and imports every component from the ejected copies;
- a React Native 0.89 app and a React Native 0.86 app without Expo, made from the React Native template, with only the required peers. They show the same design screen, without the glass section's benchmark, which needs Reanimated.

Each app is type-checked with its own TypeScript and bundled by Metro for iOS and Android. Then each is built for Android and run on an emulator that the check makes from an installed system image and deletes afterwards. The builds keep no Gradle daemon, and so no Kotlin daemon, running once they finish: on CI's runners, memory the daemons keep makes the emulator's pictures slower. The selected design-preview sections and overlays are compared, pixel by pixel, in both modes (`--full` selects every section and overlay):

- the Expo app's screens with those of a project that `xds create` makes from this repository under the name `xds`;
- each React Native 0.86 and 0.89 app's package with the scaffolded sources on that same version. The reference is compiled separately from the scaffold, before React Compiler and the package's renaming steps, and imports none of the installed package. Both run in one APK, selected by the preview URL, so their native dependencies are identical;
- both with the default theme and with a custom theme ([`npm/web/consumer/brand.json`](../npm/web/consumer/brand.json)). The library's apps apply it with the value `xds export-theme --format react-native` writes. The scaffolded app applies it with its token build. The check fails if the custom theme changes none of the library's screens.

React Native draws native text decoration differently between these versions: 0.86 uses Android's `UnderlineSpan`, while 0.88 and later paint their own underline. Link keeps native underlining, including inside Breadcrumb. Comparing each version with its own source reference checks every pixel, including these lines, without treating a platform rendering change as a packaging error.

A screen is taken once the app has drawn its first frame, the system's splash window is gone, two pictures in a row are the same and the status bar is System UI's demo mode, as in the [Compose library's check](compose-library.md). A screen whose pictures differ is taken again, twice at most, and passes when any picture of the one app is the same as any picture of the other. The log says where each difference is, and a job whose screens differ keeps every picture of them as an artifact of the run. Nothing is built or drawn for iOS: Metro bundles every app for iOS, and the native module's iOS half is the one the scaffolded app builds.

CI runs this check for packaging changes up to the bundles (`--skip-android`). `--app expo`, `--app oldest` or `--app newest` (`--app bare` still selects both apps without Expo) and `--theme default` or `--theme brand` narrow a run to some of the apps and themes; a run with the custom theme alone draws the library's app with the default theme too, until a screen differs, so it still fails when the theme changes nothing. `--expo-mode library` or `--expo-mode ejected` selects one Expo consumer; without it both are checked. By default the emulator compares representative smoke screens (`colors`, `buttons`, `controls`, and `sheet` in both modes); `--full` compares every preview section and overlay, and `--screen text --screen navigation` narrows a local diagnosis to named screens. The release workflow builds the package once and verifies TypeScript and iOS/Android Metro bundles on `newest` without an emulator. Three independent Android build jobs then produce the scaffolded reference (both compiled themes), the packaged Expo app and the ejected Expo app. The `oldest` app builds and compares its independent source reference in a separate job immediately, while those Expo builds run. The two Expo consumers share that reference artifact; these temporary APK artifacts are retained for seven days. Separate Expo comparison jobs download only APKs and their manifests: they install no JavaScript dependencies and run no Gradle builds. The two Expo comparison jobs start after both the Expo builds and the `oldest` check have passed. This allows at most two React Native emulators alongside Compose's one, without making the bare app wait for unrelated Expo compilation. Build jobs and the combined `oldest` check allow 20 minutes; Expo comparison jobs allow 15 minutes. Publishing requires every build and comparison to pass.

For a staged local check, build the reference and a consumer from the same checkout and package, then compare their APKs:

```sh
node npm/react-native/consumer.ts --skip-build --android-build reference --android-artifacts /tmp/xds-android
node npm/react-native/consumer.ts --skip-build --android-build expo --android-artifacts /tmp/xds-android
node npm/react-native/android-compare.ts --artifacts /tmp/xds-android --app expo
```

The other build roles are `expo-ejected`, `oldest` and `newest`; bare React Native apps carry their independent source reference in their own APK. Artifact validation rejects another source revision, recipe, architecture, CLI, package, screen contract, missing theme or changed APK before starting the emulator. Comparison accepts `--theme`, `--screen` and `--full` as the combined consumer does. The original command still builds and compares all selected apps in one invocation. `ANDROID_TIMING` JSON log lines and the Actions job summary report TypeScript, Metro, native build, emulator boot and per-app/theme comparison costs.

## Rendering

The components are published compiled by React Compiler: one that is drawn again with the props it had reuses what it drew, whether or not the app runs the compiler too. An app that does run it (`"experiments": { "reactCompiler": true }` in an Expo app's `app.json`) keeps the same elements from one render to the next where nothing changed, and React then skips those components altogether.

What costs most where there are many of something is kept low by the components themselves:

- A Select or a Menu draws its rows only while its sheet is open, and a list long enough to scroll well past the screen (more rows than fill the screen's height) through a `FlatList`, so that a list of hundreds opens as fast as one of a dozen. Choosing draws again the rows whose check mark changed.
- An Accordion draws the body of an item from the first time it opens, and keeps it from then on. Pass the same `items` from one render to the next where they have not changed: an item is drawn again only when its own entry or its open state changes.
- A calendar draws again the days whose marks changed, not the month.
- A Table with 100 rows or more draws those near the view of the scroll view it is in, or of its own where `style` bounds its height, and keeps the room of the others. Scrolled faster than the JavaScript thread draws, it shows that room for a moment, as a `FlatList` does. In no scroll view it draws them all, so put a long one in a `ScrollView`, not in a view that cuts it off.
- Every component that moves asks the system once, together, whether the person wants less motion.

### Measuring rendering

The Expo app of this repository has a screen that measures the components, for comparing a change before and after it. It is not part of a project `xds create` makes. Run the app without the development build's checks, which cost more than what is measured (`pnpm exec expo start --no-dev --minify` in `apps/mobile`), and open one of:

| Address | What it draws | What it reports |
| --- | --- | --- |
| `/bench?case=rerender` | A screen of 40 rows, some 280 components, whose owner renders again 100 times with one number changed | The time of a render and commit that changes nothing. `&app=plain` draws the screen as an app without React Compiler writes it |
| `/bench?case=accordion` | An accordion of 24 items with six rows each; twelve are opened, closed and opened again | The time to draw it, the time of each change, and the frames the JavaScript thread got meanwhile |
| `/bench?case=select` | A Select with 300 options: closed while its owner renders 100 times, then open | The time of a render while closed, the time to draw the open list, and the frames the UI thread got while the sheet came in |
| `/bench?case=calendar` | A DatePicker with its calendar open, whose chosen day moves 28 times | The time to draw the month again for each change |
| `/bench?case=table` | A Table of 1,000 rows in a page: 20 are selected one by one, then the page scrolls to its end as flings do | The time to draw it, the time of each selection, and the frames the JavaScript thread got while it scrolled |

A case starts by itself and ends with one `XDS_BENCH` line of JSON, on the screen and in the device's log. Changing anything in the address, such as `&run=2`, runs it again. On the iOS simulator, `xcrun simctl openurl booted "exp://<host>:8081/--/bench?case=select"` opens a case in Expo Go, and `xcrun simctl spawn booted log stream --predicate 'eventMessage CONTAINS "XDS_BENCH"'` prints the lines. Times are of the JavaScript thread, from the start of the render to the end of the commit; a simulator's are for comparing with each other, not with a phone's.
