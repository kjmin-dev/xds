---
paths:
  - "swift/**"
---

# SwiftUI & UIKit

- Components carry the `Acme<Name>` prefix (renamed `Xds<Name>` in the published `XdsUI` Swift package and `<Identifier><Name>` by `xds create`) so importing the library alongside `SwiftUI` never collides with `SwiftUI.Button`, `SwiftUI.Text`, `SwiftUI.Divider`, and the other overlapping system types.
- Every component takes all colors, sizes, typography, spacing, radii, shadows, and motion from `@Environment(\.acmeTheme)`, option defaults from `@Environment(\.acmeDefaults)`, and part labels from `@Environment(\.acmeLabels)`, never from hardcoded constants. Internal subcomponents drawn by another component pass explicit options so app-level defaults never alter them.
- `swift/ui/Tests/AcmeUITests/ContractTests.swift` holds `Defaults` and `Labels` to `design/components.json`, and `swift/ui/Tests/AcmeUITests/ApiContractTests.swift` holds every component's public `init` options to `design/components.json` in both directions.
- Put each design preview section in its own file under `swift/ui/Sources/AcmeUIPreview/Sections/<Section>Section.swift`, with shared helpers in `Shared.swift` and section ordering in `DesignPreview.swift`.
- `mise run //swift:render` draws 88 off-screen PNGs (sections, overlays, contrast modes, and glass tiers) into `swift/build/preview`.
- The tests and the pictures are made on a simulator that is not booted (`simctl spawn --standalone` in `swift/scripts/run.ts`), because its first boot takes a CI runner two to five minutes. Show a test's window with `window.show()`, never `makeKeyAndVisible()`, which asks for a service of the booted device, and wait for a condition with `waits { … }` rather than for a time. A test that does need the device (its table of file types, the beat of its screen) goes into `NEEDS_DEVICE` there, with its component: `check:swift` boots a device for those only when the component or the test has changed since they last passed.
