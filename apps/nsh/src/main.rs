//! Starts the app on this machine's desktop backend: `AppKit` on macOS, GTK 4 on Linux, Win32
//! on Windows. A phone has no `main` of the app's: `nsh run --target ios` and
//! `--target android` build a runner around the root `nsh.json` names (`src/lib.rs`).

#![forbid(unsafe_code)]

#[cfg(target_os = "linux")]
use nsh_platform_linux as platform;
#[cfg(target_os = "macos")]
use nsh_platform_macos as platform;
#[cfg(target_os = "windows")]
use nsh_platform_windows as platform;

#[cfg(any(target_os = "linux", target_os = "macos", target_os = "windows"))]
fn main() -> impl std::process::Termination {
    use acme_nsh::{APP_ID, LaunchConfig, root};

    env_logger::init();
    let config = LaunchConfig::parse(std::env::args().skip(1));
    platform::set_ui_sets(vec![nsh_base::registry()]);
    platform::run_app(
        platform::AppSource::Rust(root(config)),
        platform::AppOptions {
            app_id: APP_ID.to_owned(),
            title: "Acme".to_owned(),
            size: (1100, 760),
            ..platform::AppOptions::default()
        },
    )
}

#[cfg(not(any(target_os = "linux", target_os = "macos", target_os = "windows")))]
fn main() -> std::process::ExitCode {
    eprintln!(
        "Run `nsh run --target ios` or `nsh run --target android`: this binary is the desktop's."
    );
    std::process::ExitCode::FAILURE
}
