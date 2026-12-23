# The Swift library

The xds components for native iOS apps are a Swift package distributed for Swift Package Manager from [`kjmin-dev/xds-swift`](https://github.com/kjmin-dev/xds-swift). They are the same components and tokens that `xds create --targets ios-swiftui` copies into an iOS project, built and renamed for apps that do not use the scaffold. The design behind them is in [xds as a library](library.md).

| Product | Contents |
| --- | --- |
| `XdsUI` | The 55 touch components (`XdsButton`, `XdsText`, `XdsBottomSheet`, `XdsNavigationRail`, …), the generated sRGB token types and `defaultTheme`, `XdsTheme`, `XdsDefaults`, `XdsLabels`, adaptive glass surfaces, and the UIKit hosting bridge (`XdsHostingController`) |
| `XdsThemes` | The preset themes (`.indigo`, `.ocean`, `.forest`, `.plum`, `.sunset`), written as `xds export-theme --format swift` writes a theme file |
| `XdsUIPreview` | The design preview (`DesignPreview` and `GlassPreviewScene`), showing every token, component, overlay, and glass tier |

The Swift channel has `stable` stability: it depends solely on Apple's system frameworks (`SwiftUI`, `UIKit`, `Foundation`) with zero third-party packages. It targets iOS 17.0 and later and compiles in Swift 6 language mode.

```swift
// Package.swift
dependencies: [
    .package(url: "https://github.com/kjmin-dev/xds-swift.git", from: "1.8.0"),
]
```

Nothing else from xds is required: no token build, no CLI, and no third-party dependencies.

## Use the components in SwiftUI

Wrap the app or any subtree in `XdsTheme`, then use the components. Every component carries the `Xds` prefix (`XdsButton`, `XdsText`, `XdsDivider`) so importing `XdsUI` alongside `SwiftUI` never collides with `SwiftUI.Button` or `SwiftUI.Text`:

```swift
import SwiftUI
import XdsThemes
import XdsUI

struct HomeView: View {
    var body: some View {
        XdsTheme(theme: .ocean) {
            VStack(spacing: 16) {
                XdsText("Welcome", variant: .title)
                XdsButton("Save", variant: .primary) {}
            }
        }
    }
}
```

`XdsTheme` follows the system's color scheme, Increase Contrast (`colorSchemeContrast`), Reduce Motion (`accessibilityReduceMotion`), Dynamic Type (`dynamicTypeSize`), and Bold Text (`legibilityWeight`) automatically.

## Use the components in UIKit

UIKit screens embed components through `XdsHostingController` (which injects `XdsTheme`, `XdsDefaults`, and `XdsLabels`, sets a clear background, and enables `sizingOptions = .intrinsicContentSize` for Auto Layout) or through `UIHostingConfiguration.xds(...)` inside `UITableViewCell` and `UICollectionViewCell`:

```swift
import UIKit
import XdsUI

let controller = XdsHostingController(theme: defaultTheme) {
    XdsButton("Continue", variant: .primary, fullWidth: true) {
        // handle tap
    }
}
addChild(controller)
view.addSubview(controller.view)
controller.didMove(toParent: self)
```

## Customization

The layers below follow [Customization](library.md#customization). Each layer applies to the whole app or any subtree and updates live while the app runs. Overlays (`XdsBottomSheet`, `XdsDialog`, pickers) capture and propagate the theme, defaults, and labels from the place they opened.

| Layer | In SwiftUI |
| --- | --- |
| 0. Mode | `XdsTheme(colorScheme: .dark)` or `.xdsTheme(colorScheme: .dark)`. Without one, it inherits from the enclosing `XdsTheme`, or the system. `contrast: .more` pins high contrast; `input: .pointer` selects pointer control sizes |
| 1. Preset | `XdsTheme(theme: .ocean)`, from `XdsThemes`. Presets: `.forest`, `.indigo` (default), `.ocean`, `.plum`, `.sunset` |
| 2 to 5. Theme file | Write a [theme file](cli.md#xds-check-theme-file), then run `xds export-theme brand.json --format swift -o BrandTheme.swift`. Pass `brandTheme` or `.brand` to `XdsTheme(theme: .brand)` |
| 5b. Visual variants | Write a [variant manifest](cli.md#xds-check-variants-file), run `xds export-variants xds.variants.json --format swift -o AppVariants.swift`, and pass `.promotion` to `XdsButton`, `XdsIconButton`, `ButtonDefaults(variant: .promotion)`, or `DesignPreview(extraButtonVariants: AppVariants.buttonVariants)` |
| 6. Component defaults | `XdsDefaults(ComponentDefaults(button: ButtonDefaults(variant: .primary))) { … }` or `.xdsDefaults(…)` (accepts built-in `ButtonVariant` or `CustomButtonVariant`) |
| 7. Instance | Standard SwiftUI modifiers (`.padding()`, `.frame()`, `.disabled()`) around a component, plus component slots (`leading`, `trailing`, `actions`) |

### Visual variants

`xds export-variants --format swift` generates `public extension CustomButtonVariant` static properties (such as `.promotion` and `.ghostDanger`) plus `<Name>Variants.buttonVariants`, so call sites keep ergonomic Swift dot-syntax across SwiftUI and `XdsHostingController` while following nested `XdsTheme`, color scheme, and Increase Contrast automatically:

```swift
XdsDefaults(ComponentDefaults(button: ButtonDefaults(variant: .promotion))) {
    HStack {
        XdsButton("Upgrade", variant: .promotion) { upgrade() }
        XdsIconButton(icon: .trash, label: "Delete", variant: .ghostDanger) { remove() }
    }
}
```

### Defaults

```swift
XdsDefaults(
    ComponentDefaults(
        button: ButtonDefaults(size: .lg),
        badge: BadgeDefaults(tone: .accent)
    )
) {
    ToolbarView()
}
```

An option passed to a component wins over `@Environment(\.xdsDefaults)`. Internal parts drawn by a component itself pass every option explicitly so app defaults never alter them.

| Component | Options |
| --- | --- |
| `XdsButton`, `XdsIconButton` | `variant`, `size` |
| `XdsText` | `variant`, `tone` |
| `XdsBadge`, `XdsBanner` | `tone` |
| `XdsAvatar`, `XdsAvatarStack`, `XdsIcon`, `XdsProgressRing`, `XdsSpinner`, `XdsToggleGroup` | `size` |
| `XdsSkeleton` | `shape` |
| `XdsThumbnail` | `ratio` |
| `XdsMediaCard`, `XdsSteps` | `layout` |

### Labels

```swift
XdsLabels(locale: "ko-KR", ComponentLabels(dismiss: "숨기기")) {
    AppView()
}
```

Built-in presets for `ar` (`.rtl`), `de`, `en`, `es`, `fr`, `ja`, `ko`, and `zh-Hans` are generated from `design/locales.json` via `LabelLocale`, `LocaleDirection`, `ComponentLabels.forLocale(...)`, and `BuiltInLabels.forLocale(...)` (accepting a `LabelLocale`, BCP-47 string, or Foundation `Locale`). Passing `applyDirection: true` to `XdsLabels(locale: ...)` / `.xdsLabels(locale: ...)` also applies `.environment(\.layoutDirection, ...)`. Project-defined visual variants exported by `xds export-variants --format swift` also include `CustomTextVariant`, `CustomCardVariant`, and `CustomChipVariant` for `XdsText`, `XdsCard`, `XdsChip`, and their `Defaults`.

`XdsLabels` supplies the localized names components give their own parts (`labels` in `design/components.json` lists every key with its English default and the components that use it). A label passed directly to a component wins over `@Environment(\.xdsLabels)`.

## How the package is built, checked, and published

- `node swift-pm/build.ts` scaffolds a project with `xds create --name xds --targets ios-swiftui`, packages `Sources/XdsUI`, `Sources/XdsThemes`, and `Sources/XdsUIPreview` with `Package.swift` at `swift-pm/dist/xds-swift`, verifies no `acme` placeholder remains, and validates the manifest with `swift package dump-package`.
- `node swift-pm/consumer.ts` (`mise run check:library-swift`) consumes the built package from a separate Swift package outside this repository (with `ENABLE_TESTABILITY=NO` so public non-testable builds are verified), renders representative smoke screens, overlays, contrast modes, and glass tiers in the iOS Simulator for both the default theme and `npm/web/consumer/brand.json` (`--full` renders every section and overlay), and compares every PNG pixel by pixel against a freshly scaffolded project inside a single unified XCTest session.
- `node swift-pm/publish.ts` pushes the checked package to `kjmin-dev/xds-swift` under the release's SemVer tag using `SWIFT_PACKAGE_TOKEN`. With `--dry-run` (used by release rehearsals), it validates the manifest and verifies `SWIFT_PACKAGE_TOKEN` has push permission on `kjmin-dev/xds-swift` without pushing.
