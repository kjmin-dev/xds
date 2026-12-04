---
paths:
  - "flutter/**"
---

# Flutter

- In Flutter, a component takes every token from the theme in effect, never from a constant: `AcmeTheme.of(context)` gives the colors of the mode and the sizes of the input device in effect (`theme.colors`, `theme.sizes`) and the shared values (`theme.space.s4`, `theme.typography.body`), read where the component builds and handed to what it draws. A component with a variant, size, tone, shape, ratio or layout takes its default from `Defaults.of(context)` (`defaults.dart`) when the app gives none, and a component drawn inside another passes every such option explicitly. An overlay pushed as a route takes the theme and the defaults of the place it opened from. The test in `flutter/ui/test/theme_test.dart` holds the options to `design/components.json`.
- Put each design preview specimen in its own file under `flutter/ui/lib/src/preview/specimens/<component>.dart`, listed in `specimen.dart`, with helpers shared across specimens in `shared.dart`.
- Flutter compares widget goldens on Linux; record updated reference PNGs with `mise run //flutter:goldens` (requires Docker).
