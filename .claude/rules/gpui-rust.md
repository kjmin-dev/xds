---
paths:
  - "crates/**"
  - "apps/desktop/**"
  - "apps/desktop-nsh/**"
  - "cli/**"
  - "Cargo.toml"
---

# GPUI, Rust, and the `xds` CLI

## GPUI conventions

- In GPUI, a component takes every token from the theme registered with the app, never from a constant: `theme(cx)` for the shared values and sizes (`t.space.s4`, `t.pointer.control_md`) and `palette(cx)` for the colors of the mode in effect, read where the component draws and handed to what it builds. A component with a variant, size, tone, shape, ratio or layout takes its default from `defaults(cx)` (`defaults.rs`) when the app gives none, and a component drawn inside another passes every such option explicitly. Every component implements `Styled` and puts the app's style on its root element, or on its surface for an overlay, after its own; an option that would share a name with a `Styled` method is named for the component (`control_size`, `icon_size`). GPUI draws no scrollbar of its own, so a part of a component that scrolls is laid in a frame that does not, and the frame draws the scrollbar over it (`vertical_scrollbar`, as the sidebar's places do). The test in `defaults.rs` holds the options to `design/components.json`.
- In GPUI, a component that takes a list an app may make long draws its rows through `VirtualRows` (`virtual_rows.rs`) once the list has `VIRTUAL_ROWS_FROM` rows, or `VIRTUAL_PARTS_ROWS_FROM` for rows of several parts: under the limit it draws every row as before, and from it only the rows in view, with the room of the others kept. Such a row is built by a function of its index that owns what it reads, since it runs after the component's `render`, and says its place among all the rows to assistive technology (`aria_position_in_set`, `aria_row_index`). Where the keys move the focus between rows, a row's focus handle is kept with the list, not under the row's id (`focus_handles`, the tree's `Handles`): GPUI drops what an id kept once a frame passes without it, and the keys must reach a row that is not drawn. Scroll to a row with `VirtualList::reveal`, never `ScrollHandle::scroll_to_item`, which counts the children drawn. `cargo run --release --package acme-ui --example bench_large_data` measures a frame of each such component at 50, 1,000 and 10,000 rows: run it when you change one, and add a case when you add one.
- In GPUI, import each item of the crate with a `use` of its own: rustfmt reflows a brace list whole, and keeps separate `use` lines sorted.

## Native Shell (NSH) conventions

- `crates/acme-ui-nsh` and `apps/desktop-nsh` implement the Full Rust `desktop-nsh` target (70 pointer components) with `default-features = false` on `nsh-base` and `nsh-platform-*` (zero JS runtime, zero wgpu, zero WebView).
- Never use `.class(...)` Tailwind strings; map `acme-tokens` directly onto typed `nsh-core` `Styled` builders with `AdaptiveColor` (native OS light/dark switching), native `.hover`/`.active`/`.focus_visible` modifiers, and `list(...)` virtualization for large datasets.
- Run `mise run check:desktop-nsh` to lint and run `api_contract`, `defaults`, `labels`, and `nsh_testing::Headless` tests; run `cargo run --release --package acme-ui-nsh --example bench_large_data` to measure large-data mount and appearance-switch latency.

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
