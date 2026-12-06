# Desktop Screen-Reader Manual Listening Pass Checklist (#125)

Use this protocol to execute and record the live human listening passes tracked in
[#125](https://github.com/kjmin-dev/xds/issues/125).

## 1. Launch Commands

| Client | Design preview (full) | Jump to section | Open overlay |
| --- | --- | --- | --- |
| **GPUI** (`apps/desktop`) | `cargo run --package acme-desktop -- --design` | `--section <key>` (e.g. `controls`, `menu`, `dialog`, `tree-view`) | `--open <menu\|popover\|select\|datepicker\|daterange\|dialog\|drawer\|toast\|tooltip\|hovercard\|colorpicker>` |
| **Compose desktop** (`kotlin/desktopApp`) | `cd kotlin && ./gradlew :desktopApp:run --args="--design"` | `--args="--design --section <key>"` | `--args="--design --open <sheet\|menu\|popover\|select\|datepicker\|daterange\|dialog\|toast>"` |
| **Electron** (`apps/desktop-electron`) | `mise run //desktop-electron:dev --path /design` | `--path /design#<section>` | `--path "/design?open=<overlay>"` |
| **Tauri** (`apps/desktop-tauri`) | `mise run //desktop-tauri:dev --path /design` | `--path /design#<section>` | `--path "/design?open=<overlay>"` |

## 2. Pre-Flight OS Bridge Probe (macOS)

Before turning on VoiceOver, dump the live `NSAccessibility` (`AXUIElement`) tree of each running
window to catch unnamed controls, missing `AXModal`, or broken `AXExpanded` attributes quickly:

```sh
node tools/repo/src/ax-probe.ts --app acme --interactive-only
node tools/repo/src/ax-probe.ts --app java --interactive-only
node tools/repo/src/ax-probe.ts --app Electron --interactive-only
node tools/repo/src/ax-probe.ts --app acme-desktop-tauri --interactive-only
```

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
- `PASS` — Announced and operable as expected.
- `FIX` — Bug in xds; fix in code and add a regression test.
- `WORKAROUND` — Platform bridge quirk mitigated in `acme-ui` / `kotlin/ui`.
- `UPSTREAM` — Upstream toolkit/OS bridge limit; link upstream issue and record in
  `design/components.json` `differences`.

---

## 5. Three-Tier Component Checklist

### Tier 1 — Overlays & Live Regions (Highest Priority)

| Component | Key checks | GPUI (VO) | Compose (VO) | Electron (VO) | Tauri (VO) | Verbatim / Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `Dialog` | Title/role/modal announced, `VO+Arrow` stays trapped, `Escape` returns focus | [ ] | [ ] | [ ] | [ ] | |
| `Drawer` *(pointer)* | Modal side panel announced, nested overlay `Escape` closes inner first, focus returns | [ ] | N/A | [ ] | [ ] | |
| `Popover` | Trigger announces `has_popup` + `expanded`, single `Dialog` role, `Escape` returns focus | [ ] | [ ] | [ ] | [ ] | |
| `Menu` (Press & Context) | Trigger `has_popup` + `expanded`, arrow keys skip disabled items, `Escape` returns focus | [ ] | [ ] | [ ] | [ ] | |
| `Tooltip` *(pointer)* | Trigger announces description on focus without stealing focus | [ ] | N/A | [ ] | [ ] | |
| `HoverCard` *(pointer)* | Opens on focus after delay, tab enters card, `Escape` returns focus | [ ] | N/A | [ ] | [ ] | |
| `Toast` | Polite live announcement without stealing focus | [ ] | [ ] | [ ] | [ ] | |
| `ToastQueue` | Sequential toasts announce individually without focus theft | [ ] | [ ] | [ ] | [ ] | |
| `Banner` | `warning`/`danger` assertive vs `info`/`success` polite; dismiss button named | [ ] | [ ] | [ ] | [ ] | |

### Tier 2 — Composite Controls

| Component | Key checks | GPUI (VO) | Compose (VO) | Electron (VO) | Tauri (VO) | Verbatim / Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `Combobox` (single & multi) | Label/value/error announced, typing filters, arrows announce active option, removable tags named | [ ] | [ ] | [ ] | [ ] | |
| `Select` (single, multi, virtualized) | Label/selected/error announced, arrows & typeahead work, `N of M` on long list | [ ] | [ ] | [ ] | [ ] | |
| `DatePicker` | Label/date/error announced, grid weekday headers, today marker, month switch | [ ] | [ ] | [ ] | [ ] | |
| `DateRangePicker` | Range summary polite live region, start/end selection announced | [ ] | [ ] | [ ] | [ ] | |
| `TimePicker` | Label/time announced, hour typeahead jumps to matching option | [ ] | [ ] | [ ] | [ ] | |
| `Table` | Table name, sortable header announces sort direction (`ascending`/`descending`), empty state | [ ] | [ ] | [ ] | [ ] | |
| `Tabs` | Tablist name, arrow keys move selection, selected state announced | [ ] | [ ] | [ ] | [ ] | |
| `TreeView` *(pointer)* | Tree/treeitem roles, level, expanded/collapsed, arrows/Home/End/typeahead | [ ] | N/A | [ ] | [ ] | |
| `Splitter` *(pointer)* | Separator role, numeric percentage, arrows/Home/End/F6 | [ ] | N/A | [ ] | [ ] | |
| `ColorPicker` | Trigger announces hex/error, Color area & Hue sliders, swatch toggle state | [ ] | [ ] | [ ] | [ ] | |
| `Carousel` | Container label, prev/next disabled states, slide indicator selection | [ ] | [ ] | [ ] | [ ] | |
| `NumberField` | Label/value/error, Up/Down stepping, min/max button disabled states | [ ] | [ ] | [ ] | [ ] | |
| `PinInput` | Label/error, masked password role, disabled state | [ ] | [ ] | [ ] | [ ] | |
| `Rating` | Label and `X / max` value (not raw percentage), arrow adjustment, disabled/readOnly | [ ] | [ ] | [ ] | [ ] | |
| `Slider` (single & range) | Label, min/max/value, dual thumb Start/End names, arrow stepping | [ ] | [ ] | [ ] | [ ] | |
| `ToggleGroup` | Group label, pressed/toggled state, roving arrows skip disabled items | [ ] | [ ] | [ ] | [ ] | |
| `FileUpload` | Group label/error, browse button, file list & `Remove <file>` buttons | [ ] | [ ] | [ ] | [ ] | |
| `Accordion` | Trigger expanded/collapsed, closed panel hidden from screen reader | [ ] | [ ] | [ ] | [ ] | |
| `Steps` | Current/completed/error/disabled step states announced | [ ] | [ ] | [ ] | [ ] | |
| `Pagination` | Current page marked, ellipsis hidden, disabled prev/next at ends | [ ] | [ ] | [ ] | [ ] | |
| `Sidebar` *(pointer)* | Current item marked, collapsed rail tooltips do not duplicate labels | [ ] | N/A | [ ] | [ ] | |
| `NavigationRail` *(Compose)* | Vertical arrow navigation, tab role & selection | N/A | [ ] | N/A | N/A | |

### Tier 3 — Form Fields, States & Static Elements

| Component | Key checks | GPUI (VO) | Compose (VO) | Electron (VO) | Tauri (VO) | Verbatim / Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `TextField` | Label not doubled, description/error/disabled/secure/multiline announced | [ ] | [ ] | [ ] | [ ] | |
| `SearchField` | Search role & label, `Escape` clears, clear button named | [ ] | [ ] | [ ] | [ ] | |
| `Checkbox` & `CheckboxGroup` | Checked/unchecked/mixed, group label & error, disabled | [ ] | [ ] | [ ] | [ ] | |
| `RadioGroup` | Group legend & error, radio role, arrow movement, disabled | [ ] | [ ] | [ ] | [ ] | |
| `Switch` | Switch role, on/off state, disabled | [ ] | [ ] | [ ] | [ ] | |
| `SegmentedControl` | Orientation/role, selected segment, arrow keys | [ ] | [ ] | [ ] | [ ] | |
| `Button` & `IconButton` | Loading (`busy`), toggle (`selected`), disabled, icon-only label | [ ] | [ ] | [ ] | [ ] | |
| `Chip` & `ChipBar` | Selected/toggle state, disabled, bar label | [ ] | [ ] | [ ] | [ ] | |
| `Link` & `Breadcrumb` | Link role, disabled state, breadcrumb landmark & current item | [ ] | [ ] | [ ] | [ ] | |
| `ProgressBar`, `ProgressRing`, `Spinner` | Label, percentage/indeterminate state, no duplicate value text | [ ] | [ ] | [ ] | [ ] | |
| `Card` & `ListRow` | Pressable card collects text as button name; static card/row non-interactive | [ ] | [ ] | [ ] | [ ] | |
| `Avatar`, `AvatarStack`, `Badge`, `CountBadge`, `Kbd`, `Skeleton`, `Icon`, `Text`, `EmptyState`, `SectionHeader`, `Divider`, `Thumbnail`, `MediaCard` | Decorative icons/skeletons hidden; headings at expected levels; full names on avatars | [ ] | [ ] | [ ] | [ ] | |
| `TopBar`, `TabBar`, `BottomSheet` *(Compose)* | Heading, tab role/arrows, sheet title & dismiss | N/A | [ ] | N/A | N/A | |

---

## 6. Session Metadata (Fill in during PR 2)

- **Date**: `YYYY-MM-DD`
- **Commit**: `<sha>`
- **OS & Reader versions**: `macOS <ver> / VoiceOver`, `Windows <ver> / NVDA <ver>`, `Linux <distro> / Orca <ver>`
- **Summary of findings**: Link to fixes, `design/components.json` `differences` updates, and upstream issues.
