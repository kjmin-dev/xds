//! Native Shell (NSH) Full Rust desktop application shell for Acme.

#![forbid(unsafe_code)]

mod home;

use acme_tokens as tokens;
use acme_ui_nsh::{
    DesignPreview, Direction, follow_system_mode, init, set_contrast, set_direction,
    set_locale_tag, set_mode,
};
use nsh_core::element::{Props, Root};
use nsh_core::prelude::*;

/// CLI launch flags shared with `apps/desktop`.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct LaunchConfig {
    pub design: bool,
    pub mode: Option<tokens::Mode>,
    pub contrast: Option<tokens::Contrast>,
    pub direction: Option<Direction>,
    pub locale: Option<String>,
}

impl LaunchConfig {
    /// Parses CLI arguments (`--design`, `--light`, `--dark`, `--more-contrast`,
    /// `--standard-contrast`, `--rtl`, `--ltr`, `--locale <tag>`).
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
                "--rtl" => cfg.direction = Some(Direction::Rtl),
                "--ltr" => cfg.direction = Some(Direction::Ltr),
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

#[derive(Clone, PartialEq, Eq, Props)]
struct AppRootProps {
    design: bool,
    mode: Option<u32>,
    contrast: Option<u32>,
    direction: Option<u32>,
    locale: Option<String>,
}

struct AppRoot;

impl Component for AppRoot {
    type Props = AppRootProps;
    type Event = NoEvent;

    fn view(props: Self::Props, _cx: Scope<Self::Event>) -> impl IntoElement {
        init();
        match props.mode {
            Some(0) => set_mode(tokens::Mode::Light),
            Some(1) => set_mode(tokens::Mode::Dark),
            _ => follow_system_mode(),
        }
        if let Some(c) = props.contrast {
            set_contrast(if c == 1 {
                tokens::Contrast::More
            } else {
                tokens::Contrast::Standard
            });
        }
        if let Some(ref tag) = props.locale {
            set_locale_tag(tag, true);
        }
        if let Some(d) = props.direction {
            set_direction(if d == 1 {
                Direction::Rtl
            } else {
                Direction::Ltr
            });
        }

        let show_design = signal(props.design);
        view()
            .flex_1()
            .w_full()
            .child(when(
                move || show_design.get(),
                || DesignPreview::new().into_element(),
            ))
            .child(when(
                move || !show_design.get(),
                move || home::home_screen(move || show_design.set(true)),
            ))
    }
}

/// Builds the NSH [`Root`] component for the given [`LaunchConfig`].
#[must_use]
pub fn root_component(config: LaunchConfig) -> Root {
    let mode = config.mode.map(|m| match m {
        tokens::Mode::Light => 0,
        tokens::Mode::Dark => 1,
    });
    let contrast = config.contrast.map(|c| match c {
        tokens::Contrast::Standard => 0,
        tokens::Contrast::More => 1,
    });
    let direction = config.direction.map(|d| match d {
        Direction::Ltr => 0,
        Direction::Rtl => 1,
    });
    let design = config.design;
    let locale = config.locale;

    Root::new::<AppRoot>(move || AppRootProps {
        design,
        mode,
        contrast,
        direction,
        locale: locale.clone(),
    })
    .app_id("com.acme.desktop")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_launch_flags() {
        let cfg = LaunchConfig::parse([
            "acme-nsh",
            "--design",
            "--dark",
            "--more-contrast",
            "--rtl",
            "--locale",
            "ko-KR",
        ]);
        assert!(cfg.design);
        assert_eq!(cfg.mode, Some(tokens::Mode::Dark));
        assert_eq!(cfg.contrast, Some(tokens::Contrast::More));
        assert_eq!(cfg.direction, Some(Direction::Rtl));
        assert_eq!(cfg.locale.as_deref(), Some("ko-KR"));
    }

    #[test]
    fn defaults_follow_system() {
        let cfg = LaunchConfig::parse(["acme-nsh"]);
        assert!(!cfg.design);
        assert_eq!(cfg.mode, None);
        assert_eq!(cfg.contrast, None);
        assert_eq!(cfg.direction, None);
        assert_eq!(cfg.locale, None);
    }
}
