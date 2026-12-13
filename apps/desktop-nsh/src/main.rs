//! Native Shell (NSH) desktop entry point.

#![forbid(unsafe_code)]

use std::process::ExitCode;

use acme_desktop_nsh::{LaunchConfig, root_component};

fn main() -> ExitCode {
    env_logger::init();
    let config = LaunchConfig::parse(std::env::args().skip(1));
    let root = root_component(config);

    #[cfg(target_os = "macos")]
    {
        nsh_platform_macos::set_ui_sets(vec![nsh_base::registry()]);
        nsh_platform_macos::run_app(
            nsh_platform_macos::AppSource::Rust(root),
            nsh_platform_macos::AppOptions {
                app_id: "com.acme.desktop".to_owned(),
                title: "Acme".to_owned(),
                size: (1100, 760),
                ..nsh_platform_macos::AppOptions::default()
            },
        )
    }

    #[cfg(target_os = "linux")]
    {
        nsh_platform_linux::set_ui_sets(vec![nsh_base::registry()]);
        nsh_platform_linux::run_app(
            nsh_platform_linux::AppSource::Rust(root),
            nsh_platform_linux::AppOptions {
                app_id: "com.acme.desktop".to_owned(),
                title: "Acme".to_owned(),
                size: (1100, 760),
                ..nsh_platform_linux::AppOptions::default()
            },
        )
        .into()
    }

    #[cfg(target_os = "windows")]
    {
        nsh_platform_windows::set_ui_sets(vec![nsh_base::registry()]);
        nsh_platform_windows::run_app(
            nsh_platform_windows::AppSource::Rust(root),
            nsh_platform_windows::AppOptions {
                app_id: "com.acme.desktop".to_owned(),
                title: "Acme".to_owned(),
                size: (1100, 760),
                ..nsh_platform_windows::AppOptions::default()
            },
        )
    }

    #[cfg(not(any(target_os = "macos", target_os = "linux", target_os = "windows")))]
    {
        let _ = root;
        eprintln!("acme-desktop-nsh supports macOS, Linux, and Windows.");
        ExitCode::FAILURE
    }
}
