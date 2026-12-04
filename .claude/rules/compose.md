---
paths:
  - "kotlin/**"
---

# Compose Multiplatform

- In Compose, a component takes every token from the theme in effect, never from a constant: colors and sizes from `LocalColors` and `LocalSizes`, and the shared values through the group properties of `acme.tokens` (`Space.s4`, `Typography.body`), which read `LocalTheme`. Read them in composition and hand the values to drawing and layout lambdas, which cannot read the composition. A component with a variant, size, tone, shape, ratio or layout takes its default from `LocalComponentDefaults` (`Defaults.kt`), and a component drawn inside another passes every such option explicitly. `DefaultsContractTest` holds the options to `design/components.json`.
- Keep each design preview section in its own `DesignPreview<Section>.kt` beside `DesignPreview.kt`, with only section ordering and shared helpers in `DesignPreview.kt`.
