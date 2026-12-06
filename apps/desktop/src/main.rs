//! The Acme desktop app.
//!
//!   acme [--light | --dark]            the app
//!   acme --design [--light | --dark]   the design preview: every token and component
//!   acme [--more-contrast | --standard-contrast]
//!                                      either, at that contrast
//!   acme --design --scroll <pixels>    the preview, scrolled down, for scripted screenshots
//!   acme --design --open <overlay>     the preview with `menu`, `select`, `datepicker`,
//!                                      `daterange`, `dialog`, `toast` or `tooltip` open, for
//!                                      scripted screenshots of what only opens on a press or
//!                                      a hover
//!
//! Without `--light` or `--dark` the app follows the system appearance, and without
//! `--more-contrast` or `--standard-contrast` the system's Increase Contrast setting.

mod home;

use std::time::Duration;

use acme_ui::PreviewOverlay;
use gpui_kit::assets::Assets;
use gpui_kit::{KeyBinding, actions};

use crate::home::Home;

actions!(acme, [Quit]);

struct Options {
    /// Open the design preview instead of the app.
    design: bool,
    mode: Option<acme_tokens::Mode>,
    contrast: Option<acme_tokens::Contrast>,
    /// Right to left or left to right, whatever the system's language.
    direction: Option<acme_ui::Direction>,
    /// Optional BCP-47 locale tag for built-in labels (and RTL when no explicit direction is given).
    locale: Option<String>,
    /// How far down the design preview starts.
    scroll: f32,
    /// Optional section key (`--section <name>`) to scroll into view.
    section: Option<String>,
    /// An overlay the design preview starts with open.
    open: Option<PreviewOverlay>,
    /// Quit after this long. For smoke tests.
    exit_after: Option<Duration>,
}

impl Options {
    fn from_env() -> Result<Self, String> {
        let args: Vec<String> = std::env::args().skip(1).collect();
        let has = |flag: &str| args.iter().any(|arg| arg == flag);
        let value = |flag: &str| {
            let index = args.iter().position(|arg| arg == flag)?;
            args.get(index + 1)
        };
        let exit_after = value("--exit-after")
            .and_then(|seconds| seconds.parse().ok())
            .map(Duration::from_secs_f64);
        let scroll = value("--scroll")
            .and_then(|pixels| pixels.parse().ok())
            .unwrap_or(0.0);
        let open = value("--open").map(|name| name.parse()).transpose()?;
        let mode = if has("--light") {
            Some(acme_tokens::Mode::Light)
        } else if has("--dark") {
            Some(acme_tokens::Mode::Dark)
        } else {
            None
        };
        let contrast = if has("--more-contrast") {
            Some(acme_tokens::Contrast::More)
        } else if has("--standard-contrast") {
            Some(acme_tokens::Contrast::Standard)
        } else {
            None
        };
        // Without either, the components take the direction of the system's language.
        let direction = if has("--rtl") {
            Some(acme_ui::Direction::Rtl)
        } else if has("--ltr") {
            Some(acme_ui::Direction::Ltr)
        } else {
            None
        };
        let locale = value("--locale").cloned();
        let section = value("--section").cloned();
        Ok(Self {
            // An overlay or section only opens in the preview, so asking for one asks for the preview.
            design: has("--design") || open.is_some() || section.is_some(),
            mode,
            contrast,
            direction,
            locale,
            scroll,
            section,
            open,
            exit_after,
        })
    }
}

fn main() {
    let options = match Options::from_env() {
        Ok(options) => options,
        Err(message) => {
            eprintln!("acme: {message}");
            std::process::exit(2);
        }
    };

    gpui_kit::application().with_assets(Assets).run(move |cx| {
        acme_ui::init(cx);
        cx.bind_keys([KeyBinding::new("cmd-q", Quit, None)]);
        cx.on_action(|_: &Quit, cx| cx.quit());

        if let Some(mode) = options.mode {
            acme_ui::set_mode(mode, cx);
        }
        if let Some(contrast) = options.contrast {
            acme_ui::set_contrast(contrast, cx);
        }
        if let Some(locale) = options.locale.as_deref() {
            acme_ui::set_locale_tag(locale, options.direction.is_none(), cx);
        }
        if let Some(direction) = options.direction {
            acme_ui::set_direction(direction, cx);
        }
        if options.design {
            acme_ui::DesignPreview::open_scripted_section(
                options.scroll,
                options.open,
                options.section,
                cx,
            );
        } else {
            Home::open(cx);
        }

        if let Some(exit_after) = options.exit_after {
            cx.spawn(async move |cx| {
                cx.background_executor().timer(exit_after).await;
                cx.update(|cx| cx.quit());
            })
            .detach();
        }
    });
}
