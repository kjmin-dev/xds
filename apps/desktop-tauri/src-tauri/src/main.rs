// A release build on Windows would otherwise open a console window next to the app.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{Url, WebviewUrl, WebviewWindowBuilder, webview::NewWindowResponse};

/// Whether an address is one of the app's own pages, which the window may show.
fn belongs_to_app(url: &Url) -> bool {
    matches!(
        (url.scheme(), url.host_str()),
        ("tauri", Some("localhost")) | ("http" | "https", Some("tauri.localhost"))
    ) || (cfg!(debug_assertions)
        && url.scheme() == "http"
        && url.host_str() == Some("localhost")
        && url.port() == Some(5177))
}

/// A link to a website opens in the browser, as it does in the Electron shell. Only a website:
/// never a file, a custom scheme or a script. On a thread of its own, since the system's opener
/// can take a moment and the webview waits for the callback that asks.
fn open_in_browser(url: &Url) {
    if url.scheme() != "https" {
        return;
    }
    let url = url.to_string();
    std::thread::spawn(move || {
        if let Err(error) = open::that_detached(&url) {
            eprintln!("could not open {url} in the browser: {error}");
        }
    });
}

fn main() {
    // `--path /design?theme=dark#buttons` opens the web app at that address, as a browser would.
    let path = std::env::args()
        .skip_while(|argument| argument != "--path")
        .nth(1)
        .unwrap_or_default();
    tauri::Builder::default()
        .setup(move |app| {
            WebviewWindowBuilder::new(
                app,
                "main",
                WebviewUrl::App(path.trim_start_matches('/').into()),
            )
            .title("Acme")
            .inner_size(1200.0, 800.0)
            // Allow standard zoom shortcuts (Cmd/Ctrl +/-/0) so low-vision users can resize text.
            .zoom_hotkeys_enabled(true)
            // Keep the native window title aligned with the page so screen readers announce it.
            .on_document_title_changed(|window, title| {
                let _ = window.set_title(&title);
            })
            // Only the app's own pages: a link to a website must not replace the app, and no
            // new windows. A website goes to the browser instead.
            .on_navigation(|url| {
                let own = belongs_to_app(url);
                if !own {
                    open_in_browser(url);
                }
                own
            })
            .on_new_window(|url, _| {
                open_in_browser(&url);
                NewWindowResponse::Deny
            })
            .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("the app starts");
}
