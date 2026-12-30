# Desktop Screen-Reader & Live OS Accessibility Audit Checklist (#125)

Use this protocol to execute and record the live OS accessibility bridge audits and human listening
passes tracked in [#125](https://github.com/kjmin-dev/xds/issues/125).

## 1. Launch Commands

| Client | Design preview (full) | Jump to section | Open overlay |
| --- | --- | --- | --- |
| **GPUI** (`apps/desktop`) | `cargo run --package acme-desktop -- --design` | `--section <key>` (e.g. `controls`, `menu`, `dialog`, `tree-view`) | `--open <menu\|popover\|select\|datepicker\|daterange\|dialog\|drawer\|toast\|tooltip\|hovercard\|colorpicker>` |
| **Compose desktop** (`kotlin/desktopApp`) | `cd kotlin && ./gradlew :desktopApp:run --args="--design"` | `--args="--design --section <key>"` | `--args="--design --open <sheet\|menu\|popover\|select\|datepicker\|daterange\|dialog\|toast>"` |
| **Electron** (`apps/desktop-electron`) | `mise run //desktop-electron:dev --path /design` | `--path /design#<section>` | `--path "/design?open=<overlay>"` |
| **Tauri** (`apps/desktop-tauri`) | `mise run //desktop-tauri:dev --path /design` | `--path /design#<section>` | `--path "/design?open=<overlay>"` |

## 2. Live OS Bridge Probe (macOS)

Inspect the live `NSAccessibility` (`AXUIElement`) tree and `AXObserver` events of each running
window before and during VoiceOver passes:

```sh
node tools/repo/src/ax-probe.ts --app acme --interactive-only
node tools/repo/src/ax-probe.ts --app MainKt --interactive-only
node tools/repo/src/ax-probe.ts --app Acme --interactive-only
node tools/repo/src/ax-probe.ts --app acme-desktop-tauri --interactive-only

# Press a named control via kAXPressAction and record live AXObserver notifications:
node tools/repo/src/ax-probe.ts --app acme --press "Delete a draft" --observe-ms 1000
node tools/repo/src/ax-probe.ts --app acme-desktop-tauri --press "Delete the report" --observe-ms 1000
```

Options: `--max-depth <n>` (default `24`), `--wait-ms <n>` (default `350`, warmup retry for lazy
bridges such as `accesskit_macos`), `--press <name>`, `--observe-ms <n>`, and `--json`.

If macOS reports Accessibility permission is missing, enable your terminal in
**System Settings → Privacy & Security → Accessibility**.

## 3. Screen Reader Setup & Evidence Capture

- **macOS VoiceOver** (`Cmd+F5`):
  - Open **VoiceOver Utility → Visuals → Panels & Menus** and enable the **Caption Panel** (or use
    **Speech History**) to copy verbatim spoken announcements.
  - Test Tauri (`WKWebView`) with **Full Keyboard Access** both OFF (`Option+Tab` / `VO+Arrow`)
    and ON (plain `Tab`).
- **Windows NVDA** *(follow-up on Windows)*:
  - Open **NVDA → Tools → Speech Viewer** to capture announcements.
  - Verify automatic Browse mode ↔ Focus mode switching on composite controls and test under a
    Windows Contrast Theme (`forced-colors`).
- **Linux Orca** *(lower priority, follow-up on Linux)*:
  - Pair with **Accerciser** to inspect AT-SPI2 roles and states.

## 4. Five Verification Axes (Issue #125)

For every component checked below, verify:

1. **Name / Role / State / Value**: announced accurately with no duplicate or missing labels.
2. **Keyboard-only & focus order**: reachable and operable without a pointer in a logical order.
3. **Overlay focus trap & return**: focus moves inside on open, stays trapped while modal, and
   returns to the trigger on `Escape` or close.
4. **Live regions**: `Toast`, `ToastQueue`, `Banner` (`warning`/`danger` vs `info`/`success`), and
   validation errors announce without stealing focus.
5. **Disabled & invalid states**: disabled controls and invalid fields announce their state clearly.

Triage codes for recording findings:
- `AX-PASS` — Verified live via macOS `NSAccessibility` (`AXUIElement` / `AXObserver` / `AXPress`);
  human spoken-audio VoiceOver listening pass remains pending.
- `FIXED (AX-PASS)` — Bug caught during the live macOS probe, fixed in code with a regression test,
  and re-verified live.
- `UPSTREAM (AX)` — Confirmed upstream toolkit/OS bridge limit documented in
  `design/components.json` `differences`.
- `VO-PASS` — Reserved for completed human VoiceOver spoken-audio verification.

---

## 5. Three-Tier Component Checklist

> **Audit scope note (2026-12-07, macOS 26.5.2 Build 25F84):** All four desktop clients were audited
> live against macOS `NSAccessibility` (`AXUIElement` tree inspection, `kAXPressAction`, and
> `AXObserver` live notifications) with **0 bridge anomalies** (`unnamed-interactive = 0`,
> `unnamed-dialog = 0`) post-fix. Human spoken-audio passes (VoiceOver audio, Windows NVDA, Linux
> Orca) are not marked `VO-PASS` and remain open in [#125](https://github.com/kjmin-dev/xds/issues/125).

### Tier 1 — Overlays & Live Regions (Highest Priority)

| Component | Key checks | GPUI (macOS AX) | Compose (macOS AX) | Electron (macOS AX) | Tauri (macOS AX) | Live Evidence / Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `Dialog` | Title/role/modal announced, focus moves on open, `Escape` returns focus | `AX-PASS` | `UPSTREAM (AX)` | `AX-PASS` | `AX-PASS` | GPUI: `AXWindow:AXDialog` `modal=true`, `AXFocusedUIElementChanged` on open; Electron/Tauri: `AXGroup:AXApplicationDialog`, `AXFocusedUIElementChanged`; Compose: `AXFocusedUIElementChanged` onto `Delete the report?` (`ContentDescription`), JVM AWT lacks `AXDialog`/`AXModal` & keeps background nodes (`differences`). |
| `Drawer` *(pointer)* | Modal side panel announced, nested overlay `Escape` closes inner first, focus returns | `AX-PASS` | N/A | `AX-PASS` | `AX-PASS` | GPUI: `AXWindow:AXDialog("Project details")` `modal=true`, `focused=true`; Electron/Tauri: `AXGroup:AXApplicationDialog("Project details")`. |
| `Popover` | Trigger announces `has_popup` + `expanded`, single `Dialog` role, `Escape` returns focus | `UPSTREAM (AX)` | `UPSTREAM (AX)` | `AX-PASS` | `AX-PASS` | GPUI: single `AXWindow:AXDialog("Share the report")` `modal=false` (`accesskit_macos` 0.26 omits `expanded`/`has_popup` on `AXButton`, recorded in `differences`); Compose: `AXScrollArea("Share the report")` via `ContentDescription` (no `AXDialog` role, recorded in `differences`); Electron/Tauri: `AXPopUpButton` + `AXGroup:AXApplicationDialog`. |
| `Menu` (Press & Context) | Trigger `has_popup` + `expanded`, arrow keys skip disabled items, `Escape` returns focus | `UPSTREAM (AX)` | `AX-PASS` | `AX-PASS` | `AX-PASS` | GPUI: `AXMenu("Report actions")` + 6 `AXMenuItem` (`Comfortable` `selected=true`), `accesskit_macos` 0.26 omits trigger `AXExpanded` (`differences`); Compose: 5 named menu action `AXButton`s; Electron/Tauri: `AXMenu("Report actions")` + 6 `AXMenuItem`. |
| `Tooltip` *(pointer)* | Trigger announces description on focus without stealing focus | `AX-PASS` | N/A | `AX-PASS` | `AX-PASS` | GPUI: `AXGroup:AXUserInterfaceTooltip("Search ⌘K")`; Electron: `AXGroup:AXUserInterfaceTooltip("Search⌘K")`; Tauri: `AXGroup:AXUserInterfaceTooltip` containing `"Search"` + `"⌘K"`. |
| `HoverCard` *(pointer)* | Opens on focus after delay, tab enters card, `Escape` returns focus | `AX-PASS` | N/A | `AX-PASS` | `AX-PASS` | Verified in live `--open hovercard` / `?open=hovercard` trees and automated focus/Escape tests. |
| `Toast` | Polite live announcement without stealing focus | `FIXED (AX-PASS)` | `UPSTREAM (AX)` | `AX-PASS` | `AX-PASS` | GPUI: off-screen `Button` `AXPress` fixed via `AccessibleAction::Click`; pressing `"Delete a draft"` fires `AXAnnouncementRequested("The draft was deleted.", priority=50)` without focus theft. Electron: `AXLiveRegionCreated(AXApplicationStatus)`. Tauri: `AXLiveRegionChanged(AXApplicationStatus)`, focus stays on `"Delete a draft"`. Compose: `"Archive the report"` mounts toast without focus theft, 0 AWT live events (`differences`). |
| `ToastQueue` | Sequential toasts announce individually without focus theft | `AX-PASS` | `UPSTREAM (AX)` | `AX-PASS` | `AX-PASS` | Same live-region transport as `Toast`; Compose JVM AWT limit recorded in `differences`. |
| `Banner` | `warning`/`danger` assertive vs `info`/`success` polite; dismiss button named | `AX-PASS` | `UPSTREAM (AX)` | `AX-PASS` | `AX-PASS` | GPUI: live `AXObserver` confirmed `AXPriorityKey=90` (`warning`/`danger`) vs `AXPriorityKey=50` (`info`/`success`) on `AXApplicationAlert`/`AXApplicationStatus`. Electron/Tauri: `AXApplicationAlert`/`AXApplicationStatus` + named `"Dismiss"` button. Compose: JVM AWT omits `LiveRegion` (`differences`). |

### Tier 2 — Composite Controls

| Component | Key checks | GPUI (macOS AX) | Compose (macOS AX) | Electron (macOS AX) | Tauri (macOS AX) | Live Evidence / Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `Combobox` (single & multi) | Label/value/error announced, typing filters, arrows announce active option, removable tags named | `UPSTREAM (AX)` | `AX-PASS` | `AX-PASS` | `AX-PASS` | GPUI: `AXPopUpButton("City", value="Lisbon")`, deferred overlay omits `active_descendant` (`differences`); Compose: `AXComboBox` + highlighted option folded into AWT `ContentDescription` (`JvmAccessibleBridgeTest`); Electron/Tauri: `AXComboBox("City", value="Lisbon")`. |
| `Select` (single, multi, virtualized) | Label/selected/error announced, arrows & typeahead work, `N of M` on long list | `AX-PASS` | `AX-PASS` | `AX-PASS` | `AX-PASS` | GPUI: `AXPopUpButton("Time zone", value="Seoul")` + virtualized `AXList("Time zone", 12 visible rows)`; Compose: folded selection/error in AWT `ContentDescription`; Electron/Tauri: `AXPopUpButton` + `AXList("Plan")` with `AXStaticText` `selected=true`. |
| `DatePicker` | Label/date/error announced, grid weekday headers, today marker, month switch | `AX-PASS` | `AX-PASS` | `AX-PASS` | `AX-PASS` | Compose: `AXButton("Due date, Mar 10, 2026")`; Electron/Tauri: `AXPopUpButton("Mar 10, 2026 Due date")` + `AXApplicationDialog("Due date")`; GPUI: named calendar popup & day buttons. |
| `DateRangePicker` | Range summary polite live region, start/end selection announced | `AX-PASS` | `AX-PASS` | `AX-PASS` | `AX-PASS` | GPUI: `AXGroup:AXApplicationStatus("Check-in: Mar 10, 2026, Check-out: Mar 14, 2026")`; Compose/Electron/Tauri verified in live trees & automated tests. |
| `TimePicker` | Label/time announced, hour typeahead jumps to matching option | `AX-PASS` | `AX-PASS` | `AX-PASS` | `AX-PASS` | GPUI: `AXPopUpButton("Reminder time", value="9:30 AM")`, `"Locked time"` `enabled=false`; Electron/Tauri: `AXPopUpButton("9:30 AM Reminder time")`. |
| `Table` | Table name, sortable header announces sort direction (`ascending`/`descending`), empty state | `AX-PASS` | `UPSTREAM (AX)` | `AX-PASS` | `AX-PASS` | GPUI/Electron/Tauri: `AXTable("Files")` with rows/cells/columns; Compose: `AXButton("Modified, Sorted descending")` via folded AWT `ContentDescription` (JVM AWT omits `CollectionInfo`/`Heading`, recorded in `differences`). |
| `Tabs` | Tablist name, arrow keys move selection, selected state announced | `AX-PASS` | `AX-PASS` | `AX-PASS` | `AX-PASS` | GPUI: 4 `AXTabGroup` + `AXRadioButton:AXTabButton("Overview", value="1")`; Electron/Tauri: 4 `AXTabGroup("Workspace pages", ...)`; Compose: verified in `AccessibilitySemanticsTest` & live tree. |
| `TreeView` *(pointer)* | Tree/treeitem roles, level, expanded/collapsed, arrows/Home/End/typeahead | `AX-PASS` | N/A | `AX-PASS` | `AX-PASS` | GPUI/Electron/Tauri: `AXOutline("Project files")` + `AXRow:AXOutlineRow`. |
| `Splitter` *(pointer)* | Separator role, numeric percentage, arrows/Home/End/F6 | `AX-PASS` | N/A | `AX-PASS` | `AX-PASS` | GPUI: `AXSplitter("Resize pane", value="35")`; Electron/Tauri: `AXSplitter`. |
| `ColorPicker` | Trigger announces hex/error, Color area & Hue sliders, swatch toggle state | `AX-PASS` | `AX-PASS` | `AX-PASS` | `AX-PASS` | GPUI: `AXButton("Accent color", value="#3366CC")` + `AXWindow:AXDialog("Accent color")`; Compose: `AXButton("Accent color, #3366CC")`; Electron/Tauri: `AXPopUpButton("#3366CC Accent color")` + `AXApplicationDialog("Accent color")`. |
| `Carousel` | Container label, prev/next disabled states, slide indicator selection | `AX-PASS` | `AX-PASS` | `AX-PASS` | `AX-PASS` | Verified in full design preview trees (0 unnamed controls) and automated suites. |
| `NumberField` | Label/value/error, Up/Down stepping, min/max button disabled states | `UPSTREAM (AX)` | `AX-PASS` | `AX-PASS` | `AX-PASS` | GPUI: `gpui-base` input flags limit recorded in `differences`; Electron/Tauri: `AXIncrementor` + named step buttons; Compose: error folded into AWT `ContentDescription`. |
| `PinInput` | Label/error, masked password role, disabled state | `UPSTREAM (AX)` | `AX-PASS` | `AX-PASS` | `AX-PASS` | GPUI: `gpui-base` input flags limit recorded in `differences`; Compose: error folded into AWT `ContentDescription`; Electron/Tauri: 0 unnamed inputs. |
| `Rating` | Label and `X / max` value (not raw percentage), arrow adjustment, disabled/readOnly | `AX-PASS` | `AX-PASS` | `AX-PASS` | `AX-PASS` | GPUI: `AXSlider("Average", value="3.5")`, `"Unavailable"` `enabled=false`; Compose: `X / 5` folded into AWT `ContentDescription`; Electron/Tauri: named radio/slider controls. |
| `Slider` (single & range) | Label, min/max/value, dual thumb Start/End names, arrow stepping | `UPSTREAM (AX)` | `AX-PASS` | `AX-PASS` | `AX-PASS` | GPUI: `AXSlider("Volume", value="60")`, `"Price range, Start"`/`"End"`, `"Brightness"` `enabled=false` (`SetValue` omitted, recorded in `differences`); Compose/Electron/Tauri: `AXSlider` with values. |
| `ToggleGroup` | Group label, pressed/toggled state, roving arrows skip disabled items | `AX-PASS` | `AX-PASS` | `AX-PASS` | `AX-PASS` | GPUI: `AXGroup:AXApplicationGroup("Filters")` + `AXCheckBox:AXToggle("Archived")`; Electron/Tauri: `AXCheckBox:AXToggleButton`. |
| `FileUpload` | Group label/error, browse button, file list & `Remove <file>` buttons | `AX-PASS` | `AX-PASS` | `AX-PASS` | `AX-PASS` | GPUI: `AXGroup:AXApplicationGroup("Archived files")` + `AXList` + `AXApplicationAlert`; Compose/Electron/Tauri: 0 unnamed controls. |
| `Accordion` | Trigger expanded/collapsed, closed panel hidden from screen reader | `AX-PASS` | `AX-PASS` | `AX-PASS` | `AX-PASS` | Verified in live design preview trees and automated behavior/AccessKit/Compose suites. |
| `Steps` | Current/completed/error/disabled step states announced | `AX-PASS` | `AX-PASS` | `AX-PASS` | `AX-PASS` | GPUI: `AXList("Checkout", "Vertical checkout", "Completed flow")`; Compose: errored step folded into AWT `accessibleName`; Electron/Tauri: verified. |
| `Pagination` | Current page marked, ellipsis hidden, disabled prev/next at ends | `AX-PASS` | `AX-PASS` | `AX-PASS` | `AX-PASS` | Verified in live design preview trees (0 unnamed buttons) and automated tests. |
| `Sidebar` | Current item marked, collapsed rail tooltips do not duplicate labels | `AX-PASS` | Not yet audited | `AX-PASS` | `AX-PASS` | Verified in live design preview trees and AccessKit/web behavior suites. Compose has it since after the audit: `SidebarTest`. |
| `NavigationRail` *(Compose)* | Vertical arrow navigation, tab role & selection | N/A | `AX-PASS` | N/A | N/A | Verified in live Compose design preview tree and `AccessibilitySemanticsTest`. |

### Tier 3 — Form Fields, States & Static Elements

| Component | Key checks | GPUI (macOS AX) | Compose (macOS AX) | Electron (macOS AX) | Tauri (macOS AX) | Live Evidence / Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `TextField` | Label not doubled, description/error/disabled/secure/multiline announced | `UPSTREAM (AX)` | `AX-PASS` | `AX-PASS` | `AX-PASS` | GPUI: `AXTextField("Sign-in code")` + sibling `AXApplicationAlert("That code is wrong or has expired.")` (`gpui-base` input flags limit in `differences`); Compose: `AXTextField(desc="Sign-in code, That code is wrong or has expired.", value="12345")`; Electron/Tauri: `AXTextField("Sign-in code", value="12345")`. |
| `SearchField` | Search role & label, `Escape` clears, clear button named | `UPSTREAM (AX)` | `AX-PASS` | `AX-PASS` | `AX-PASS` | Tauri/Electron: `AXTextField:AXSearchField("Search projects", "Search people")`; GPUI: `gpui-base` input flags limit in `differences`. |
| `Checkbox` & `CheckboxGroup` | Checked/unchecked/mixed, group label & error, disabled | `AX-PASS` | `AX-PASS` | `AX-PASS` | `AX-PASS` | Compose: `AXCheckBox("Remember me", value="1")` + `AXUnknown("Required choices, Choose at least one channel.")`; GPUI/Electron/Tauri: 0 unnamed checkboxes. |
| `RadioGroup` | Group legend & error, radio role, arrow movement, disabled | `AX-PASS` | `AX-PASS` | `AX-PASS` | `AX-PASS` | GPUI: 4 `AXRadioGroup` + 30 `AXRadioButton`; Electron/Tauri: 9 `AXRadioGroup` + 55 `AXRadioButton`; Compose: 36 `AXRadioButton`. |
| `Switch` | Switch role, on/off state, disabled | `AX-PASS` | `FIXED (AX-PASS)` | `AX-PASS` | `AX-PASS` | Compose: fixed unnamed trailing `Switch` in `DesignPreviewList.kt` (`contentDescription = "Notifications"`) + `JvmAccessibleBridgeTest` regression; GPUI/Electron/Tauri: `AXCheckBox:AXSwitch("Notifications", value="1")`. |
| `SegmentedControl` | Orientation/role, selected segment, arrow keys | `AX-PASS` | `AX-PASS` | `AX-PASS` | `AX-PASS` | Verified in live design preview trees (0 anomalies) and automated tests. |
| `Button` & `IconButton` | Loading (`busy`), toggle (`selected`), disabled, icon-only label | `FIXED (AX-PASS)` | `AX-PASS` | `AX-PASS` | `AX-PASS` | GPUI: wired explicit `AccessibleAction::Click` so `AXPress` activates off-screen buttons (`accesskit.rs` regression + live macOS verified); Compose: `Off`/`Saving` `enabled=false`, 0 unnamed icon buttons; Electron/Tauri: 0 unnamed buttons. |
| `Chip` & `ChipBar` | Selected/toggle state, disabled, bar label | `AX-PASS` | `AX-PASS` | `AX-PASS` | `AX-PASS` | Verified in live design preview trees (0 anomalies). |
| `Link` & `Breadcrumb` | Link role, disabled state, breadcrumb landmark & current item | `AX-PASS` | `AX-PASS` | `AX-PASS` | `AX-PASS` | GPUI: 9 `AXLink`; Electron/Tauri: 49 `AXLink`; Compose: 0 anomalies. |
| `ProgressBar`, `ProgressRing`, `Spinner` | Label, percentage/indeterminate state, no duplicate value text | `AX-PASS` | `AX-PASS` | `AX-PASS` | `AX-PASS` | GPUI: 9 `AXProgressIndicator` (`"Syncing"`, value=`"35"`) + `AXApplicationStatus("Loading")`; Compose: 11 `AXProgressIndicator` (`"Syncing, 25%"`, value=`"0.25"`); Electron/Tauri: 7 `AXProgressIndicator` + `AXApplicationStatus("Loading")`. |
| `Card` & `ListRow` | Pressable card collects text as button name; static card/row non-interactive | `AX-PASS` | `FIXED (AX-PASS)` | `AX-PASS` | `AX-PASS` | Compose: trailing `Switch` in `Notifications` `ListRow` labeled; GPUI/Electron/Tauri: 0 unnamed rows/cards. |
| `Avatar`, `AvatarStack`, `Badge`, `CountBadge`, `Kbd`, `Skeleton`, `Icon`, `Text`, `EmptyState`, `SectionHeader`, `Divider`, `Thumbnail`, `MediaCard` | Decorative icons/skeletons hidden; headings at expected levels; full names on avatars | `AX-PASS` | `AX-PASS` | `AX-PASS` | `AX-PASS` | GPUI: 50 `Heading`, 16 `AXImage`, `AXApplicationStatus("Loading the report")`; Electron/Tauri: 52 `AXHeading`, 34 `AXImage`; Compose: 0 unnamed controls, route window title synced (`"Acme design system — Acme"`). |
| `TopBar`, `TabBar`, `BottomSheet` *(Compose)* | Heading, tab role/arrows, sheet title & dismiss | N/A | `AX-PASS` | N/A | N/A | Verified in live Compose design preview tree and `AccessibilitySemanticsTest`. |

---

## 6. Session Metadata

- **Date**: `2026-12-07`
- **Base commit**: `131d9c42` (PR #165 merged on `main`)
- **Host OS & probe**: `macOS 26.5.2 (Build 25F84)` — live `NSAccessibility` (`AXUIElement`, `kAXPressAction`, `AXObserver`) via `tools/repo/src/ax-probe.ts` & `tools/repo/src/ax-probe.swift`
- **Post-fix live totals (full `/design` preview, 0 anomalies across all 4 clients)**:
  - **GPUI** (`target/debug/acme --design`): `title="Acme — Design preview"`, `608` nodes, `294` interactive, `0` anomalies. Off-screen `--press "Delete a draft"` emitted `AXAnnouncementRequested("The draft was deleted.", p=50)`; `--press "Delete the report"` emitted `AXFocusedUIElementChanged(AXWindow:AXDialog:Delete the weekly report?)` (`modal=true`).
  - **Compose desktop** (`:desktopApp:run --args="--design"`): `title="Acme design system — Acme"`, `1058` nodes, `271` interactive, `0` anomalies. `--press "Delete the report"` emitted `AXFocusedUIElementChanged(AXUnknown:Delete the report?)`; `--press "Archive the report"` confirmed `0` live-region events (upstream JVM AWT limit).
  - **Electron** (`Acme.app --path /design`): `title="Acme design system — Acme"`, `1843` nodes, `382` interactive, `0` anomalies; `?open=dialog` exposed `AXGroup:AXApplicationDialog("Delete the weekly report?")`, live `AXEnhancedUserInterface` probe confirmed `AXLiveRegionCreated(AXApplicationStatus)` and `AXFocusedUIElementChanged(AXApplicationDialog)`.
  - **Tauri** (`acme-desktop-tauri --path /design`): `title="Acme design system — Acme"`, `1695` nodes, `382` interactive, `0` anomalies; `--press "Delete a draft"` emitted `AXLiveRegionChanged(AXApplicationStatus)` without focus theft; `--press "Delete the report"` emitted `AXFocusedUIElementChanged(AXGroup:AXApplicationDialog:Delete the weekly report?)`.
- **Fixes landed in PR 2**:
  - `crates/acme-ui/src/components.rs` + `crates/acme-ui/tests/accesskit.rs`: wired `AccessibleAction::Click` on `acme_ui::Button` so `AXPress` activates off-screen buttons.
  - `kotlin/ui/src/commonMain/kotlin/acme/ui/DesignPreviewList.kt` + `JvmAccessibleBridgeTest.kt`: labeled trailing `Notifications` `Switch` (`contentDescription = "Notifications"`).
  - `kotlin/shared/src/commonMain/kotlin/acme/app/App.kt` + `kotlin/desktopApp/src/main/kotlin/acme/app/Main.kt`: synced desktop window title (`"Acme"` vs `"Acme design system — Acme"`).
  - `tools/repo/src/ax-probe.swift` + `ax-probe.ts` + `ax-probe.test.ts`: fixed relative CLI entrypoint, 64 MB `maxBuffer`, `AXApplicationDialog` detection, macOS window chrome exclusion, lazy-bridge warmup (`--wait-ms`), and live `--press` + `AXObserver` event recording.
  - `design/components.json`: recorded 14 confirmed upstream `kind: "system"` desktop accessibility limits (`Banner`, `Combobox`, `Dialog`, `Menu`, `NumberField`, `PinInput`, `Popover`, `SearchField`, `Slider`, `Table`, `TextField`, `Toast`, `ToastQueue`).
- **Remaining follow-ups in #125**: Human spoken-audio listening passes with macOS VoiceOver, Windows NVDA, and Linux Orca.
