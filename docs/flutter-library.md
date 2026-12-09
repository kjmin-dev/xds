# The Flutter library

The xds components for Flutter apps are a package for pub.dev. They are the same components and tokens that `xds create` copies into a Flutter project, built and renamed for apps that do not use the scaffold. The design behind them is in [xds as a library](library.md).

| Package | Contents |
| --- | --- |
| `xds_ui` | The components and the theme and defaults they draw with (`package:xds_ui/xds_ui.dart`), the token types and the default theme (`package:xds_ui/tokens.dart`), the preset themes (`package:xds_ui/themes.dart`), the design preview (`package:xds_ui/preview.dart`), and the native part of the glass surfaces for Android and iOS |

The tokens are in the same package as the components: they are values of Flutter's own types (`Color`, `TextStyle`), so a package of their own would bring nothing an app could use without Flutter.

The release workflow builds and checks the package on every release, and publishes it to pub.dev once its check passes. A version on pub.dev is never replaced, only retracted within a week. To try the package of a commit no release has published, an app builds it with `node pub-dev/build.ts` and overrides it (see below), or takes the components through `xds create`.

The Flutter channel has `preview` stability: the date pickers format their dates with intl, which is 0.x, and which Flutter's localizations pin to one version, so an intl that Flutter moves to can need a new release of `xds_ui`. pub.dev has nothing like npm's dist-tags, so the package carries the release's version as it is, and a 0.x version already lets a minor release break. This release is built and checked with Flutter 3.50.0, and asks for Flutter 3.50 or later and Dart 3.14. Its glass surfaces have a native part for Android API 24 and later and for iOS 15 and later.

```yaml
# pubspec.yaml of a Flutter app
dependencies:
  xds_ui: ^1.5.0
```

Nothing else from xds is required: no token build, no CLI and no Material or Cupertino library. The components draw on Flutter's widgets layer.

## Use the components

Put `XdsTheme` above the screens, under a `WidgetsApp` or another app widget, then use the components:

```dart
import 'package:xds_ui/xds_ui.dart';

class Home extends StatelessWidget {
  const Home({super.key});

  @override
  Widget build(BuildContext context) => XdsTheme(
    child: Column(
      children: [
        const Text('Welcome', variant: TextVariant.title),
        Button(label: 'Save', variant: ButtonVariant.primary, onPressed: () {}),
      ],
    ),
  );
}
```

`XdsTheme` gives the components under it their tokens. The color mode follows the system, and the control sizes follow the platform: touch on Android and iOS, and pointer on the desktop. `package:xds_ui/xds_ui.dart` exports Flutter's widgets library except the names of its own components (`Text`, `Icon`, `Banner`, `RadioGroup`). An app that also imports Material imports the library with a prefix, since Material has components of the same names. The design preview is `DesignPreview(location: Uri.parse('/design'), onBack: …, onToggleTheme: …)`, under a `Navigator`. It shows every token and component as a scaffolded app's design screen does.

## Customization

The layers below follow [Customization](library.md#customization). Each one applies to the whole app or to any part of it, and can change while the app is running. An `XdsTheme` inside another applies to its own part only. It keeps the outer one's mode, input device and theme unless it is given its own. A menu, a sheet or a dialog opened from a part of the screen takes that part's theme and defaults with it.

| Layer | In Flutter |
| --- | --- |
| 0. Mode | `XdsTheme(brightness: Brightness.dark)`. Without `brightness`, it follows the `XdsTheme` around it, or the system. `input: Input.touch` picks the touch sizes instead of the platform's |
| 1. Preset | `XdsTheme(theme: oceanTheme)`, from `package:xds_ui/themes.dart`. Presets: `forestTheme`, `indigoTheme` (the default), `oceanTheme`, `plumTheme`, `sunsetTheme` |
| 2 to 5. Theme file | Write a [theme file](cli.md#xds-check-theme-file), then run `xds export-theme brand.json --format flutter -o lib/brand.dart`. It checks the file like `xds check-theme` and writes `const brandTheme = ThemeTokens(…)`. Pass it as `XdsTheme(theme: brandTheme)` |
| 5b. Visual variants | Write a [variant manifest](cli.md#xds-check-variants-file), run `xds export-variants xds.variants.json --format flutter -o lib/variants.dart`, and pass `const CustomButtonVariant` values (implementing `ButtonVariantStyle`) to `Button`, `IconButton`, or `Defaults` |
| 6. Component defaults | `Defaults(value: ComponentDefaults(button: ButtonDefaults(variant: ButtonVariant.primary)), child: …)` gives the components inside it a variant (built-in `ButtonVariant` or `CustomButtonVariant`), size, tone, shape, ratio or layout when the app passes none |
| 7. Instance | Flutter has no styling hook that a widget takes from outside: the app places a component with the widgets around it (`Padding`, `SizedBox`, `Expanded`), and fills the slots where the contract has them (`leading`, `trailing`, `action`) |

```dart
XdsTheme(
  theme: oceanTheme,
  child: Column(
    children: [
      const Toolbar(),
      XdsTheme(
        brightness: Brightness.dark,
        theme: brandTheme,
        child: const Panel(),
      ),
    ],
  ),
)
```

A theme is a value of `ThemeTokens`: the colors of both modes (`ColorTokens`), the sizes of both input devices (`SizeTokens`) and one class per group of shared values (`SpaceTokens`, `RadiusTokens`, `TypographyTokens`, …). `defaultTheme` is the library's own. A theme written by `xds export-theme` sets every token, so a theme inside another inherits nothing from it. The class is not named `Theme`, which Material's theme widget is. The components read the theme in effect with `XdsTheme.of(context)`, which an app's own widgets can read too: `XdsTheme.of(context).space.s4`, `XdsTheme.of(context).colors.textSecondary`. The font families of a theme file apply as far as Flutter can find them by name: the components draw in the families of `font.family.sans` that come before CSS's names for the platform's UI font (`-apple-system`, `system-ui`), the first that the platform has, and in the system font when it has none of them. CSS's generic families, such as `serif`, name no font and are passed over. A family the app bundles and names with `XdsTheme(fontFamily: …)` takes their place.

### Visual variants

`enum ButtonVariant` implements `sealed class ButtonVariantStyle` alongside `CustomButtonVariant`. Export `const` variant values with `xds export-variants --format flutter` and pass them directly to `Button`, `IconButton`, or `Defaults` (token references follow nested `XdsTheme` brightness, contrast, and themes automatically):

```dart
import 'package:xds_ui/xds_ui.dart';
import 'variants.dart';

Defaults(
  value: const ComponentDefaults(
    button: ButtonDefaults(variant: AppVariants.promotion),
  ),
  child: Row(
    children: [
      Button(label: 'Upgrade', onPressed: upgrade),
      IconButton(
        icon: IconName.trash,
        label: 'Delete',
        variant: AppVariants.ghostDanger,
        onPressed: remove,
      ),
    ],
  ),
);
```

Note: `Button.variant` and `IconButton.variant` now have static type `ButtonVariantStyle?` (which both `ButtonVariant` and `CustomButtonVariant` implement).

### Defaults

```dart
Defaults(
  value: const ComponentDefaults(
    button: ButtonDefaults(size: ControlSize.lg),
    badge: BadgeDefaults(tone: BadgeTone.accent),
  ),
  child: const Toolbar(),
)
```

An option passed to the component wins over the closest `Defaults`. A `Defaults` inside another replaces only the options it names. The defaults apply to the app's own components. The parts a component draws itself, such as a Banner's dismiss button, keep their look.

| Component | Options |
| --- | --- |
| Button, IconButton | `variant`, `size` |
| Text | `variant`, `tone` |
| Badge, Banner | `tone` |
| Avatar, AvatarStack, Icon, ProgressRing, Spinner, ToggleGroup | `size` |
| Skeleton | `shape` |
| Thumbnail | `ratio` |
| MediaCard, Steps | `layout` |

### Labels

```dart
Labels(
  locale: 'ko-KR',
  value: const ComponentLabels(dismiss: '숨기기'),
  child: const App(),
)
```

Built-in presets for `ar` (`rtl`), `de`, `en`, `es`, `fr`, `ja`, `ko`, and `zh-Hans` are generated from `design/locales.json` via `LabelLocale`, `ComponentLabels.forLocale(...)` / `ComponentLabels.forFlutterLocale(...)`, and `directionForLocale(...)`. Passing `applyDirection: true` to `Labels(locale: ...)` also wraps the subtree in `Directionality`. Project-defined visual variants exported by `xds export-variants --format flutter` also include `CustomTextVariant`, `CustomCardVariant`, and `CustomChipVariant` for `Text`, `Card`, `Chip`, and `Defaults`.

`Labels` gives the components inside it the names of their own parts in the app's language: what a screen reader says for the area outside a sheet or a dialog, a TopBar's back button, a Banner's dismiss button, a SearchField's clear button, NumberField step buttons, Steps completion labels, FileUpload browse/remove labels, Combobox tag removal, the date pickers' month buttons, Slider range and DateRangePicker ends and Done button, a Carousel's previous and next buttons, a ColorPicker's color area, hue control and hex field, the name of a Breadcrumb's trail, and a Pagination's name and steps. A sheet or a dialog takes the labels of the place it opened from. A label passed to a component wins over the closest `Labels`, and a `Labels` inside another replaces only the labels it names. The keys and their English defaults are those of `labels` in `design/components.json`, the same on every client: `back`, `breadcrumb`, `browseFiles`, `clear`, `close`, `collapse`, `colorArea`, `decrement`, `dismiss`, `done`, `dropFiles`, `end`, `expand`, `hexColor`, `hue`, `increment`, `nextMonth`, `nextPage`, `nextSlide`, `noMatches`, `pagination`, `pinDigit`, `previousMonth`, `previousPage`, `previousSlide`, `removeItem`, `resizePane`, `sortedAscending`, `sortedDescending`, `start`, and `stepCompleted`, in alphabetical order.

## How the package is built and checked

`node pub-dev/build.ts` builds the package into `pub-dev/dist/xds_ui`, the directory `flutter pub publish` uploads. It:

- creates a project with `xds create --name xds --targets dart-flutter`, so the package is renamed from `acme` to `xds` the way `xds create` renames a project, and fails if `acme` is left in any packaged file;
- leaves out the project's tests and its renderer, and adds the preset themes, written as `xds export-theme --format flutter` writes a theme file;
- gives the package the release version, the repository, a README, a changelog, the license and an example, as pub.dev shows them, and gives the native part's CocoaPods and Gradle manifests the same version;
- runs pub's own validation, `flutter pub publish --dry-run`, and fails on any warning. pub uploads only what git does not ignore, and this repository ignores `dist/`, so the package directory is made a git repository of its own.

`node pub-dev/consumer.ts` (`mise run check:library-flutter`) is the external consumer check for this channel. It makes a new Flutter app outside the repository with `flutter create`, which has nothing of xds's but its dependency on `xds_ui` at the release version, served from the built package in place of pub.dev's (`dependency_overrides`), and:

- draws every page and overlay of the design preview off screen, in both modes, with the same program a scaffolded project runs as `mise run //flutter:render`, and compares each picture, pixel by pixel, with a project that `xds create` makes from this repository under the name `xds`. Both sides draw with `flutter test` on the same machine and with the same fonts, so the same components give the same pictures;
- repeats the comparison with a custom theme ([`npm/web/consumer/brand.json`](../npm/web/consumer/brand.json), which the web library's check uses too). The library's app gives the theme widget the constant `xds export-theme --format flutter` writes. The scaffolded project draws it with its token build. The check fails if the custom theme changes none of the library's pictures, which would show only that both sides ignore it;
- builds the app, which shows the design preview in the custom theme, for Android, and on macOS for the iOS simulator. That compiles the package's Dart with the app's, and its native part from the package as pub.dev serves it.

CI runs the comparison and the Android build for every change that can reach the package, on Linux. The release workflow runs them with the release's own CLI, builds the app for the iOS simulator on macOS, keeps the directory it checked as the run's `flutter-package` artifact, and publishes it with `node pub-dev/publish.ts` once both pass.

## How the package is published

pub.dev takes a release from this repository's release workflow by [automated publishing](https://dart.dev/tools/pub/automated-publishing). The publishing job has the `id-token: write` permission, so GitHub issues it a token for pub.dev that names this repository and the tag, and `node pub-dev/publish.ts` publishes with it. No secret is involved. A version pub.dev already has is skipped, so a rerun publishes nothing twice.

pub.dev creates a package only for a person, and automated publishing is set on a package that exists. So the first version is published by hand, once:

1. On the commit of the release's tag, sign in with `flutter pub login`, then run `node pub-dev/build.ts` and `node pub-dev/publish.ts`.
2. On the package's admin page on pub.dev, enable publishing from GitHub Actions, with the repository `kjmin-dev/xds` and the tag pattern `v{{version}}`.

Every release after that publishes from the workflow. Until the first version exists, the release's publishing job and its rehearsal fail, and say why.

With `--dry-run`, which a [rehearsal of the release](cli.md#rehearsing-a-release) passes, nothing is published. pub validates the package, pub.dev must already have it, since the workflow cannot create it, and GitHub must issue the job a token for pub.dev that names this repository. pub.dev accepts that token only from a tag's push, so a rehearsal, which is started by hand, cannot have pub.dev accept it.

### Trying a package no release has published

Build it, then point an app at it in its `pubspec.yaml`:

```yaml
dependencies:
  xds_ui: ^1.5.0

dependency_overrides:
  xds_ui:
    path: /path/to/xds/pub-dev/dist/xds_ui
```
