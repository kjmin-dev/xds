---
paths:
  - "swift/**"
---

# SwiftUI & UIKit

- Components carry the `Acme<Name>` prefix (renamed `Xds<Name>` in the published `XdsUI` Swift package and `<Identifier><Name>` by `xds create`) so importing the library alongside `SwiftUI` never collides with `SwiftUI.Button`, `SwiftUI.Text`, `SwiftUI.Divider`, and the other overlapping system types.
- Every component takes all colors, sizes, typography, spacing, radii, shadows, and motion from `@Environment(\.acmeTheme)`, option defaults from `@Environment(\.acmeDefaults)`, and part labels from `@Environment(\.acmeLabels)`, never from hardcoded constants. Internal subcomponents drawn by another component pass explicit options so app-level defaults never alter them.
- `swift/ui/Tests/AcmeUITests/ContractTests.swift` holds `Defaults` and `Labels` to `design/components.json`, and `swift/ui/Tests/AcmeUITests/ApiContractTests.swift` holds every component's public `init` options to `design/components.json` in both directions.
- Put each design preview section in its own file under `swift/ui/Sources/AcmeUIPreview/Sections/<Section>Section.swift`, with shared helpers in `Shared.swift` and section ordering in `DesignPreview.swift`.
- `mise run //swift:render` draws 52 off-screen PNGs (sections, overlays, contrast modes, and glass tiers) in the iOS Simulator into `swift/build/preview`.
