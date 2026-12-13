---
paths:
  - "crates/**"
  - "apps/desktop/**"
  - "apps/nsh/**"
  - "cli/**"
  - "Cargo.toml"
---

# GPUI, Rust, and the `xds` CLI

## GPUI conventions

- In GPUI, a component takes every token from the theme registered with the app, never from a constant: `theme(cx)` for the shared values and sizes (`t.space.s4`, `t.pointer.control_md`) and `palette(cx)` for the colors of the mode in effect, read where the component draws and handed to what it builds. A component with a variant, size, tone, shape, ratio or layout takes its default from `defaults(cx)` (`defaults.rs`) when the app gives none, and a component drawn inside another passes every such option explicitly. Every component implements `Styled` and puts the app's style on its root element, or on its surface for an overlay, after its own; an option that would share a name with a `Styled` method is named for the component (`control_size`, `icon_size`). GPUI draws no scrollbar of its own, so a part of a component that scrolls is laid in a frame that does not, and the frame draws the scrollbar over it (`vertical_scrollbar`, as the sidebar's places do). The test in `defaults.rs` holds the options to `design/components.json`.
- In GPUI, a component that takes a list an app may make long draws its rows through `VirtualRows` (`virtual_rows.rs`) once the list has `VIRTUAL_ROWS_FROM` rows, or `VIRTUAL_PARTS_ROWS_FROM` for rows of several parts: under the limit it draws every row as before, and from it only the rows in view, with the room of the others kept. Such a row is built by a function of its index that owns what it reads, since it runs after the component's `render`, and says its place among all the rows to assistive technology (`aria_position_in_set`, `aria_row_index`). Where the keys move the focus between rows, a row's focus handle is kept with the list, not under the row's id (`focus_handles`, the tree's `Handles`): GPUI drops what an id kept once a frame passes without it, and the keys must reach a row that is not drawn. Scroll to a row with `VirtualList::reveal`, never `ScrollHandle::scroll_to_item`, which counts the children drawn. `cargo run --release --package acme-ui --example bench_large_data` measures a frame of each such component at 50, 1,000 and 10,000 rows: run it when you change one, and add a case when you add one.
- In GPUI, import each item of the crate with a `use` of its own: rustfmt reflows a brace list whole, and keeps separate `use` lines sorted.

## Native Shell (NSH) conventions

- `crates/acme-ui-nsh` and `apps/nsh` are the `rust-nsh` target: one library and one app for macOS, Windows, Linux, iOS and Android, with `default-features = false` on `nsh-base` and every `nsh-platform-*` crate (zero JS runtime, zero wgpu, zero WebView). The platform is never a Cargo feature or a `cfg(target_os)` of a component: `cargo run` starts the app's root on a desktop, and the `nsh` command line tool builds the iOS and Android apps around the root `apps/nsh/nsh.json` names.
- Never use `.class(...)` Tailwind strings; map `acme-tokens` directly onto typed `nsh-core` `Styled` builders with `AdaptiveColor` (native OS light/dark switching), native `.hover`/`.active`/`.focus_visible` modifiers, and `list(...)` virtualization for large datasets.
- A component takes the form of the input in effect, read where it builds: `input()` is `Input::Pointer` on a desktop and `Input::Touch` on iOS and Android unless the app pins one (`set_input`), and `sizes()` gives that input's sizes. Under a finger, what opens beside a trigger under a pointer opens as a sheet instead (`components/sheet.rs`: `sheet`, `opener`, `row`), as the contract's `"input": "touch"` differences say. A touch-only component is in `preview/touch.rs`, and a pointer-only one is shown in the preview only when `for_pointer()`.
- A view that opens something from an app's own content takes the presses itself (`trigger(...)` in `components/sheet.rs`, `PointerEvents::BoxOnly`): a `nsh_base::button()` inside it hears its own presses and passes none on. A list that follows a signal is made under `dynamic(...)`, since `when(...)` makes its branch only when the condition flips. An icon is handed to NSH as `ImageSrc::svg_markup`, kept for each icon (`media.rs`).
- The headless tests (`tests/headless.rs`) mount on a desktop and on iOS and Android phones (`mount_on`, `Device`). `nsh_testing::Headless` starts as an iOS phone, and a desktop draws nothing outside a window, so a desktop test mounts through `nsh_testing::windowed_root_with`. Test a component that adapts in both forms.
- The `nsh` tool builds a phone's app around the NSH crates of its own release only. Move the `=` pins of the `nsh-*` crates in `Cargo.toml` and the release in `apps/nsh/mise.toml` (`tasks.setup`) together; a test of `acme-nsh` holds them, and `xds doctor` reports a tool of another release. `apps/nsh/Cargo.toml` names every platform crate, because `nsh` gives a runner every feature but `js` of a platform crate the app leaves out. `apps/nsh/.nsh` is what the tool writes, and is not committed.
- Run `mise run check:nsh` to lint, to run the `api_contract`, `defaults`, `labels`, and headless tests, and to compile the app and the library for Android; `mise run //nsh:check:ios` compiles them for the iOS Simulator on macOS; `cargo run --release --package acme-ui-nsh --example bench_large_data` measures large-data mount and appearance-switch latency.

## Rust lints and toolchain idioms

- Rust code follows the lints in `[workspace.lints]` of `Cargo.toml`, which `mise run check:rust`, `check:desktop` and `check:cli` deny. They are how the pinned toolchain's idioms reach the code, whoever writes it: Clippy proposes an API once `rust-version` reaches the release that stabilized it (`map_or_default`, `is_none_or`), so the workspace's `rust-version` stays at the release `mise.toml` pins; `crates/acme-tokens` is the exception (`1.85`), since it has no dependencies and is published on its own. Fix what Clippy reports, with `cargo clippy --fix` where it offers one, and by hand where its fix does not compile. Where a lint is wrong for one deliberate item, write `#[expect(clippy::<lint>, reason = "<why>")]` there, never `#[allow]`; a lint that is wrong for all of this code is allowed in `Cargo.toml`, with the reason above it. Do not turn on `clippy::suboptimal_flops`: its `mul_add` rounds the contrast calculation differently.
- Rust written from memory is older than the toolchain. Prefer what the pinned release has, including the idioms no lint proposes: let chains (`if let Some(a) = x && a > 0`), `if let` guards on match arms, `let ... else`, `assert_matches!` (`use std::assert_matches;`), `std::sync::LazyLock`, `Option::is_none_or`, `map_or_default` on `Option` and `Result`, `bool::ok_or`, `Vec::pop_if`, `Vec::push_mut`, `<[T]>::array_windows`, `<[T]>::as_array`, `str::strip_circumfix`, `std::fmt::from_fn`, `cfg_select!`, `Path::is_empty`, and `bit_width` on the integers. Each of these compiles on the pinned toolchain; before using anything newer, compile it there, because release notes have listed APIs a release does not have.

## Changing the CLI

- `cargo test --package xds` scaffolds a test project for every individual client and every combination of clients. The test suite fails if any repository file is not mapped in `template.json`, if any conditional comment marker is unbalanced, or if an unreplaced placeholder remains in a generated project. Files under `cli/overlay` are copied over the root of generated projects using the same conditional markers and placeholder renaming.

## Moving to the next Rust release

The toolchain is pinned in `mise.toml`, and `rust-version` in `Cargo.toml` names the same release, which is what lets Clippy propose that release's APIs.

1. Change the version in `mise.toml` and in the example in `docs/cli.md`, run `mise install`, which updates `mise.lock`, and set `rust-version` in `Cargo.toml` to the new minor release.
2. Run `cargo clippy --workspace --all-targets --fix`, then `cargo fmt --all`, and fix by hand what is left. A fix that does not compile is reverted for its whole crate, which hides the others: pass `-- -A clippy::<lint>` to leave that lint out, and fix its places by hand.
3. Compare the lints of the two releases (`clippy-driver -W help` under each toolchain) and read each new lint outside the default groups. Take one in `[workspace.lints]` when it is right for this code; a lint that argues with GPUI's conventions (a closure in a builder chain, `&mut Window` and `&mut App` in every signature, a builder that returns `Self`) stays off.
4. Add what the release stabilized to the idioms above, and only after compiling each on the new toolchain. The release notes of 1.100.0 list `bool::toggle`, `Vec::from_fn` and the never type, and 1.100.0 has none of them.
5. Run `mise run check:rust`, `mise run check:desktop`, `mise run check:cli` and `mise run //desktop-tauri:check`.
