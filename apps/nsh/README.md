# The Native Shell (NSH) app

One Rust app for the desktop (macOS, Windows, Linux), iOS and Android, drawn with the platform's own views by [Native Shell](https://nsh.dev) from the components in `crates/acme-ui-nsh`. It has no JavaScript runtime, no WebView, and no GPU renderer of its own.

## What is here

| File | What it is |
| --- | --- |
| `src/lib.rs` | The app: its root component `App`, the same on every platform |
| `src/home.rs` | The starter screen |
| `src/main.rs` | The desktop's entry point, which `cargo run` builds |
| `nsh.json` | What the `nsh` command line tool reads to build the iOS and Android apps: the app's name and id, and the root (`"root": "App"`) |
| `mise.toml` | The tasks below |

The platform is not a choice made in the code. `cargo run` starts the root on the desktop it runs on, and `nsh run --target ios` or `--target android` builds a phone's app around the same root. The components take the form of the device they find: under a pointer they are compact and open their menus and pickers beside the trigger, and under a finger they take the touch sizes and open them as a bottom sheet. `acme_ui_nsh::input()` says which, and `set_input` pins one, as the design preview's Pointer / Touch switch does on any machine.

## Run it

| Where | Command | Needs |
| --- | --- | --- |
| This machine's desktop | `mise run //nsh:dev` | On Linux, the GTK 4 development headers (`libgtk-4-dev`) |
| The design preview | `mise run //nsh:design` | The same; add `--light`, `--dark`, `--more-contrast`, `--compact`, `--rtl`, `--touch`, `--pointer`, or `--locale <tag>` |
| The iOS Simulator | `mise run //nsh:ios` | macOS, Xcode, and the `nsh` tool |
| An Android device or emulator | `mise run //nsh:android` | The Android SDK with the platform `nsh` names when one is missing, a JDK, and the `nsh` tool |

The desktop needs no tool but Cargo. iOS and Android need NSH's `nsh` command line tool, and at the same release as the NSH crates in the workspace's `Cargo.toml`, because it builds the phones' apps around those crates:

```sh
mise run //nsh:setup   # installs that release of nsh into ~/.nsh
xds doctor             # with xds installed: says whether the nsh on PATH is that release
```

`nsh` writes what it builds into `.nsh/` and `target/` beside this file. Neither is committed. The first build for a phone takes several minutes, and a change to the Rust code builds its runner again, so shape a screen on the desktop, where the Pointer / Touch switch shows its touch form, and run it on a phone to see it on the device.

## Check it

| Command | What it checks |
| --- | --- |
| `mise run check:nsh` | Lints the app and the components, tests the components headless as a desktop and as iOS and Android phones, and compiles both for Android and Windows |
| `mise run //nsh:check:ios` | Compiles both for the iOS Simulator (macOS) |
| `mise run //nsh:check:windows` | Compiles both for Windows (`x86_64-pc-windows-gnu`, needs no Windows SDK) |

## Rules that keep the phones' apps small

`Cargo.toml` names every platform crate, iOS's and Android's too, with `default-features = false`. `nsh` gives a phone's runner the features the app's crates turn on, and every feature but the JavaScript runtime for a platform crate they leave out, which would link the shader renderer among others. Turn a feature on there when a screen needs it.

## Moving to another NSH release

NSH is pre-1.0 and keeps no compatibility between releases. Change the exact pins of the `nsh-*` crates in the workspace's `Cargo.toml` and the release in this directory's `mise.toml` (`tasks.setup`) together; a test of this crate fails while they differ. Then run `mise run //nsh:setup`, `mise run check:nsh`, and each of the run commands above.
