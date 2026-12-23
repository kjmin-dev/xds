//! The Acme app on Native Shell (NSH): one root for every platform it runs on.
//!
//! `nsh.json` names [`App`] as the root, which `nsh run --target ios` and `--target android`
//! build a phone's runner around; `src/main.rs` starts the same root on a desktop with
//! `cargo run`. The components take the form of the device (`acme_ui_nsh::input`), and so does
//! the shell here: a window's page under a pointer, a screen under a top bar under a finger.

#![forbid(unsafe_code)]

mod home;

use std::sync::OnceLock;

use acme_tokens as tokens;
use acme_ui_nsh::{
    DesignPreview, Direction, Input, TopBar, direction, follow_system_input, follow_system_mode,
    init, input, set_contrast, set_density, set_direction, set_input, set_locale_tag, set_mode,
    token_color,
};
use nsh_core::element::Root;
use nsh_core::element::desktop::window as app_window;
use nsh_core::prelude::*;

/// The app's id on every platform: its bundle on iOS, its package on Android, and where a
/// desktop keeps its data. `nsh.json` has the same for the phones' runners.
pub const APP_ID: &str = "com.acme.app";

/// What a desktop's command line asked for. A phone starts the app with none of it, so there
/// every part follows the system.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct LaunchConfig {
    pub design: bool,
    pub mode: Option<tokens::Mode>,
    pub contrast: Option<tokens::Contrast>,
    pub density: Option<tokens::Density>,
    pub direction: Option<Direction>,
    pub input: Option<Input>,
    pub locale: Option<String>,
}

impl LaunchConfig {
    /// Parses CLI arguments (`--design`, `--light`, `--dark`, `--more-contrast`,
    /// `--standard-contrast`, `--compact`, `--comfortable`, `--rtl`, `--ltr`,
    /// `--pointer`, `--touch`, `--locale <tag>`).
    #[must_use]
    pub fn parse<I, S>(args: I) -> Self
    where
        I: IntoIterator<Item = S>,
        S: AsRef<str>,
    {
        let mut cfg = Self::default();
        let mut iter = args.into_iter();
        while let Some(arg) = iter.next() {
            match arg.as_ref() {
                "--design" => cfg.design = true,
                "--light" => cfg.mode = Some(tokens::Mode::Light),
                "--dark" => cfg.mode = Some(tokens::Mode::Dark),
                "--more-contrast" => cfg.contrast = Some(tokens::Contrast::More),
                "--standard-contrast" => cfg.contrast = Some(tokens::Contrast::Standard),
                "--compact" => cfg.density = Some(tokens::Density::Compact),
                "--comfortable" => cfg.density = Some(tokens::Density::Comfortable),
                "--rtl" => cfg.direction = Some(Direction::Rtl),
                "--ltr" => cfg.direction = Some(Direction::Ltr),
                "--pointer" => cfg.input = Some(Input::Pointer),
                "--touch" => cfg.input = Some(Input::Touch),
                "--locale" => {
                    if let Some(tag) = iter.next() {
                        cfg.locale = Some(tag.as_ref().to_owned());
                    }
                }
                _ => {}
            }
        }
        cfg
    }
}

/// What [`root`] was given. The root component takes no props, as `nsh.json` can only name
/// one that needs none, so a desktop's flags reach it from here.
static LAUNCH: OnceLock<LaunchConfig> = OnceLock::new();

/// The crate's UI set (`nsh.json` `"rust"`), which `nsh` links into the runner of the platform
/// it builds for.
#[native_module("acme/native")]
fn native(registry: &mut Registry) {
    registry.register::<App>();
}

/// The app's root, the same on every platform: the first window's content on a desktop, the
/// screen on a phone.
#[component]
pub fn App() -> impl IntoElement {
    let launch = LAUNCH.get().cloned().unwrap_or_default();
    init();
    match launch.mode {
        Some(mode) => set_mode(mode),
        None => follow_system_mode(),
    }
    if let Some(contrast) = launch.contrast {
        set_contrast(contrast);
    }
    if let Some(density) = launch.density {
        set_density(density);
    }
    if let Some(tag) = &launch.locale {
        set_locale_tag(tag, true);
    }
    if let Some(direction) = launch.direction {
        set_direction(direction);
    }
    match launch.input {
        Some(kind) => set_input(kind),
        None => follow_system_input(),
    }

    let show_design = signal(launch.design);
    // One declaration everywhere: off the desktops a window shows its content in the app's
    // one surface.
    app_window().id("main").content(move || {
        view()
            .flex_1()
            .w_full()
            .direction(move || direction().layout_direction())
            // Bound, since the window's own view is made once: a theme or a contrast set later
            // reaches it.
            .bg(|| token_color(|c| c.background_base))
            .text_color(|| token_color(|c| c.text_primary))
            // The shell is made again when the input changes, as the design preview's switch
            // changes it on any machine.
            .child(dynamic(move || shell(show_design)))
    })
}

/// The app's two screens in the shell of the input in effect.
fn shell(show_design: Signal<bool>) -> AnyElement {
    let page = move || {
        when(
            move || show_design.get(),
            || DesignPreview::new().into_element(),
        )
        .otherwise(move || home::home_screen(move || show_design.set(true)))
    };
    match input() {
        // A window: the page fills it, and the design preview has no way back but the
        // window's own.
        Input::Pointer => view().flex_1().w_full().child(page()).into_element(),
        // A screen: a top bar names the place and goes back, clear of the status bar.
        Input::Touch => view()
            .flex_1()
            .w_full()
            .child(
                view()
                    .w_full()
                    .pt_safe_area()
                    .bg(|| token_color(|c| c.top_bar_background))
                    // `dynamic` and not `when`, whose branch is not made again when the theme
                    // the bar reads changes.
                    .child(dynamic(move || {
                        if show_design.get() {
                            TopBar::new("Design").on_back(move || show_design.set(false))
                        } else {
                            TopBar::new("Acme")
                        }
                    })),
            )
            .child(view().flex_1().w_full().child(page()))
            .into_element(),
    }
}

/// The app's [`Root`] for a desktop started with `config`.
#[must_use]
pub fn root(config: LaunchConfig) -> Root {
    // A process starts one app, so the first configuration is the only one.
    let _ = LAUNCH.set(config);
    Root::of::<App>().app_id(APP_ID)
}

#[cfg(test)]
mod tests {
    use std::collections::HashMap;
    use std::sync::{Arc, Mutex};

    use acme_ui_nsh::color;
    use nsh_core::platform::{Idiom, Os};
    use nsh_core::{MountItem, NodeId};
    use nsh_engine::EngineConfig;
    use nsh_testing::Headless;

    use super::*;

    /// The app as it starts on `os`, with what the system sets.
    fn start(os: Os, idiom: Idiom) -> Headless {
        let mut config = EngineConfig::new(nsh_engine::App::Rust(root(LaunchConfig::default())));
        config.viewport = match idiom {
            Idiom::Phone => Size::new(Points(390.0), Points(844.0)),
            _ => Size::new(Points(1280.0), Points(800.0)),
        };
        config.environment.os = os;
        config.environment.idiom = idiom;
        config.ui_sets = vec![nsh_base::registry()];
        let mut app = Headless::start(config).expect("headless engine starts");
        app.settle();
        app
    }

    /// The background each view was last drawn with, from here on.
    fn backgrounds(app: &mut Headless) -> Arc<Mutex<HashMap<NodeId, nsh_core::Color>>> {
        let drawn = Arc::new(Mutex::new(HashMap::new()));
        let into = Arc::clone(&drawn);
        app.observe(move |_, batch| {
            let mut drawn = into.lock().expect("the backgrounds");
            for item in &batch.items {
                if let MountItem::ViewStyle { id, style } = item {
                    drawn.insert(*id, style.background_color);
                }
            }
        });
        drawn
    }

    #[test]
    fn the_mounted_home_screen_follows_the_mode() {
        const TOGGLE: &str = "text:Toggle Light / Dark";
        let (light, dark) = (&tokens::DEFAULT_THEME.light, &tokens::DEFAULT_THEME.dark);
        // The views on the page's background: the window's and the screen's, and on a phone the
        // bar's and the room over it.
        for (os, idiom, views) in [(Os::MacOs, Idiom::Desktop, 2), (Os::Ios, Idiom::Phone, 4)] {
            let mut app = start(os, idiom);
            let drawn = backgrounds(&mut app);
            let title = app
                .screen()
                .id("text:Acme (Native Shell)")
                .expect("the title");
            for (press, colors) in [
                (TOGGLE, dark),
                (TOGGLE, light),
                (TOGGLE, dark),
                ("text:Follow System", light),
            ] {
                app.press(press).expect("press a switch");
                let base = nsh_core::Color::from(color(colors.background_base));
                let pages = drawn
                    .lock()
                    .expect("the backgrounds")
                    .values()
                    .filter(|&&background| background == base)
                    .count();
                assert_eq!(pages, views, "{os:?}: after {press}");
                let shown = app
                    .screen()
                    .span_style("text:Acme (Native Shell)")
                    .expect("the title")
                    .color;
                assert_eq!(
                    shown,
                    nsh_core::Color::from(color(colors.text_primary)),
                    "{os:?}: {press}"
                );
                // The same view all along: nothing was made again for a color.
                let now = app.screen().id("text:Acme (Native Shell)");
                assert_eq!(now, Ok(title), "{os:?}: {press}");
            }
        }
    }

    #[test]
    fn the_bar_of_a_phone_follows_the_screen_shown() {
        let mut app = start(Os::Ios, Idiom::Phone);
        assert!(app.screen().shows("Acme"));
        app.press("text:Open Design Preview")
            .expect("open the preview");
        assert!(app.screen().shows("Design"));
        app.press("label:Back >> nth=0").expect("go back");
        assert!(app.screen().shows("Acme"));
        assert!(app.screen().shows("Acme (Native Shell)"));
    }

    #[test]
    fn parses_launch_flags() {
        let cfg = LaunchConfig::parse([
            "acme-nsh",
            "--design",
            "--dark",
            "--more-contrast",
            "--compact",
            "--rtl",
            "--touch",
            "--locale",
            "ko-KR",
        ]);
        assert!(cfg.design);
        assert_eq!(cfg.mode, Some(tokens::Mode::Dark));
        assert_eq!(cfg.contrast, Some(tokens::Contrast::More));
        assert_eq!(cfg.density, Some(tokens::Density::Compact));
        assert_eq!(cfg.direction, Some(Direction::Rtl));
        assert_eq!(cfg.input, Some(Input::Touch));
        assert_eq!(cfg.locale.as_deref(), Some("ko-KR"));
    }

    #[test]
    fn defaults_follow_system() {
        let cfg = LaunchConfig::parse(["acme-nsh"]);
        assert!(!cfg.design);
        assert_eq!(cfg.mode, None);
        assert_eq!(cfg.contrast, None);
        assert_eq!(cfg.density, None);
        assert_eq!(cfg.direction, None);
        assert_eq!(cfg.input, None);
        assert_eq!(cfg.locale, None);
    }

    #[test]
    fn the_nsh_tool_is_installed_at_the_release_of_the_crates() {
        // `nsh` builds the phones' apps around the NSH crates of its own release, so the task
        // that installs it names the one the workspace pins them at.
        let workspace = include_str!("../../../Cargo.toml");
        let pinned = workspace
            .lines()
            .find(|line| line.starts_with("nsh-core ="))
            .and_then(|line| line.split('"').nth(1))
            .map(|version| version.trim_start_matches('='))
            .expect("the workspace pins nsh-core");
        let tasks = include_str!("../mise.toml");
        assert!(
            tasks.contains(&format!("NSH_VERSION=v{pinned} sh")),
            "mise run //nsh:setup installs another release than nsh-core {pinned}"
        );
        assert!(
            tasks.contains(&format!("$env:NSH_VERSION = 'v{pinned}'")),
            "mise run //nsh:setup installs another release than nsh-core {pinned} on Windows"
        );
    }

    #[test]
    fn nsh_json_names_this_root_and_id() {
        // `nsh` builds the phones' runners from `nsh.json`: its root and id are this crate's.
        let manifest = include_str!("../nsh.json");
        assert!(manifest.contains("\"root\": \"App\""), "{manifest}");
        assert!(
            manifest.contains(&format!("\"id\": \"{APP_ID}\"")),
            "{manifest}"
        );
    }
}
