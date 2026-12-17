//! The theme a TSX app sets: its mode, contrast, density, direction, language and input.
//!
//! `Theme` in TSX is what the functions of the crate's root are in Rust (`set_mode`,
//! `set_input`). The components follow the system until one is set, on every platform.

use acme_tokens as tokens;
use nsh_core::prelude::*;

use crate::Direction;
use crate::Input;

/// The color mode of the components.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum ThemeMode {
    /// The system's, as it changes.
    #[default]
    System,
    Light,
    Dark,
}

/// How much contrast the components draw with.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum ThemeContrast {
    #[default]
    Standard,
    More,
}

/// How much room the components take.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum ThemeDensity {
    #[default]
    Comfortable,
    Compact,
}

/// The side a line of text starts on.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum ThemeDirection {
    #[default]
    Ltr,
    Rtl,
}

/// What presses the components.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum ThemeInput {
    /// The platform's: a pointer on a desktop, a finger on iOS and Android.
    #[default]
    System,
    Pointer,
    Touch,
}

/// What a desktop's command line or `ACME_LAUNCH_ARGS` asked for at startup.
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct LaunchOptions {
    /// Open directly on the design preview screen.
    #[prop(default)]
    pub design: bool,
    /// Explicit color mode override (`--light` or `--dark`).
    pub mode: Option<ThemeMode>,
    /// Explicit contrast override (`--more-contrast` or `--standard-contrast`).
    pub contrast: Option<ThemeContrast>,
    /// Explicit density override (`--compact` or `--comfortable`).
    pub density: Option<ThemeDensity>,
    /// Explicit layout direction override (`--rtl` or `--ltr`).
    pub direction: Option<ThemeDirection>,
    /// Explicit input form override (`--pointer` or `--touch`).
    pub input: Option<ThemeInput>,
    /// BCP 47 locale tag (`--locale <tag>`).
    pub locale: Option<SharedString>,
}

impl LaunchOptions {
    /// Parses CLI flags (`--design`, `--light`, `--dark`, `--more-contrast`,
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
                "--light" => cfg.mode = Some(ThemeMode::Light),
                "--dark" => cfg.mode = Some(ThemeMode::Dark),
                "--more-contrast" => cfg.contrast = Some(ThemeContrast::More),
                "--standard-contrast" => cfg.contrast = Some(ThemeContrast::Standard),
                "--compact" => cfg.density = Some(ThemeDensity::Compact),
                "--comfortable" => cfg.density = Some(ThemeDensity::Comfortable),
                "--rtl" => cfg.direction = Some(ThemeDirection::Rtl),
                "--ltr" => cfg.direction = Some(ThemeDirection::Ltr),
                "--pointer" => cfg.input = Some(ThemeInput::Pointer),
                "--touch" => cfg.input = Some(ThemeInput::Touch),
                "--locale" => {
                    if let Some(tag) = iter.next() {
                        cfg.locale = Some(SharedString::from(tag.as_ref().to_owned()));
                    }
                }
                _ => {}
            }
        }
        cfg
    }
}

/// The theme of the components: what they follow the system in until the app sets it.
#[module]
pub struct Theme;

#[module]
impl Theme {
    /// Pins the color mode, or follows the system's again.
    pub fn set_mode(mode: ThemeMode, _cx: &mut ModuleCx) {
        match mode {
            ThemeMode::System => crate::follow_system_mode(),
            ThemeMode::Light => crate::set_mode(tokens::Mode::Light),
            ThemeMode::Dark => crate::set_mode(tokens::Mode::Dark),
        }
    }

    /// The color mode in effect: `"light"` or `"dark"`, never `"system"`.
    pub fn mode(_cx: &mut ModuleCx) -> ThemeMode {
        match crate::mode() {
            tokens::Mode::Light => ThemeMode::Light,
            tokens::Mode::Dark => ThemeMode::Dark,
        }
    }

    /// Pins the contrast.
    pub fn set_contrast(contrast: ThemeContrast, _cx: &mut ModuleCx) {
        crate::set_contrast(match contrast {
            ThemeContrast::Standard => tokens::Contrast::Standard,
            ThemeContrast::More => tokens::Contrast::More,
        });
    }

    /// The contrast in effect: the system's until the app pins one.
    pub fn contrast(_cx: &mut ModuleCx) -> ThemeContrast {
        match crate::contrast() {
            tokens::Contrast::Standard => ThemeContrast::Standard,
            tokens::Contrast::More => ThemeContrast::More,
        }
    }

    /// Sets the density.
    pub fn set_density(density: ThemeDensity, _cx: &mut ModuleCx) {
        crate::set_density(match density {
            ThemeDensity::Comfortable => tokens::Density::Comfortable,
            ThemeDensity::Compact => tokens::Density::Compact,
        });
    }

    /// Sets the direction of the layout.
    pub fn set_direction(direction: ThemeDirection, _cx: &mut ModuleCx) {
        crate::set_direction(match direction {
            ThemeDirection::Ltr => Direction::Ltr,
            ThemeDirection::Rtl => Direction::Rtl,
        });
    }

    /// The direction of the layout in effect.
    pub fn direction(_cx: &mut ModuleCx) -> ThemeDirection {
        match crate::direction() {
            Direction::Ltr => ThemeDirection::Ltr,
            Direction::Rtl => ThemeDirection::Rtl,
        }
    }

    /// Takes the components' own words (a sheet's close action, a calendar's month buttons)
    /// from the language of a BCP 47 tag such as `"ko-KR"`, and its direction with them.
    #[expect(
        clippy::needless_pass_by_value,
        reason = "a module's function takes what crosses from JS, which is a value of its own"
    )]
    pub fn set_locale(tag: String, _cx: &mut ModuleCx) {
        crate::set_locale_tag(&tag, true);
    }

    /// Pins the form the components take, or follows the platform again.
    pub fn set_input(input: ThemeInput, _cx: &mut ModuleCx) {
        match input {
            ThemeInput::System => crate::follow_system_input(),
            ThemeInput::Pointer => crate::set_input(Input::Pointer),
            ThemeInput::Touch => crate::set_input(Input::Touch),
        }
    }

    /// The form the components take: `"pointer"` or `"touch"`, never `"system"`.
    pub fn input(_cx: &mut ModuleCx) -> ThemeInput {
        match crate::input() {
            Input::Pointer => ThemeInput::Pointer,
            Input::Touch => ThemeInput::Touch,
        }
    }

    /// Reads launch flags from the process command line and `ACME_LAUNCH_ARGS`.
    pub fn launch_options(_cx: &mut ModuleCx) -> LaunchOptions {
        let mut args: Vec<String> = std::env::args().skip(1).collect();
        if let Ok(extra) = std::env::var("ACME_LAUNCH_ARGS") {
            args.extend(extra.split_whitespace().map(str::to_owned));
        }
        LaunchOptions::parse(args)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_launch_options() {
        let opts = LaunchOptions::parse([
            "--design",
            "--dark",
            "--more-contrast",
            "--compact",
            "--rtl",
            "--touch",
            "--locale",
            "ko-KR",
        ]);
        assert!(opts.design);
        assert_eq!(opts.mode, Some(ThemeMode::Dark));
        assert_eq!(opts.contrast, Some(ThemeContrast::More));
        assert_eq!(opts.density, Some(ThemeDensity::Compact));
        assert_eq!(opts.direction, Some(ThemeDirection::Rtl));
        assert_eq!(opts.input, Some(ThemeInput::Touch));
        assert_eq!(opts.locale.as_deref(), Some("ko-KR"));
    }

    #[test]
    fn launch_options_defaults_and_unknown_flags() {
        let opts = LaunchOptions::parse(["--unknown", "--locale"]);
        assert_eq!(opts, LaunchOptions::default());
    }
}
